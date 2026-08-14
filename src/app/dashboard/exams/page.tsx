'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
    Plus,
    Tv,
    Users,
    Search,
    Clock,
    Key,
    X,
    RefreshCw,
    BookOpen,
    GraduationCap,
    Sparkles,
    Trash2,
    AlertCircle,
    Loader2,
    ToggleLeft,
    ToggleRight,
    Copy,
    Check,
    CheckSquare,
    Square,
    FileSpreadsheet,
    PlusCircle,
    PauseCircle,
    Lock,
    ChevronDown
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

// 11 Rombel Resmi SMK Citra Edukasi Bangsa
const ROMBEL_LIST = [
    'X DKV 1',
    'X DKV 2',
    'X TF',
    'XI DKV 1',
    'XI DKV 2',
    'XI DKV 3',
    'X TF 1',
    'XI TF 2',
    'XII DKV 1',
    'XII DKV 2',
    'XII TF'
];

interface BankSoalItem {
    id: string;
    title: string;
    subject: string;
    code?: string;
}

interface ExamPackage {
    id: string;
    title: string;
    subject: string;
    target_classes?: string[] | string;
    duration: number;
    token: string;
    status: 'Aktif' | 'Nonaktif' | 'Paused' | string;
    created_at?: string;
    bank_soal_id?: string;
    randomize_questions?: boolean;
    randomize_options?: boolean;
}

