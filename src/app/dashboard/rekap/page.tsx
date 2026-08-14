'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import {
    FileSpreadsheet,
    BarChart3,
    Users,
    CheckCircle2,
    Award,
    FileText,
    X,
    Eye,
    Printer,
    TrendingUp,
    Search,
    GraduationCap,
    Download,
    RefreshCw,
    SlidersHorizontal,
    Check,
    Clock,
    AlertCircle,
    XCircle,
    ArrowUpDown,
    CheckCircle,
    HelpCircle,
    Lock,
    Shield
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface StudentAnswerDetail {
    questionNumber: number;
    type: 'PG' | 'PG_KOMPLEKS' | 'ESSAY' | 'ISIAN_SINGKAT';
    studentAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    scoreGiven: number;
    maxScore: number;
}

export interface StudentResult {
    id: string;
    nisn: string;
    name: string;
    gender?: 'L' | 'P' | string;
    classGroup: string;
    scorePg: number;
    scoreEssay: number;
    totalScore: number;
    status: 'LULUS' | 'REMIDI';
    submittedAt: string;
    durationSpent: string;
    answers?: StudentAnswerDetail[];
}

export interface QuestionAnalysis {
    id: string;
    number: number;
    type: 'PG' | 'PG_KOMPLEKS' | 'ESSAY' | 'ISIAN_SINGKAT';
    correctAnswer: string;
    correctCount: number;
    wrongCount: number;
    correctPercentage: number;
    difficultyLevel: 'MUDAH' | 'SEDANG' | 'SUKAR';
    optionDistribution?: { [key: string]: number };
}

export interface ExamPackage {
    id: string;
    name: string;
    totalStudents: number;
    kkm?: number;
    subject?: string;
}

const supabase = createClient();