export default function ExamsPage() {
    const supabase = createClient();

    const [exams, setExams] = useState<ExamPackage[]>([]);
    const [bankSoalList, setBankSoalList] = useState<BankSoalItem[]>([]);

    // State User & Isolasi Mapel
    const [isOperator, setIsOperator] = useState(false);
    const [userSubject, setUserSubject] = useState<string>('');

    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [copiedToken, setCopiedToken] = useState<string | null>(null);

    // Form State Multi-Rombel
    const [title, setTitle] = useState('');
    const [selectedBankId, setSelectedBankId] = useState('');
    const [subject, setSubject] = useState('');
    const [selectedTargetClasses, setSelectedTargetClasses] = useState<string[]>([ROMBEL_LIST[0]]);
    const [duration, setDuration] = useState(60);
    const [token, setToken] = useState('CITRA1');
    const [randomizeQuestions, setRandomizeQuestions] = useState(true);
    const [randomizeOptions, setRandomizeOptions] = useState(true);

    // Inisialisasi User Profile & Query Data Terisolasi
    useEffect(() => {
        const initUserAndData = async () => {
            let isOp = false;
            let subj = '';

            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('role, mapel_id')
                        .eq('id', user.id)
                        .maybeSingle();

                    const rawRole = (profile?.role || 'GURU').toUpperCase();
                    isOp = rawRole === 'OPERATOR' || user.email === 'citraos@sekolah.sch.id';

                    setIsOperator(isOp);

                    if (profile?.mapel_id) {
                        const { data: subjectData } = await supabase
                            .from('subjects')
                            .select('name')
                            .eq('id', profile.mapel_id)
                            .maybeSingle();

                        subj = subjectData?.name || profile.mapel_id;
                        setUserSubject(subj);
                        setSubject(subj);
                    }
                }
            } catch (err) {
                console.error('Gagal mengambil profil user:', err);
            }

            fetchExamsFromSupabase(isOp, subj);
            fetchBankSoalFromSupabase(isOp, subj);
        };

        initUserAndData();
    }, []);

    const fetchExamsFromSupabase = async (isOp: boolean = isOperator, subj: string = userSubject) => {
        setIsLoading(true);
        setErrorMessage('');
        try {
            let query = supabase.from('exams').select('*');

            if (!isOp && subj) {
                query = query.eq('subject', subj);
            }

            const { data, error } = await query.order('created_at', { ascending: false });

            if (error) throw error;
            setExams(data || []);
        } catch (err: any) {
            console.error('Error fetching exams:', err);
            setErrorMessage('Gagal terhubung ke database Supabase. Pastikan tabel "exams" sudah sesuai.');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchBankSoalFromSupabase = async (isOp: boolean = isOperator, subj: string = userSubject) => {
        try {
            let query = supabase.from('question_banks').select('id, title, subject');

            if (!isOp && subj) {
                query = query.eq('subject', subj);
            }

            const { data, error } = await query.order('created_at', { ascending: false });

            if (!error && data) {
                setBankSoalList(data);
            }
        } catch (err) {
            console.error('Error fetching bank soal:', err);
        }
    };

    const handleBankSoalChange = (id: string) => {
        setSelectedBankId(id);
        const selectedBank = bankSoalList.find((b) => b.id === id);
        if (selectedBank) {
            if (isOperator || !userSubject) {
                setSubject(selectedBank.subject);
            }
            if (!title) {
                setTitle(`Ujian ${selectedBank.title}`);
            }
        }
    };

    const generateTokenString = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let result = 'CBT';
        for (let i = 0; i < 3; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    };

    const generateNewToken = () => {
        setToken(generateTokenString());
    };

    const handleCopyToken = (tokenText: string) => {
        navigator.clipboard.writeText(tokenText);
        setCopiedToken(tokenText);
        setTimeout(() => setCopiedToken(null), 2000);
    };

    const toggleTargetClass = (rombel: string) => {
        if (selectedTargetClasses.includes(rombel)) {
            if (selectedTargetClasses.length === 1) {
                alert('Minimal pilih 1 target Rombel!');
                return;
            }
            setSelectedTargetClasses(selectedTargetClasses.filter((c) => c !== rombel));
        } else {
            setSelectedTargetClasses([...selectedTargetClasses, rombel]);
        }
    };

    const handleSelectAllClasses = () => {
        if (selectedTargetClasses.length === ROMBEL_LIST.length) {
            setSelectedTargetClasses([ROMBEL_LIST[0]]);
        } else {
            setSelectedTargetClasses([...ROMBEL_LIST]);
        }
    };

    const handleCreateExam = async (e: React.FormEvent) => {
        e.preventDefault();

        const finalSubject = (!isOperator && userSubject) ? userSubject : subject;

        if (!title.trim() || !finalSubject.trim()) {
            alert('Mohon lengkapi Judul Ujian dan Mata Pelajaran!');
            return;
        }

        if (selectedTargetClasses.length === 0) {
            alert('Mohon pilih minimal 1 Target Rombel!');
            return;
        }

        setIsSubmitting(true);
        try {
            const payloads = selectedTargetClasses.map((rombel) => ({
                title: selectedTargetClasses.length > 1 ? `${title} - ${rombel}` : title,
                subject: finalSubject,
                target_classes: [rombel],
                duration: Number(duration),
                token: generateTokenString(),
                status: 'Aktif',
                bank_soal_id: selectedBankId || null,
                randomize_questions: randomizeQuestions,
                randomize_options: randomizeOptions,
            }));

            const { data, error } = await supabase
                .from('exams')
                .insert(payloads)
                .select();

            if (error) throw error;

            setExams([...(data || []), ...exams]);
            setIsModalOpen(false);

            setTitle('');
            setSelectedBankId('');
            if (isOperator) setSubject('');
            setSelectedTargetClasses([ROMBEL_LIST[0]]);
            setDuration(60);
            setRandomizeQuestions(true);
            setRandomizeOptions(true);
            generateNewToken();

            alert(`Berhasil menerbitkan ${payloads.length} paket ujian terpisah per-rombel dengan token unik!`);
        } catch (err: any) {
            console.error('Error insert exam:', err);
            alert(`Gagal menyimpan ujian: ${err.message || 'Terjadi kesalahan'}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRegenerateTokenOnCard = async (id: string, examTitle: string) => {
        const newToken = generateTokenString();
        try {
            const { error } = await supabase
                .from('exams')
                .update({ token: newToken })
                .eq('id', id);

            if (error) throw error;

            setExams(exams.map((item) => (item.id === id ? { ...item, token: newToken } : item)));
            alert(`Token ujian "${examTitle}" diperbarui menjadi: ${newToken}`);
        } catch (err: any) {
            alert(`Gagal memperbarui token: ${err.message}`);
        }
    };

    const handleAddDuration = async (id: string, currentDuration: number, extraMinutes: number = 15) => {
        const newDuration = currentDuration + extraMinutes;
        try {
            const { error } = await supabase
                .from('exams')
                .update({ duration: newDuration })
                .eq('id', id);

            if (error) throw error;

            setExams(exams.map((item) => (item.id === id ? { ...item, duration: newDuration } : item)));
        } catch (err: any) {
            alert(`Gagal menambahkan waktu: ${err.message}`);
        }
    };

    const handleCycleStatus = async (id: string, currentStatus: string) => {
        let newStatus = 'Aktif';
        if (currentStatus === 'Aktif') newStatus = 'Paused';
        else if (currentStatus === 'Paused') newStatus = 'Nonaktif';
        else newStatus = 'Aktif';

        try {
            const { error } = await supabase
                .from('exams')
                .update({ status: newStatus })
                .eq('id', id);

            if (error) throw error;

            setExams(exams.map((item) => (item.id === id ? { ...item, status: newStatus } : item)));
        } catch (err: any) {
            alert(`Gagal mengubah status: ${err.message}`);
        }
    };

    const handleDeleteExam = async (id: string, examTitle: string) => {
        if (!confirm(`Apakah Anda yakin ingin menghapus paket ujian "${examTitle}"?`)) return;

        try {
            const { error } = await supabase
                .from('exams')
                .delete()
                .eq('id', id);

            if (error) throw error;

            setExams(exams.filter((item) => item.id !== id));
            alert('Paket ujian berhasil dihapus!');
        } catch (err: any) {
            alert(`Gagal menghapus ujian: ${err.message}`);
        }
    };

    const renderClassBadges = (pkg: ExamPackage) => {
        let classes: string[] = [];
        if (Array.isArray(pkg.target_classes)) {
            classes = pkg.target_classes;
        } else if (typeof pkg.target_classes === 'string') {
            try {
                const parsed = JSON.parse(pkg.target_classes);
                if (Array.isArray(parsed)) classes = parsed;
            } catch {
                classes = (pkg.target_classes as string).split(',').map((s) => s.trim());
            }
        }

        if (classes.length === 0) return 'Semua Rombel';

        return classes.slice(0, 3).join(', ') + (classes.length > 3 ? ` +${classes.length - 3}` : '');
    };

    const filteredExams = exams.filter((pkg) => {
        const classesStr = Array.isArray(pkg.target_classes)
            ? pkg.target_classes.join(' ')
            : String(pkg.target_classes || '');

        return (
            pkg.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            classesStr.toLowerCase().includes(searchQuery.toLowerCase()) ||
            pkg.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            pkg.token?.toLowerCase().includes(searchQuery.toLowerCase())
        );
    });

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 text-slate-800 font-sans">
            {/* HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        Rencana & Paket Ujian
                        {!isOperator && userSubject && (
                            <span className="text-xs bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full font-semibold">
                                Mapel: {userSubject}
                            </span>
                        )}
                    </h1>
                    <p className="text-xs md:text-sm text-slate-500 mt-1">
                        Kelola paket ujian multi-rombel untuk SMK Citra Edukasi Bangsa secara terintegrasi.
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <Link href="/dashboard/siswa">
                        <Button variant="outline" className="text-xs font-semibold rounded-xl px-3.5 py-2 border-slate-200 hover:bg-slate-50 transition-all cursor-pointer">
                            <Users className="h-4 w-4 text-slate-600 mr-1.5" /> Data Siswa
                        </Button>
                    </Link>

                    <Link href="/dashboard/monitor">
                        <Button variant="outline" className="text-xs font-semibold rounded-xl px-3.5 py-2 border-slate-200 hover:bg-slate-50 transition-all cursor-pointer">
                            <Tv className="h-4 w-4 text-slate-600 mr-1.5" /> Monitor Live
                        </Button>
                    </Link>

                    <Button
                        onClick={() => {
                            if (!isOperator && userSubject) {
                                setSubject(userSubject);
                            }
                            generateNewToken();
                            setIsModalOpen(true);
                        }}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl px-4 py-2 shadow-xs transition-all cursor-pointer"
                    >
                        <Plus className="h-4 w-4 mr-1.5" /> Buat Ujian Baru
                    </Button>
                </div>
            </div>

            {errorMessage && (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-center gap-3 animate-in fade-in">
                    <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
                    <div>
                        <p className="font-bold">{errorMessage}</p>
                    </div>
                </div>
            )}

            {/* SEARCH BAR */}
            <div className="flex items-center justify-between gap-3">
                <div className="relative w-full max-w-md">
                    <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari judul ujian, mapel, token, atau rombel..."
                        className="w-full pl-9 pr-4 py-2 text-xs bg-white border border-slate-200/90 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all"
                    />
                </div>
            </div>

            {/* LIST PAKET UJIAN */}
            {isLoading ? (
                <div className="bg-white p-12 rounded-2xl border border-slate-200/80 text-center space-y-3 shadow-xs">
                    <Loader2 className="h-8 w-8 text-blue-600 animate-spin mx-auto" />
                    <p className="text-xs font-semibold text-slate-600">Memuat data paket ujian...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredExams.map((pkg) => (
                        <div key={pkg.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs hover:shadow-md space-y-4 hover:border-blue-300 transition-all duration-200 flex flex-col justify-between">
                            <div className="space-y-3">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-600 border border-blue-100">
                                            {pkg.subject}
                                        </span>
                                        <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-100 flex items-center gap-1">
                                            <GraduationCap className="h-3 w-3" />
                                            {renderClassBadges(pkg)}
                                        </span>

                                        <button
                                            onClick={() => handleCycleStatus(pkg.id, pkg.status)}
                                            title="Klik untuk ubah status: Aktif -> Pause -> Nonaktif"
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 border transition-all cursor-pointer ${pkg.status === 'Aktif'
                                                ? 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:bg-emerald-100'
                                                : pkg.status === 'Paused'
                                                    ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                                                    : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                                                }`}
                                        >
                                            {pkg.status === 'Aktif' && <ToggleRight className="h-3.5 w-3.5 text-emerald-500" />}
                                            {pkg.status === 'Paused' && <PauseCircle className="h-3.5 w-3.5 text-amber-600 animate-pulse" />}
                                            {pkg.status === 'Nonaktif' && <ToggleLeft className="h-3.5 w-3.5 text-slate-400" />}
                                            {pkg.status}
                                        </button>
                                    </div>

                                    <button
                                        onClick={() => handleDeleteExam(pkg.id, pkg.title)}
                                        className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                                        title="Hapus Sesi Ujian"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>

                                <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2" title={pkg.title}>
                                    {pkg.title}
                                </h3>
                            </div>

                            {/* FITUR PENOLONG KENDALA LAPANGAN ON-CARD */}
                            <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100 grid grid-cols-2 gap-2 text-xs">
                                <div className="flex items-center justify-between pr-1 border-r border-slate-200/60">
                                    <div className="flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase font-semibold">Durasi</p>
                                            <p className="font-bold text-slate-800">{pkg.duration} Menit</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleAddDuration(pkg.id, pkg.duration, 15)}
                                        className="text-[10px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1"
                                        title="Tambah +15 Menit jika kendala Wifi/Listrik"
                                    >
                                        <PlusCircle className="h-3 w-3" /> +15m
                                    </button>
                                </div>

                                <div className="flex items-center justify-between pl-1">
                                    <div className="flex items-center gap-2">
                                        <Key className="h-4 w-4 text-amber-500 shrink-0" />
                                        <div>
                                            <p className="text-[10px] text-slate-400 uppercase font-semibold">Token</p>
                                            <p className="font-mono font-bold text-blue-600 tracking-wider">{pkg.token}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => handleRegenerateTokenOnCard(pkg.id, pkg.title)}
                                            className="p-1 hover:bg-amber-100 text-amber-600 rounded transition-colors cursor-pointer"
                                            title="Regenerate Token Baru (Jika Token Bocor)"
                                        >
                                            <RefreshCw className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            onClick={() => handleCopyToken(pkg.token)}
                                            className="p-1 hover:bg-slate-200 text-slate-500 rounded transition-colors cursor-pointer"
                                            title="Salin Token"
                                        >
                                            {copiedToken === pkg.token ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}

                    {filteredExams.length === 0 && !errorMessage && (
                        <div className="col-span-full bg-white p-12 rounded-2xl border border-slate-200/80 text-center space-y-3 shadow-xs">
                            <BookOpen className="h-10 w-10 text-slate-300 mx-auto" />
                            <h3 className="text-base font-bold text-slate-800">Belum Ada Ujian Terdaftar</h3>
                            <Button onClick={() => setIsModalOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl px-4 py-2 mt-2 cursor-pointer">
                                + Buat Ujian Pertama
                            </Button>
                        </div>
                    )}
                </div>
            )}

            {/* MODAL BUAT UJIAN BARU */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center p-4 transition-all duration-300">
                    <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all duration-300 animate-in fade-in zoom-in-95">

                        {/* Header Modal */}
                        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 to-blue-50/30">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-blue-100/80 rounded-xl text-blue-600">
                                    <Sparkles className="h-4 w-4" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900 leading-tight">Buat Sesi Ujian Baru</h2>
                                    <p className="text-[11px] text-slate-500">Pilih target kelas, durasi, dan token akses.</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-all cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Form Modal */}
                        <form onSubmit={handleCreateExam} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">

                            {/* Pilih Bank Soal */}
                            {bankSoalList.length > 0 && (
                                <div className="space-y-1.5">
                                    <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                                        <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" /> Impor Dari Bank Soal
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={selectedBankId}
                                            onChange={(e) => handleBankSoalChange(e.target.value)}
                                            className="w-full p-2.5 pr-8 bg-slate-50/80 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium text-slate-800 cursor-pointer appearance-none"
                                        >
                                            <option value="">-- Buat Manual / Tanpa Bank Soal --</option>
                                            {bankSoalList.map((b) => (
                                                <option key={b.id} value={b.id}>
                                                    {b.title} ({b.subject})
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="h-4 w-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="font-semibold text-slate-700 block">Judul / Sesi Ujian *</label>
                                    <input
                                        type="text"
                                        required
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        placeholder="Contoh: ASAS Bahasa Indonesia"
                                        className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium transition-all"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="font-semibold text-slate-700 flex items-center gap-1">
                                        Mata Pelajaran *
                                        {!isOperator && userSubject && <Lock className="h-3 w-3 text-slate-400" />}
                                    </label>
                                    {!isOperator && userSubject ? (
                                        <input
                                            type="text"
                                            disabled
                                            value={userSubject}
                                            className="w-full p-2.5 bg-slate-100 border border-slate-200 rounded-xl font-semibold text-slate-600 cursor-not-allowed"
                                        />
                                    ) : (
                                        <input
                                            type="text"
                                            required
                                            value={subject}
                                            onChange={(e) => setSubject(e.target.value)}
                                            placeholder="Contoh: Bahasa Indonesia"
                                            className="w-full p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-medium transition-all"
                                        />
                                    )}
                                </div>
                            </div>

                            {/* Multi-Select Target Rombel */}
                            <div className="space-y-2 p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center justify-between">
                                    <label className="font-bold text-slate-800 flex items-center gap-1.5">
                                        <GraduationCap className="h-4 w-4 text-purple-600" /> Target Rombel
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                                            {selectedTargetClasses.length} Terpilih
                                        </span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={handleSelectAllClasses}
                                        className="text-[11px] font-bold text-blue-600 hover:text-blue-700 transition-colors cursor-pointer"
                                    >
                                        {selectedTargetClasses.length === ROMBEL_LIST.length ? 'Bersihkan' : 'Pilih Semua'}
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 max-h-40 overflow-y-auto pr-1">
                                    {ROMBEL_LIST.map((rombel) => {
                                        const isChecked = selectedTargetClasses.includes(rombel);
                                        return (
                                            <button
                                                type="button"
                                                key={rombel}
                                                onClick={() => toggleTargetClass(rombel)}
                                                className={`flex items-center gap-1.5 p-2 rounded-xl border text-[11px] font-semibold text-left transition-all duration-150 cursor-pointer ${isChecked
                                                    ? 'bg-purple-600 text-white border-purple-600 shadow-2xs scale-[0.99]'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300 hover:bg-purple-50/30'
                                                    }`}
                                            >
                                                {isChecked ? <CheckSquare className="h-3.5 w-3.5 shrink-0" /> : <Square className="h-3.5 w-3.5 shrink-0 text-slate-400" />}
                                                <span className="truncate">{rombel}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <p className="text-[10px] text-slate-400 italic pt-1">
                                    *Sistem akan otomatis menerbitkan sesi ujian terpisah & token unik per-rombel.
                                </p>
                            </div>

                            {/* Durasi & Token Preview */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <label className="font-semibold text-slate-700 flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5 text-slate-400" /> Durasi (Menit)
                                    </label>
                                    <input
                                        type="number"
                                        min={10}
                                        max={240}
                                        value={duration}
                                        onChange={(e) => setDuration(Number(e.target.value))}
                                        className="w-full p-2.5 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <label className="font-semibold text-slate-700 flex items-center gap-1">
                                        <Key className="h-3.5 w-3.5 text-amber-500" /> Format Token Awal
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            required
                                            value={token}
                                            onChange={(e) => setToken(e.target.value.toUpperCase())}
                                            className="w-full p-2.5 border border-slate-200 rounded-xl font-mono font-bold text-blue-600 uppercase focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                        />
                                        <Button
                                            type="button"
                                            onClick={generateNewToken}
                                            variant="outline"
                                            className="px-3 border-slate-200 hover:bg-slate-100 transition-all cursor-pointer"
                                            title="Acak Token"
                                        >
                                            <RefreshCw className="h-4 w-4 text-slate-600" />
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Opsi Acak Soal & Jawaban */}
                            <div className="grid grid-cols-2 gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setRandomizeQuestions(!randomizeQuestions)}
                                    className={`p-2.5 rounded-xl border flex items-center justify-between text-[11px] font-semibold transition-all cursor-pointer ${randomizeQuestions ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-slate-50 border-slate-200 text-slate-500'
                                        }`}
                                >
                                    <span>Acak Urutan Soal</span>
                                    {randomizeQuestions ? <ToggleRight className="h-4 w-4 text-blue-600" /> : <ToggleLeft className="h-4 w-4 text-slate-400" />}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setRandomizeOptions(!randomizeOptions)}
                                    className={`p-2.5 rounded-xl border flex items-center justify-between text-[11px] font-semibold transition-all cursor-pointer ${randomizeOptions ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-slate-50 border-slate-200 text-slate-500'
                                        }`}
                                >
                                    <span>Acak Pilihan Opsi</span>
                                    {randomizeOptions ? <ToggleRight className="h-4 w-4 text-blue-600" /> : <ToggleLeft className="h-4 w-4 text-slate-400" />}
                                </button>
                            </div>

                            {/* Action Buttons */}
                            <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setIsModalOpen(false)}
                                    className="rounded-xl border-slate-200 hover:bg-slate-50 transition-all cursor-pointer text-xs"
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="rounded-xl bg-blue-600 hover:bg-blue-700 text-white shadow-xs hover:shadow transition-all cursor-pointer text-xs font-semibold px-4"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> Menerbitkan...
                                        </>
                                    ) : (
                                        'Terbitkan Sesi Ujian'
                                    )}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}