export default function RekapNilaiPage() {
    const router = useRouter();

    // User Auth & Role State
    const [userRole, setUserRole] = useState<'OPERATOR' | 'GURU'>('OPERATOR');
    const [userSubject, setUserSubject] = useState<string>('');
    const [isProfileLoaded, setIsProfileLoaded] = useState<boolean>(false);

    // Data States
    const [examPackages, setExamPackages] = useState<ExamPackage[]>([]);
    const [selectedExam, setSelectedExam] = useState<string>('');
    const [studentResults, setStudentResults] = useState<StudentResult[]>([]);
    const [questionAnalyses, setQuestionAnalyses] = useState<QuestionAnalysis[]>([]);

    // Filter & KKM States
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');
    const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('all');
    const [sortBy, setSortBy] = useState<'name_asc' | 'name_desc' | 'score_desc' | 'score_asc'>('name_asc');
    const [activeTab, setActiveTab] = useState<'rekap' | 'analisis'>('rekap');

    // Custom KKM State
    const [kkmValue, setKkmValue] = useState<number>(75);
    const [isKkmModalOpen, setIsKkmModalOpen] = useState<boolean>(false);
    const [inputKkm, setInputKkm] = useState<number>(75);

    // UI States
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [selectedStudentModal, setSelectedStudentModal] = useState<StudentResult | null>(null);

    // 1. Deteksi Profil & Role Pengguna Terlebih Dahulu
    useEffect(() => {
        const fetchUserProfile = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) {
                    setIsProfileLoaded(true);
                    return;
                }

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role, mapel_id')
                    .eq('id', user.id)
                    .maybeSingle();

                const roleStr = (profile?.role || user.user_metadata?.role || '').toUpperCase();
                const isOp = roleStr === 'OPERATOR' || roleStr === 'ADMIN' || user.email === 'citraos@sekolah.sch.id';

                if (isOp) {
                    setUserRole('OPERATOR');
                } else {
                    setUserRole('GURU');
                    let mapelName = user.user_metadata?.subject || user.user_metadata?.mapel_name || '';

                    if (profile?.mapel_id) {
                        const { data: subjectData } = await supabase
                            .from('subjects')
                            .select('name')
                            .eq('id', profile.mapel_id)
                            .maybeSingle();

                        if (subjectData?.name) {
                            mapelName = subjectData.name;
                        }
                    }

                    setUserSubject(mapelName);
                }
            } catch (err) {
                console.error('Error fetching user profile in Rekap:', err);
            } finally {
                setIsProfileLoaded(true);
            }
        };

        fetchUserProfile();
    }, []);

    // Filter Paket Ujian Berdasarkan Isolasi Mapel Guru
    const filteredExamPackages = useMemo(() => {
        if (userRole === 'OPERATOR' || !userSubject) {
            return examPackages;
        }

        const normSubj = userSubject.toLowerCase().trim();
        return examPackages.filter((pkg) => {
            const pkgName = (pkg.name || '').toLowerCase();
            const pkgSubj = (pkg.subject || '').toLowerCase();
            return pkgName.includes(normSubj) || normSubj.includes(pkgName) || pkgSubj.includes(normSubj);
        });
    }, [examPackages, userRole, userSubject]);

    // 2. Fetch Data Hanya Setelah Profil Selesai Dimuat
    const fetchData = useCallback(async (examIdTarget?: string) => {
        setIsLoading(true);
        try {
            const url = examIdTarget && examIdTarget !== 'all' ? `/api/rekap?examId=${examIdTarget}` : '/api/rekap';

            const headers: Record<string, string> = {
                'Content-Type': 'application/json'
            };

            if (typeof window !== 'undefined') {
                const sbToken = localStorage.getItem('sb-access-token') || localStorage.getItem('supabase.auth.token');
                if (sbToken) {
                    try {
                        const parsed = JSON.parse(sbToken);
                        const token = parsed?.currentSession?.access_token || parsed?.access_token || parsed;
                        if (typeof token === 'string') {
                            headers['Authorization'] = `Bearer ${token}`;
                        }
                    } catch {
                        // ignore parse error
                    }
                }
            }

            const res = await fetch(url, { headers, credentials: 'include' });
            const data = await res.json();

            if (res.ok) {
                const pkgs: ExamPackage[] = data.examPackages || [];
                setExamPackages(pkgs);

                // Hitung paket yang valid untuk user ini
                let validPkgs = pkgs;
                if (userRole === 'GURU' && userSubject) {
                    const normSubj = userSubject.toLowerCase().trim();
                    validPkgs = pkgs.filter((pkg) => {
                        const pkgName = (pkg.name || '').toLowerCase();
                        const pkgSubj = (pkg.subject || '').toLowerCase();
                        return pkgName.includes(normSubj) || normSubj.includes(pkgName) || pkgSubj.includes(normSubj);
                    });
                }

                // Jika Guru tidak punya paket ujian yang cocok
                if (userRole === 'GURU' && validPkgs.length === 0) {
                    setSelectedExam('');
                    setStudentResults([]);
                    setQuestionAnalyses([]);
                    return;
                }

                // Jika examIdTarget cocok dengan paket valid, simpan hasilnya
                if (examIdTarget && validPkgs.some(p => p.id === examIdTarget)) {
                    setStudentResults(data.studentResults || []);
                    setQuestionAnalyses(data.questionAnalyses || []);
                } else if (validPkgs.length > 0) {
                    // Otomatis pilih paket pertama milik Guru
                    const defaultPkg = validPkgs[0];
                    setSelectedExam(defaultPkg.id);
                    if (defaultPkg.kkm) {
                        setKkmValue(defaultPkg.kkm);
                        setInputKkm(defaultPkg.kkm);
                    }
                    // Fetch ulang spesifik paket pertama tersebut jika panggilan awal tanpa target ID
                    if (!examIdTarget) {
                        const subRes = await fetch(`/api/rekap?examId=${defaultPkg.id}`, { headers, credentials: 'include' });
                        const subData = await subRes.json();
                        if (subRes.ok) {
                            setStudentResults(subData.studentResults || []);
                            setQuestionAnalyses(subData.questionAnalyses || []);
                        }
                    }
                } else {
                    setStudentResults([]);
                    setQuestionAnalyses([]);
                }
            } else {
                alert(data.error || 'Gagal mengambil data rekapitulasi.');
            }
        } catch (error) {
            console.error('Error fetching rekap data:', error);
        } finally {
            setIsLoading(false);
        }
    }, [userRole, userSubject]);

    // Jalankan fetchData hanya setelah profil terverifikasi
    useEffect(() => {
        if (isProfileLoaded) {
            fetchData(selectedExam);
        }
    }, [isProfileLoaded, selectedExam, fetchData]);

    // Sinkronkan pergantian paket ujian
    const handleExamChange = (newExamId: string) => {
        setSelectedExam(newExamId);
        const pkg = filteredExamPackages.find((p) => p.id === newExamId);
        if (pkg && pkg.kkm) {
            setKkmValue(pkg.kkm);
            setInputKkm(pkg.kkm);
        }
    };

    // Daftar kelas yang tersedia untuk dropdown filter
    const availableClasses = useMemo(() => {
        const classes = new Set<string>();
        studentResults.forEach((s) => {
            if (s.classGroup && s.classGroup !== '-') {
                classes.add(s.classGroup);
            }
        });
        return Array.from(classes).sort();
    }, [studentResults]);

    // Data siswa yang disaring & diurutkan
    const filteredStudents = useMemo(() => {
        const filtered = studentResults.filter((s) => {
            const matchesSearch =
                s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                s.nisn.includes(searchQuery) ||
                s.classGroup.toLowerCase().includes(searchQuery.toLowerCase());

            const matchesClass = selectedClassFilter === 'all' || s.classGroup === selectedClassFilter;

            const computedStatus = s.totalScore >= kkmValue ? 'LULUS' : 'REMIDI';
            const matchesStatus = selectedStatusFilter === 'all' || computedStatus === selectedStatusFilter;

            return matchesSearch && matchesClass && matchesStatus;
        });

        return filtered.sort((a, b) => {
            if (sortBy === 'name_asc') {
                return a.name.localeCompare(b.name, 'id', { sensitivity: 'base' });
            }
            if (sortBy === 'name_desc') {
                return b.name.localeCompare(a.name, 'id', { sensitivity: 'base' });
            }
            if (sortBy === 'score_desc') {
                return b.totalScore - a.totalScore;
            }
            if (sortBy === 'score_asc') {
                return a.totalScore - b.totalScore;
            }
            return 0;
        });
    }, [studentResults, searchQuery, selectedClassFilter, selectedStatusFilter, kkmValue, sortBy]);

    // Kalkulasi statistik dinamis
    const stats = useMemo(() => {
        if (studentResults.length === 0) {
            return { avg: '0.0', max: 0, min: 0, passRate: 0, passedCount: 0, remidiCount: 0 };
        }
        const scores = studentResults.map((s) => s.totalScore);
        const sum = scores.reduce((a, b) => a + b, 0);
        const passedCount = studentResults.filter((s) => s.totalScore >= kkmValue).length;
        const remidiCount = studentResults.length - passedCount;

        return {
            avg: (sum / scores.length).toFixed(1),
            max: Math.max(...scores),
            min: Math.min(...scores),
            passedCount,
            remidiCount,
            passRate: Math.round((passedCount / studentResults.length) * 100),
        };
    }, [studentResults, kkmValue]);

    // Export Data ke Format CSV
    const handleExportCSV = () => {
        if (filteredStudents.length === 0) {
            alert('Tidak ada data siswa untuk di-export.');
            return;
        }

        const currentExamObj = filteredExamPackages.find((pkg) => pkg.id === selectedExam);
        const subjectName = currentExamObj ? currentExamObj.name : 'Mata Pelajaran';
        const DELIMITER = ';';

        const headerRow1 = ['No', 'NIS', 'Nama Siswa', 'L/P', `"${subjectName}"`, '', '', ''];
        const headerRow2 = ['', '', '', '', 'PG', 'Essay', 'Nilai', 'Nilai Raport'];

        const rows = filteredStudents.map((s, idx) => [
            idx + 1,
            `"${s.nisn || '-'}"`,
            `"${s.name}"`,
            `"${s.gender || ''}"`,
            s.scorePg ?? 0,
            s.scoreEssay ?? 0,
            s.totalScore ?? 0,
            ''
        ]);

        const csvArray = [
            headerRow1.join(DELIMITER),
            headerRow2.join(DELIMITER),
            ...rows.map((e) => e.join(DELIMITER))
        ];

        const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + csvArray.join('\n');

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `Rekap_Nilai_${subjectName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handlePrint = () => window.print();

    const handleGoToKoreksi = (sessionId: string) => {
        router.push(`/dashboard/koreksi-esai?examId=${selectedExam}&sessionId=${sessionId}`);
    };

    const handleSaveKkm = () => {
        const val = Number(inputKkm);
        if (isNaN(val) || val < 0 || val > 100) {
            alert('Nilai KKM harus berupa angka antara 0 - 100');
            return;
        }
        setKkmValue(val);
        setIsKkmModalOpen(false);
    };

    if (isLoading && examPackages.length === 0) {
        return (
            <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3 text-slate-500 font-sans p-4">
                <div className="relative flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin" />
                    <FileSpreadsheet className="w-5 h-5 text-blue-600 absolute" />
                </div>
                <p className="text-sm font-bold text-slate-800">Memuat Rekapitulasi Nilai...</p>
                <p className="text-xs text-slate-400 text-center max-w-sm">Menyinkronkan data ujian, nilai siswa, dan analisis kesukaran butir soal.</p>
            </div>
        );
    }

    return (
        <div className="p-3 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-5 sm:space-y-6 pb-24 font-sans print:p-0 print:bg-white text-slate-800">
            {/* TOP BAR / HEADER */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/90 shadow-sm print:hidden">
                <div className="flex items-start sm:items-center gap-3.5">
                    <div className="p-3 bg-gradient-to-br from-blue-50 to-indigo-50 text-blue-600 rounded-2xl border border-blue-100/80 shrink-0 shadow-xs">
                        <FileSpreadsheet className="h-6 w-6" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-lg sm:text-xl lg:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Rekapitulasi Nilai Ujian
                            </h1>
                            {userRole === 'GURU' && userSubject && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                    <Lock className="w-3 h-3 text-blue-600" />
                                    <span>Mapel: {userSubject}</span>
                                </span>
                            )}
                            {userRole === 'OPERATOR' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                    <Shield className="w-3 h-3 text-purple-600" />
                                    <span>Operator</span>
                                </span>
                            )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 font-medium">
                            {userRole === 'GURU'
                                ? `Rekapitulasi nilai dan koreksi terisolasi khusus mata pelajaran ${userSubject || 'Anda'}.`
                                : 'Pemantauan nilai siswa, koreksi lembar jawaban esai, dan analisis kesukaran butir soal.'}
                        </p>
                    </div>
                </div>

                {/* Paket Ujian Dropdown & Actions */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full xl:w-auto">
                    <div className="bg-slate-50 hover:bg-slate-100/80 border border-slate-200 p-2 px-3.5 rounded-xl flex items-center gap-2.5 min-w-0 flex-1 xl:flex-initial xl:min-w-[260px] transition">
                        <FileText className="h-4 w-4 text-blue-600 shrink-0" />
                        <div className="flex flex-col w-full min-w-0">
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Pilih Paket Ujian</span>
                            <select
                                value={selectedExam}
                                onChange={(e) => handleExamChange(e.target.value)}
                                disabled={isLoading || filteredExamPackages.length === 0}
                                className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer w-full py-0.5 truncate"
                            >
                                {filteredExamPackages.length === 0 ? (
                                    <option value="">Tidak Ada Paket Ujian Mapel Ini</option>
                                ) : (
                                    filteredExamPackages.map((pkg) => (
                                        <option key={pkg.id} value={pkg.id}>
                                            {pkg.name} ({pkg.totalStudents} Siswa)
                                        </option>
                                    ))
                                )}
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 justify-end">
                        <Button
                            onClick={() => fetchData(selectedExam)}
                            variant="outline"
                            size="sm"
                            disabled={isLoading}
                            title="Perbarui Data"
                            className="h-10 rounded-xl px-3 border-slate-200 hover:bg-slate-100 cursor-pointer text-slate-700 shrink-0 shadow-xs"
                        >
                            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
                        </Button>

                        <Button
                            className="h-10 text-xs font-bold rounded-xl px-3.5 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 cursor-pointer text-slate-700 flex-1 sm:flex-none justify-center shadow-xs transition"
                            onClick={handleExportCSV}
                            size="sm"
                            variant="outline"
                        >
                            <Download className="h-4 w-4 mr-1.5 text-emerald-600 shrink-0" />
                            <span>Export CSV</span>
                        </Button>

                        <Button
                            className="h-10 text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 rounded-xl px-4 cursor-pointer shadow-xs flex-1 sm:flex-none justify-center whitespace-nowrap transition"
                            onClick={handlePrint}
                            size="sm"
                        >
                            <Printer className="h-4 w-4 mr-1.5 shrink-0" />
                            <span>Cetak Rekap</span>
                        </Button>
                    </div>
                </div>
            </div>

            {/* RINGKASAN STATISTIK DENGAN FITUR EDIT KKM */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4 print:grid-cols-4">
                {/* Rata-Rata & Setting KKM */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between relative overflow-hidden transition hover:border-blue-200">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Rata-Rata Nilai</p>
                            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.avg}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                            <TrendingUp className="h-5 w-5" />
                        </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-500 font-semibold">KKM Mapel:</span>
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 font-black text-xs border border-blue-200/60">
                                {kkmValue}
                            </span>
                        </div>
                        <button
                            onClick={() => {
                                setInputKkm(kkmValue);
                                setIsKkmModalOpen(true);
                            }}
                            className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 hover:underline cursor-pointer print:hidden shrink-0"
                        >
                            <SlidersHorizontal className="h-3.5 w-3.5" /> Ubah KKM
                        </button>
                    </div>
                </div>

                {/* Nilai Tertinggi / Terendah */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between transition hover:border-emerald-200">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Nilai Max / Min</p>
                            <div className="flex items-baseline gap-2 mt-1">
                                <h3 className="text-2xl sm:text-3xl font-black text-slate-900">{stats.max}</h3>
                                <span className="text-sm font-bold text-slate-400">/ {stats.min}</span>
                            </div>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                            <Award className="h-5 w-5" />
                        </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-3 text-xs text-slate-500 font-semibold">
                        <span className="text-emerald-700 font-bold">Max: {stats.max}</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-rose-600 font-bold">Min: {stats.min}</span>
                    </div>
                </div>

                {/* Persentase Kelulusan */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between transition hover:border-purple-200">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Tingkat Kelulusan</p>
                            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.passRate}%</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100">
                            <CheckCircle2 className="h-5 w-5" />
                        </div>
                    </div>

                    <div className="mt-3 space-y-1.5">
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden flex">
                            <div
                                style={{ width: `${stats.passRate}%` }}
                                className="bg-emerald-500 h-full transition-all duration-500"
                            />
                        </div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-500">
                            <span className="text-emerald-700">{stats.passedCount} Lulus</span>
                            <span className="text-rose-600">{stats.remidiCount} Remidi</span>
                        </div>
                    </div>
                </div>

                {/* Total Peserta */}
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs flex flex-col justify-between transition hover:border-amber-200">
                    <div className="flex items-start justify-between">
                        <div>
                            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">Total Peserta Ujian</p>
                            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{studentResults.length}</h3>
                        </div>
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                            <Users className="h-5 w-5" />
                        </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                        <span>Terdaftar dalam paket</span>
                        <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">{availableClasses.length} Kelas</span>
                    </div>
                </div>
            </div>

            {/* TAB NAVIGATION & CONTROLS */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 border-b border-slate-100 pb-4 print:hidden">
                    {/* Tab Navigation */}
                    <div className="flex items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
                        <button
                            onClick={() => setActiveTab('rekap')}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${activeTab === 'rekap'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            <FileSpreadsheet className="h-4 w-4 shrink-0" />
                            <span>Rekap Nilai Siswa</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'rekap' ? 'bg-blue-50 text-blue-700' : 'bg-slate-200 text-slate-600'}`}>
                                {filteredStudents.length}
                            </span>
                        </button>
                        <button
                            onClick={() => setActiveTab('analisis')}
                            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${activeTab === 'analisis'
                                    ? 'bg-white text-blue-600 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                        >
                            <BarChart3 className="h-4 w-4 shrink-0" />
                            <span>Analisis Butir Soal</span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'analisis' ? 'bg-blue-50 text-blue-700' : 'bg-slate-200 text-slate-600'}`}>
                                {questionAnalyses.length}
                            </span>
                        </button>
                    </div>

                    {/* Filter Controls (Tersedia di Tab Rekap) */}
                    {activeTab === 'rekap' && (
                        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
                            {/* Search Input */}
                            <div className="relative w-full sm:w-52 lg:w-60">
                                <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Cari Nama, NISN, Kelas..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium w-full focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition"
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>

                            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
                                {/* Sort Dropdown */}
                                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-700">
                                    <ArrowUpDown className="w-3.5 h-3.5 mr-1.5 text-blue-600 shrink-0" />
                                    <select
                                        value={sortBy}
                                        onChange={(e) => setSortBy(e.target.value as any)}
                                        className="bg-transparent font-bold outline-none cursor-pointer w-full text-xs"
                                    >
                                        <option value="name_asc">Abjad (A - Z)</option>
                                        <option value="name_desc">Abjad (Z - A)</option>
                                        <option value="score_desc">Nilai Tertinggi</option>
                                        <option value="score_asc">Nilai Terendah</option>
                                    </select>
                                </div>

                                {/* Class Filter */}
                                <select
                                    value={selectedClassFilter}
                                    onChange={(e) => setSelectedClassFilter(e.target.value)}
                                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full sm:w-auto truncate"
                                >
                                    <option value="all">Semua Kelas</option>
                                    {availableClasses.map((cls) => (
                                        <option key={cls} value={cls}>
                                            {cls}
                                        </option>
                                    ))}
                                </select>

                                {/* Status Filter */}
                                <select
                                    value={selectedStatusFilter}
                                    onChange={(e) => setSelectedStatusFilter(e.target.value)}
                                    className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer w-full sm:w-auto truncate"
                                >
                                    <option value="all">Semua Status</option>
                                    <option value="LULUS">LULUS (≥ {kkmValue})</option>
                                    <option value="REMIDI">REMIDI (&lt; {kkmValue})</option>
                                </select>
                            </div>
                        </div>
                    )}
                </div>

                {/* TAB CONTENT: REKAP NILAI SISWA */}
                {activeTab === 'rekap' ? (
                    <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-2xs">
                        <table className="w-full text-xs text-left text-slate-600 min-w-[750px] lg:min-w-full">
                            <thead className="text-[11px] uppercase bg-slate-50 text-slate-700 font-extrabold border-b border-slate-200 sticky top-0 z-10">
                                <tr>
                                    <th className="p-3.5 text-center w-12 whitespace-nowrap">No</th>
                                    <th className="p-3.5 whitespace-nowrap">NISN</th>
                                    <th className="p-3.5 whitespace-nowrap">Nama Siswa</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Rombel / Kelas</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Skor PG</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Skor Esai</th>
                                    <th className="p-3.5 text-right whitespace-nowrap">Nilai Akhir</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Status</th>
                                    <th className="p-3.5 text-center print:hidden whitespace-nowrap">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {filteredStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="p-8 sm:p-12 text-center">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                                                    <AlertCircle className="h-6 w-6" />
                                                </div>
                                                <p className="text-sm font-bold text-slate-800">Tidak ada data siswa ditemukan</p>
                                                <p className="text-xs text-slate-400 max-w-sm">
                                                    {userRole === 'GURU' && filteredExamPackages.length === 0
                                                        ? `Belum ada paket ujian untuk mata pelajaran ${userSubject}.`
                                                        : 'Coba sesuaikan kata kunci pencarian atau filter kelas dan status.'}
                                                </p>
                                                {(searchQuery || selectedClassFilter !== 'all' || selectedStatusFilter !== 'all') && (
                                                    <Button
                                                        onClick={() => {
                                                            setSearchQuery('');
                                                            setSelectedClassFilter('all');
                                                            setSelectedStatusFilter('all');
                                                        }}
                                                        variant="link"
                                                        size="sm"
                                                        className="text-xs text-blue-600 cursor-pointer mt-1 font-bold"
                                                    >
                                                        Reset Filter
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredStudents.map((s, idx) => {
                                        const isPassed = s.totalScore >= kkmValue;
                                        return (
                                            <tr key={s.id} className="hover:bg-slate-50/80 transition-colors">
                                                <td className="p-3.5 text-center font-bold text-slate-400 whitespace-nowrap">{idx + 1}</td>
                                                <td className="p-3.5 font-mono text-slate-600 whitespace-nowrap font-medium">{s.nisn || '-'}</td>
                                                <td className="p-3.5 whitespace-nowrap">
                                                    <div className="font-bold text-slate-900">{s.name}</div>
                                                    {s.submittedAt && s.submittedAt !== '-' && (
                                                        <span className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5 font-medium">
                                                            <Clock className="w-2.5 h-2.5 shrink-0 text-slate-400" /> {s.submittedAt}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-3.5 text-center whitespace-nowrap">
                                                    <span className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold bg-purple-50 text-purple-700 border border-purple-200/60 inline-flex items-center gap-1">
                                                        <GraduationCap className="h-3 w-3 shrink-0" />
                                                        {s.classGroup && s.classGroup !== '-' ? s.classGroup : 'Kelas N/A'}
                                                    </span>
                                                </td>
                                                <td className="p-3.5 text-center font-bold text-slate-700 whitespace-nowrap">{s.scorePg ?? 0}</td>
                                                <td className="p-3.5 text-center font-bold text-blue-600 whitespace-nowrap">{s.scoreEssay ?? 0}</td>
                                                <td className="p-3.5 text-right font-black text-base whitespace-nowrap">
                                                    <span className={isPassed ? 'text-emerald-600' : 'text-rose-600'}>
                                                        {s.totalScore ?? (s.scorePg + s.scoreEssay)}
                                                    </span>
                                                </td>
                                                <td className="p-3.5 text-center whitespace-nowrap">
                                                    <span
                                                        className={`px-2.5 py-1 rounded-full font-black text-[10px] inline-flex items-center gap-1 ${isPassed
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                                                : 'bg-rose-50 text-rose-700 border border-rose-200/80'
                                                            }`}
                                                    >
                                                        {isPassed ? (
                                                            <>
                                                                <Check className="w-3 h-3 stroke-[3]" /> LULUS
                                                            </>
                                                        ) : (
                                                            <>
                                                                <XCircle className="w-3 h-3 stroke-[2.5]" /> REMIDI
                                                            </>
                                                        )}
                                                    </span>
                                                </td>
                                                <td className="p-3.5 text-center print:hidden whitespace-nowrap">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <Button
                                                            onClick={() => setSelectedStudentModal(s)}
                                                            size="sm"
                                                            variant="ghost"
                                                            className="h-8 text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 cursor-pointer rounded-lg px-2.5 font-bold"
                                                        >
                                                            <Eye className="h-3.5 w-3.5 mr-1 text-slate-500" /> Detail
                                                        </Button>
                                                        <Button
                                                            onClick={() => handleGoToKoreksi(s.id)}
                                                            size="sm"
                                                            className="h-8 text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 font-bold cursor-pointer rounded-lg px-2.5 shadow-none transition"
                                                        >
                                                            Koreksi Esai
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    /* TAB CONTENT: ANALISIS BUTIR SOAL */
                    <div className="overflow-x-auto rounded-xl border border-slate-200/90 shadow-2xs">
                        <table className="w-full text-xs text-left text-slate-600 min-w-[650px] lg:min-w-full">
                            <thead className="text-[11px] uppercase bg-slate-50 text-slate-700 font-extrabold border-b border-slate-200 sticky top-0 z-10">
                                <tr>
                                    <th className="p-3.5 text-center w-16 whitespace-nowrap">No Soal</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Tipe Soal</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Kunci Jawaban</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Benar / Salah</th>
                                    <th className="p-3.5 whitespace-nowrap">Tingkat Kebenaran</th>
                                    <th className="p-3.5 text-center whitespace-nowrap">Status Kesukaran</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                                {questionAnalyses.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="p-8 sm:p-12 text-center">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                                                    <AlertCircle className="h-6 w-6" />
                                                </div>
                                                <p className="text-sm font-bold text-slate-800">Tidak ada data analisis butir soal</p>
                                                <p className="text-xs text-slate-400 max-w-sm">
                                                    {userRole === 'GURU' && filteredExamPackages.length === 0
                                                        ? `Belum ada paket ujian terdaftar untuk mata pelajaran ${userSubject}.`
                                                        : 'Pilih paket ujian terlebih dahulu untuk melihat analisis butir soal.'}
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    questionAnalyses.map((q) => (
                                        <tr key={q.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="p-3.5 text-center font-black text-slate-800 whitespace-nowrap">#{q.number}</td>
                                            <td className="p-3.5 text-center whitespace-nowrap">
                                                <span className="px-2 py-0.5 font-mono text-[10px] font-bold bg-slate-100 text-slate-700 rounded-md border border-slate-200/60">
                                                    {q.type}
                                                </span>
                                            </td>
                                            <td className="p-3.5 text-center font-bold text-emerald-700 font-mono whitespace-nowrap">
                                                {q.correctAnswer || '-'}
                                            </td>
                                            <td className="p-3.5 text-center font-semibold whitespace-nowrap">
                                                <span className="text-emerald-600 font-bold">{q.correctCount}</span>
                                                <span className="text-slate-300 mx-1.5">/</span>
                                                <span className="text-rose-500 font-bold">{q.wrongCount}</span>
                                            </td>
                                            <td className="p-3.5 whitespace-nowrap">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-28 sm:w-36 bg-slate-100 h-2 rounded-full overflow-hidden shrink-0">
                                                        <div
                                                            style={{ width: `${q.correctPercentage}%` }}
                                                            className={`h-full transition-all ${q.correctPercentage >= 70
                                                                    ? 'bg-emerald-500'
                                                                    : q.correctPercentage >= 30
                                                                        ? 'bg-amber-500'
                                                                        : 'bg-rose-500'
                                                                }`}
                                                        />
                                                    </div>
                                                    <span className="font-extrabold text-slate-800 text-xs">{q.correctPercentage}%</span>
                                                </div>
                                            </td>
                                            <td className="p-3.5 text-center whitespace-nowrap">
                                                <span
                                                    className={`px-2.5 py-1 rounded-md text-[10px] font-bold inline-block ${q.difficultyLevel === 'MUDAH'
                                                            ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                                            : q.difficultyLevel === 'SUKAR'
                                                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                        }`}
                                                >
                                                    {q.difficultyLevel}
                                                </span>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* MODAL SETTING MANUAL KKM */}
            {isKkmModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 sm:space-y-5">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl shrink-0 border border-blue-100">
                                    <SlidersHorizontal className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">Atur KKM Mapel</h3>
                                    <p className="text-xs text-slate-500">Sesuaikan standar KKM lulus ujian ini.</p>
                                </div>
                            </div>
                            <Button
                                onClick={() => setIsKkmModalOpen(false)}
                                size="icon"
                                variant="ghost"
                                className="rounded-xl h-8 w-8 cursor-pointer shrink-0"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-slate-700 block mb-1.5">Nilai KKM Target (0 - 100)</label>
                                <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={inputKkm}
                                    onChange={(e) => setInputKkm(Number(e.target.value))}
                                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xl font-black text-slate-900 focus:ring-2 focus:ring-blue-500 focus:bg-white outline-none transition"
                                />
                            </div>

                            {/* Preset Buttons */}
                            <div>
                                <span className="text-[11px] text-slate-400 font-bold block mb-1.5 uppercase">Pilih Preset Cepat</span>
                                <div className="grid grid-cols-4 gap-2">
                                    {[70, 75, 80, 85].map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setInputKkm(preset)}
                                            className={`py-2 text-xs font-bold rounded-xl border cursor-pointer transition ${inputKkm === preset
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                                }`}
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                            <Button
                                onClick={() => setIsKkmModalOpen(false)}
                                size="sm"
                                variant="ghost"
                                className="text-xs font-bold cursor-pointer rounded-xl"
                            >
                                Batal
                            </Button>
                            <Button
                                className="text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer rounded-xl px-4"
                                onClick={handleSaveKkm}
                                size="sm"
                            >
                                Simpan Perubahan
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL DETAIL LEMBAR JAWABAN SISWA */}
            {selectedStudentModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] sm:max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
                        {/* Modal Header */}
                        <div className="p-4 sm:p-5 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-black text-base shrink-0 border border-blue-200/60">
                                    {selectedStudentModal.name.charAt(0)}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">{selectedStudentModal.name}</h3>
                                    <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
                                        NISN: {selectedStudentModal.nisn} • Kelas: {selectedStudentModal.classGroup}
                                    </p>
                                </div>
                            </div>
                            <Button
                                onClick={() => setSelectedStudentModal(null)}
                                size="icon"
                                variant="ghost"
                                className="rounded-xl h-8 w-8 cursor-pointer shrink-0"
                            >
                                <X className="h-4 w-4" />
                            </Button>
                        </div>

                        {/* Summary Badges in Modal */}
                        <div className="p-3 sm:p-4 bg-white border-b border-slate-100 grid grid-cols-3 gap-2 sm:gap-3 text-center">
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                                <span className="text-[10px] text-slate-400 font-bold block uppercase">Skor PG</span>
                                <span className="text-sm sm:text-base font-black text-slate-800">{selectedStudentModal.scorePg}</span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                                <span className="text-[10px] text-slate-400 font-bold block uppercase">Skor Esai</span>
                                <span className="text-sm sm:text-base font-black text-blue-600">{selectedStudentModal.scoreEssay}</span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/60">
                                <span className="text-[10px] text-slate-400 font-bold block uppercase">Nilai Akhir</span>
                                <span className={`text-sm sm:text-base font-black ${selectedStudentModal.totalScore >= kkmValue ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    {selectedStudentModal.totalScore}
                                </span>
                            </div>
                        </div>

                        {/* Answer Details Body */}
                        <div className="p-4 sm:p-5 overflow-y-auto space-y-3 text-xs flex-1">
                            <h4 className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wider mb-2">Rincian Lembar Jawaban Butir Soal</h4>
                            {!selectedStudentModal.answers || selectedStudentModal.answers.length === 0 ? (
                                <p className="text-slate-400 italic text-center py-6 font-medium">Detail lembar jawaban tidak tersedia.</p>
                            ) : (
                                selectedStudentModal.answers.map((ans, i) => (
                                    <div
                                        key={i}
                                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ans.type === 'ESSAY'
                                                ? 'bg-amber-50/40 border-amber-200'
                                                : ans.isCorrect
                                                    ? 'bg-emerald-50/40 border-emerald-200'
                                                    : 'bg-rose-50/40 border-rose-200'
                                            }`}
                                    >
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-black text-slate-900">Soal #{ans.questionNumber}</span>
                                                <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-white rounded border border-slate-200 text-slate-600">
                                                    {ans.type}
                                                </span>
                                            </div>
                                            <p className="text-slate-700 font-medium">
                                                Jawaban Siswa: <strong className="text-slate-900 font-mono font-bold">{ans.studentAnswer || '-'}</strong>
                                            </p>
                                            {ans.correctAnswer && ans.type !== 'ESSAY' && (
                                                <p className="text-slate-500 text-[11px]">
                                                    Kunci Jawaban: <span className="font-bold text-emerald-700 font-mono">{ans.correctAnswer}</span>
                                                </p>
                                            )}
                                        </div>

                                        <div className="sm:text-right shrink-0 flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-200/50">
                                            <span className="font-black text-slate-900 text-xs">
                                                {ans.scoreGiven} / {ans.maxScore} Poin
                                            </span>
                                            <span className="text-[10px] font-extrabold uppercase mt-0.5">
                                                {ans.type === 'ESSAY' ? (
                                                    <span className="text-amber-700 flex items-center gap-1"><HelpCircle className="w-3 h-3" /> Perlu Koreksi</span>
                                                ) : ans.isCorrect ? (
                                                    <span className="text-emerald-700 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Benar</span>
                                                ) : (
                                                    <span className="text-rose-600 flex items-center gap-1"><XCircle className="w-3 h-3" /> Salah</span>
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                            <Button
                                onClick={() => setSelectedStudentModal(null)}
                                size="sm"
                                className="text-xs font-bold bg-slate-800 text-white hover:bg-slate-900 cursor-pointer rounded-xl"
                            >
                                Tutup
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}