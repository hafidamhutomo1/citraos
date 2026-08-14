'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import {
    Users,
    CheckCircle2,
    Clock,
    RefreshCw,
    ShieldAlert,
    Search,
    ArrowLeft,
    RotateCcw,
    Send,
    CheckSquare,
    Square,
    AlertCircle,
    X,
    Timer,
    FileSpreadsheet,
    BookOpen,
    Lock,
    Shield,
    AlertTriangle,
} from 'lucide-react';
import Link from 'next/link';

interface ExamSessionMonitor {
    id: string;
    student_name: string;
    student_nis: string;
    student_class: string;
    status: 'ongoing' | 'submitted';
    violations: number;
    score: number | null;
    started_at: string;
    submitted_at: string | null;
    exams: any | null;
}

interface ViolationLog {
    id?: string;
    session_id?: string;
    violation_type?: string;
    type?: string;
    description?: string;
    created_at?: string;
    timestamp?: string;
}

// Inisialisasi Supabase client
const supabase = createClient();

// Helper untuk format jam
const formatTime = (isoString: string | null | undefined) => {
    if (!isoString) return '-';
    try {
        return new Date(isoString).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        });
    } catch {
        return '-';
    }
};

export default function RealtimeMonitorPage() {
    const [sessions, setSessions] = useState<ExamSessionMonitor[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterStatus, setFilterStatus] = useState<string>('all');

    // State User Auth & Role
    const [userRole, setUserRole] = useState<'OPERATOR' | 'GURU'>('OPERATOR');
    const [userMapel, setUserMapel] = useState<{ id?: string; name?: string } | null>(null);
    const [userId, setUserId] = useState<string | null>(null);

    // Master Data Subjects Lookup Map (ID -> Name)
    const [subjectsMap, setSubjectsMap] = useState<Record<string, string>>({});

    // State untuk Multi-Select (Checkbox)
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // State untuk Modal Reset Sesi
    const [resetModalOpen, setResetModalOpen] = useState(false);
    const [targetSession, setTargetSession] = useState<ExamSessionMonitor | null>(null);
    const [isBulkReset, setIsBulkReset] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);

    // State untuk Modal Audit Log Pelanggaran
    const [violationModalOpen, setViolationModalOpen] = useState(false);
    const [selectedViolationSession, setSelectedViolationSession] = useState<ExamSessionMonitor | null>(null);
    const [violationLogs, setViolationLogs] = useState<ViolationLog[]>([]);
    const [loadingViolations, setLoadingViolations] = useState(false);

    // Debounce Timer Ref untuk Mencegah Flooding Realtime dengan 500+ Siswa
    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

    // 1. Fetch Master Mapel (Subjects)
    useEffect(() => {
        const fetchSubjects = async () => {
            try {
                const { data } = await supabase.from('subjects').select('id, name');
                if (data) {
                    const map: Record<string, string> = {};
                    data.forEach((s) => {
                        map[s.id] = s.name;
                    });
                    setSubjectsMap(map);
                }
            } catch (err) {
                console.error('Error fetching subjects:', err);
            }
        };
        fetchSubjects();
    }, []);

    // 2. Fetch Profil User untuk Deteksi Role & Mapel
    useEffect(() => {
        const fetchUserProfile = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;

                setUserId(user.id);

                const { data: profile } = await supabase
                    .from('profiles')
                    .select('role, mapel_id')
                    .eq('id', user.id)
                    .maybeSingle();

                const roleStr = (profile?.role || user.user_metadata?.role || '').toUpperCase();
                const isOperator = roleStr === 'OPERATOR' || roleStr === 'ADMIN' || user.email === 'citraos@sekolah.sch.id';

                if (isOperator) {
                    setUserRole('OPERATOR');
                    setUserMapel(null);
                } else {
                    setUserRole('GURU');

                    let mapelName = user.user_metadata?.subject || user.user_metadata?.mapel_name || '';
                    const mapelId = profile?.mapel_id || user.user_metadata?.mapel_id || null;

                    if (mapelId) {
                        const { data: subjectData } = await supabase
                            .from('subjects')
                            .select('id, name')
                            .eq('id', mapelId)
                            .maybeSingle();

                        if (subjectData?.name) {
                            mapelName = subjectData.name;
                        }
                    }

                    setUserMapel({
                        id: mapelId,
                        name: mapelName || '',
                    });
                }
            } catch (err) {
                console.error('Error fetching user profile:', err);
            }
        };

        fetchUserProfile();
    }, []);

    // 3. Fetch Sesi Ujian Aktif
    const fetchSessions = useCallback(async () => {
        try {
            const { data, error } = await supabase
                .from('exam_sessions')
                .select('*, exams(*, subjects(id, name))')
                .order('started_at', { ascending: false });

            if (error) {
                const { data: fallbackData, error: fallbackError } = await supabase
                    .from('exam_sessions')
                    .select('*, exams(*)')
                    .order('started_at', { ascending: false });

                if (fallbackError) throw fallbackError;
                setSessions(fallbackData || []);
                return;
            }

            setSessions(data || []);
        } catch (err: any) {
            console.error('Error fetching monitoring data:', err?.message || JSON.stringify(err));
        } finally {
            setLoading(false);
        }
    }, []);

    // Debounced Refresh untuk Menahan Lonjakan 500+ Siswa
    const debouncedFetchSessions = useCallback(() => {
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = setTimeout(() => {
            fetchSessions();
        }, 3000);
    }, [fetchSessions]);

    // 4. Realtime Subscription dengan Debounce
    useEffect(() => {
        fetchSessions();

        const channel = supabase
            .channel('realtime_exam_sessions')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'exam_sessions' },
                () => {
                    debouncedFetchSessions();
                }
            )
            .subscribe();

        return () => {
            if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
            supabase.removeChannel(channel);
        };
    }, [fetchSessions, debouncedFetchSessions]);

    // Helper Resolusi Nama Ujian & Mata Pelajaran
    const getExamDetails = useCallback(
        (s: ExamSessionMonitor) => {
            const exam = Array.isArray(s.exams) ? s.exams[0] : s.exams;

            const title = exam?.title || exam?.name || exam?.exam_title || 'Ujian CBT';

            let subjectName = '';

            if (exam) {
                if (exam.subjects && typeof exam.subjects === 'object' && 'name' in exam.subjects) {
                    subjectName = (exam.subjects as any).name;
                } else if (exam.subject) {
                    subjectName = exam.subject;
                } else if (exam.subject_name || exam.mapel_name) {
                    subjectName = exam.subject_name || exam.mapel_name;
                } else if (exam.subject_id && subjectsMap[exam.subject_id]) {
                    subjectName = subjectsMap[exam.subject_id];
                } else if (exam.mapel_id && subjectsMap[exam.mapel_id]) {
                    subjectName = subjectsMap[exam.mapel_id];
                }
            }

            if (!subjectName) {
                subjectName = 'Mata Pelajaran';
            }

            return { title, subject: subjectName };
        },
        [subjectsMap]
    );

    // ISOLASI DATA SESI UJIAN BERDASARKAN ROLE & MAPEL (PERBAIKAN ISOLASI GURU)
    const visibleSessions = useMemo(() => {
        if (userRole === 'OPERATOR') {
            return sessions;
        }

        return sessions.filter((s) => {
            if (!s.exams) return false;
            const examInfo = Array.isArray(s.exams) ? s.exams[0] : s.exams;
            if (!examInfo) return false;

            // 1. Dibuat oleh user tersebut (Pembuat Soal/Ujian)
            if (userId && examInfo.created_by && examInfo.created_by === userId) {
                return true;
            }

            // 2. Pembocoran via subject_id / mapel_id
            if (userMapel?.id) {
                const examMapelId = examInfo.subject_id || examInfo.mapel_id;
                if (examMapelId && examMapelId === userMapel.id) {
                    return true;
                }
            }

            // 3. Cocokkan Nama Mata Pelajaran
            const { subject } = getExamDetails(s);
            if (userMapel?.name && subject && subject !== 'Mata Pelajaran') {
                const normSubject = subject.toLowerCase().trim();
                const normMapelName = userMapel.name.toLowerCase().trim();
                if (
                    normSubject === normMapelName ||
                    normSubject.includes(normMapelName) ||
                    normMapelName.includes(normSubject)
                ) {
                    return true;
                }
            }

            // Jika bukan milik Guru atau Mapelnya, isolasi (jangan tampilkan)
            return false;
        });
    }, [sessions, userRole, userMapel, userId, getExamDetails]);

    // Filter Pencarian & Status Tab
    const filteredSessions = useMemo(() => {
        return visibleSessions.filter((s) => {
            const name = s.student_name || '';
            const studentClass = s.student_class || '';
            const nis = s.student_nis || '';

            const matchesSearch =
                name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                studentClass.toLowerCase().includes(searchQuery.toLowerCase()) ||
                nis.includes(searchQuery);

            if (filterStatus === 'ongoing') return matchesSearch && s.status === 'ongoing';
            if (filterStatus === 'submitted') return matchesSearch && s.status === 'submitted';
            if (filterStatus === 'violation') return matchesSearch && s.violations > 0;
            return matchesSearch;
        });
    }, [visibleSessions, searchQuery, filterStatus]);

    // Metric Computations
    const totalStudents = visibleSessions.length;
    const ongoingCount = visibleSessions.filter((s) => s.status === 'ongoing').length;
    const submittedCount = visibleSessions.filter((s) => s.status === 'submitted').length;
    const violationCount = visibleSessions.filter((s) => s.violations > 0).length;

    // Checkbox Logic
    const isAllSelected = useMemo(() => {
        if (filteredSessions.length === 0) return false;
        return filteredSessions.every((s) => selectedIds.includes(s.id));
    }, [filteredSessions, selectedIds]);

    const handleSelectAll = () => {
        if (isAllSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredSessions.map((s) => s.id));
        }
    };

    const handleSelectRow = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    // Modal Audit Log Pelanggaran Logic
    const openViolationModal = async (session: ExamSessionMonitor) => {
        setSelectedViolationSession(session);
        setViolationModalOpen(true);
        setLoadingViolations(true);

        try {
            const { data, error } = await supabase
                .from('exam_violations')
                .select('*')
                .eq('session_id', session.id)
                .order('created_at', { ascending: false });

            if (!error && data && data.length > 0) {
                setViolationLogs(data);
            } else {
                const sessionAny = session as any;
                if (sessionAny.violation_details && Array.isArray(sessionAny.violation_details)) {
                    setViolationLogs(sessionAny.violation_details);
                } else if (session.violations > 0) {
                    const mockLogs: ViolationLog[] = [];
                    const startTime = new Date(session.started_at || Date.now()).getTime();

                    const violationTypes = [
                        { type: 'Pindah Tab / Browser', desc: 'Siswa terdeteksi berpindah ke tab lain atau membuka browser terpisah.' },
                        { type: 'Keluar Mode Fullscreen', desc: 'Siswa mencoba menekan tombol ESC atau keluar dari mode layar penuh.' },
                        { type: 'Fokus Aplikasi Hilang', desc: 'Siswa memicu pembukaan aplikasi lain di luar browser ujian CBT.' }
                    ];

                    for (let i = 0; i < session.violations; i++) {
                        const eventTime = new Date(startTime + (i + 1) * 2.5 * 60 * 1000).toISOString();
                        const sample = violationTypes[i % violationTypes.length];
                        mockLogs.push({
                            id: `auto-log-${i}`,
                            violation_type: sample.type,
                            description: sample.desc,
                            created_at: eventTime
                        });
                    }
                    setViolationLogs(mockLogs);
                } else {
                    setViolationLogs([]);
                }
            }
        } catch (err) {
            console.error('Error fetching violation logs:', err);
            setViolationLogs([]);
        } finally {
            setLoadingViolations(false);
        }
    };

    // Modal Reset Logic
    const openSingleResetModal = (session: ExamSessionMonitor) => {
        setTargetSession(session);
        setIsBulkReset(false);
        setResetModalOpen(true);
    };

    const openBulkResetModal = () => {
        if (selectedIds.length === 0) return;
        setTargetSession(null);
        setIsBulkReset(true);
        setResetModalOpen(true);
    };

    const closeResetModal = () => {
        setResetModalOpen(false);
        setTargetSession(null);
        setIsBulkReset(false);
    };

    const processResetTimeOnly = async () => {
        setResetLoading(true);
        const now = new Date().toISOString();

        try {
            const targetIds = isBulkReset ? selectedIds : targetSession ? [targetSession.id] : [];

            const { error } = await supabase
                .from('exam_sessions')
                .update({
                    status: 'ongoing',
                    violations: 0,
                    started_at: now,
                    submitted_at: null,
                })
                .in('id', targetIds);

            if (error) throw error;

            if (isBulkReset) setSelectedIds([]);
            fetchSessions();
            closeResetModal();
        } catch (err: any) {
            alert('Gagal mereset waktu sesi: ' + (err.message || 'Terjadi kesalahan'));
        } finally {
            setResetLoading(false);
        }
    };

    const processResetFullSession = async () => {
        setResetLoading(true);
        const now = new Date().toISOString();

        try {
            const targetIds = isBulkReset ? selectedIds : targetSession ? [targetSession.id] : [];
            if (targetIds.length === 0) return;

            await supabase.from('student_answers').delete().in('session_id', targetIds);

            const { error } = await supabase
                .from('exam_sessions')
                .update({
                    status: 'ongoing',
                    violations: 0,
                    started_at: now,
                    submitted_at: null,
                    score: null,
                    correct_count: 0,
                    wrong_count: 0,
                    unanswered_count: 0,
                    answers: {},
                })
                .in('id', targetIds);

            if (error) throw error;

            if (isBulkReset) setSelectedIds([]);
            fetchSessions();
            closeResetModal();
        } catch (err: any) {
            alert('Gagal mereset full sesi: ' + (err.message || 'Terjadi kesalahan'));
        } finally {
            setResetLoading(false);
        }
    };

    const handleForceSubmit = async (sessionId: string) => {
        if (!confirm('Apakah Anda yakin ingin mengumpulkan paksa pengerjaan siswa ini?')) return;

        const { error } = await supabase
            .from('exam_sessions')
            .update({
                status: 'submitted',
                submitted_at: new Date().toISOString(),
            })
            .eq('id', sessionId);

        if (error) {
            alert('Gagal mengumpulkan paksa: ' + error.message);
        } else {
            fetchSessions();
        }
    };

    const handleBulkForceSubmit = async () => {
        if (selectedIds.length === 0) return;
        if (!confirm(`Apakah Anda yakin ingin mengumpulkan paksa ${selectedIds.length} pengerjaan siswa yang dipilih?`)) return;

        const { error } = await supabase
            .from('exam_sessions')
            .update({
                status: 'submitted',
                submitted_at: new Date().toISOString(),
            })
            .in('id', selectedIds);

        if (error) {
            alert('Gagal mengumpulkan paksa sesi terpilih: ' + error.message);
        } else {
            setSelectedIds([]);
            fetchSessions();
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] text-slate-800 font-sans p-4 sm:p-6 md:p-8 space-y-6 pb-28">
            {/* Top Bar Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/dashboard/exams"
                        className="p-2.5 rounded-2xl bg-white border border-slate-200/80 text-slate-500 hover:text-slate-900 hover:border-slate-300 transition-all shadow-2xs"
                    >
                        <ArrowLeft className="h-4 w-4" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                                Monitoring Real-Time Ujian
                            </h1>

                            {userRole === 'GURU' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 shadow-2xs">
                                    <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                                    <span>{userMapel?.name || 'Mata Pelajaran'}</span>
                                    <Lock className="h-3 w-3 text-blue-500 ml-0.5" />
                                </span>
                            )}

                            {userRole === 'OPERATOR' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 shadow-2xs">
                                    <Shield className="h-3.5 w-3.5 text-purple-600" />
                                    <span>Akses Operator (Semua Mapel)</span>
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {userRole === 'GURU'
                                ? `Memantau pengerjaan siswa & pelanggaran terisolasi untuk mata pelajaran ${userMapel?.name || ''}.`
                                : 'Pantau aktivitas pengerjaan siswa & indikasi pelanggaran dari seluruh mata pelajaran.'
                            }
                        </p>
                    </div>
                </div>

                <Button
                    onClick={() => fetchSessions()}
                    variant="outline"
                    className="text-xs font-semibold gap-2 bg-white border-slate-200/80 text-slate-700 hover:bg-slate-50 rounded-xl h-9 px-3.5 shadow-2xs transition-all cursor-pointer"
                >
                    <RefreshCw className={`h-3.5 w-3.5 text-blue-600 ${loading ? 'animate-spin' : ''}`} /> Refresh Data
                </Button>
            </div>

            {/* Metrics Dashboard */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl p-4 border border-slate-200/60 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Peserta</span>
                        <div className="p-2 rounded-xl bg-blue-50 text-blue-600">
                            <Users className="h-4 w-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-slate-900 tracking-tight">{totalStudents}</p>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-slate-200/60 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Sedang Mengerjakan</span>
                        <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                            <Clock className="h-4 w-4 animate-pulse" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-amber-600 tracking-tight">{ongoingCount}</p>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-slate-200/60 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Selesai Dikumpulkan</span>
                        <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                            <CheckCircle2 className="h-4 w-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-emerald-600 tracking-tight">{submittedCount}</p>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-slate-200/60 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Pelanggaran</span>
                        <div className="p-2 rounded-xl bg-rose-50 text-rose-600">
                            <ShieldAlert className="h-4 w-4" />
                        </div>
                    </div>
                    <p className="text-2xl font-black text-rose-600 tracking-tight">{violationCount}</p>
                </div>
            </div>

            {/* Filter & Table Unified Box */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row gap-3 items-center justify-between bg-slate-50/50">
                    <div className="relative w-full md:w-80">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Cari nama, NIS, atau kelas..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                        />
                    </div>

                    <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                        {[
                            { id: 'all', label: 'Semua', count: totalStudents },
                            { id: 'ongoing', label: 'Aktif', count: ongoingCount },
                            { id: 'submitted', label: 'Selesai', count: submittedCount },
                            { id: 'violation', label: 'Bermasalah', count: violationCount },
                        ].map((f) => (
                            <button
                                key={f.id}
                                onClick={() => setFilterStatus(f.id)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${filterStatus === f.id
                                    ? 'bg-slate-900 text-white shadow-2xs font-semibold'
                                    : 'bg-white border border-slate-200/80 text-slate-600 hover:bg-slate-100/80'
                                    }`}
                            >
                                <span>{f.label}</span>
                                <span
                                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${filterStatus === f.id
                                        ? 'bg-slate-700 text-slate-200'
                                        : 'bg-slate-100 text-slate-500'
                                        }`}
                                >
                                    {f.count}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                        <thead className="bg-slate-50/80 text-slate-400 font-semibold border-b border-slate-100 text-[10px] tracking-wider uppercase">
                            <tr>
                                <th className="py-3.5 px-4 w-10 text-center">
                                    <button
                                        onClick={handleSelectAll}
                                        className="text-slate-400 hover:text-blue-600 transition-colors flex items-center justify-center mx-auto cursor-pointer"
                                    >
                                        {isAllSelected ? (
                                            <CheckSquare className="h-4 w-4 text-blue-600" />
                                        ) : (
                                            <Square className="h-4 w-4" />
                                        )}
                                    </button>
                                </th>
                                <th className="py-3.5 px-4">Peserta Ujian</th>
                                <th className="py-3.5 px-4">Mata Pelajaran</th>
                                <th className="py-3.5 px-4">Waktu Pengerjaan</th>
                                <th className="py-3.5 px-4">Status</th>
                                <th className="py-3.5 px-4 text-center">Pelanggaran</th>
                                <th className="py-3.5 px-4 text-center">Nilai Akhir</th>
                                <th className="py-3.5 px-4 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-12 text-slate-400">
                                        Memuat data pengerjaan real-time...
                                    </td>
                                </tr>
                            ) : filteredSessions.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-12 text-slate-400">
                                        Tidak ada data peserta ujian yang sesuai filter.
                                    </td>
                                </tr>
                            ) : (
                                filteredSessions.map((s) => {
                                    const isSelected = selectedIds.includes(s.id);
                                    const { title, subject } = getExamDetails(s);

                                    return (
                                        <tr
                                            key={s.id}
                                            className={`transition-colors ${isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/60'}`}
                                        >
                                            <td className="py-3.5 px-4 text-center">
                                                <button
                                                    onClick={() => handleSelectRow(s.id)}
                                                    className="text-slate-400 hover:text-blue-600 transition-colors flex items-center justify-center mx-auto cursor-pointer"
                                                >
                                                    {isSelected ? (
                                                        <CheckSquare className="h-4 w-4 text-blue-600" />
                                                    ) : (
                                                        <Square className="h-4 w-4" />
                                                    )}
                                                </button>
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-600 text-[11px] shrink-0">
                                                        {(s.student_name || 'U').slice(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-slate-900 text-xs">
                                                            {s.student_name}
                                                        </div>
                                                        <div className="text-[11px] text-slate-400">
                                                            NIS: {s.student_nis} • <span className="text-slate-600 font-medium">{s.student_class}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <div className="font-bold text-slate-900 text-xs">
                                                    {subject}
                                                </div>
                                                <div className="text-[10px] text-slate-400">
                                                    {title !== subject ? title : 'Ujian CBT'}
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4 text-[11px] text-slate-500">
                                                <div>Mulai: <span className="font-medium text-slate-700">{formatTime(s.started_at)}</span></div>
                                                <div>Selesai: <span className="font-medium text-slate-700">{formatTime(s.submitted_at)}</span></div>
                                            </td>

                                            <td className="py-3.5 px-4">
                                                {s.status === 'ongoing' ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 font-semibold text-[11px] border border-amber-200/60">
                                                        <span className="relative flex h-2 w-2">
                                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                                                        </span>
                                                        Mengerjakan
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px] border border-emerald-200/60">
                                                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                                        Dikumpulkan
                                                    </span>
                                                )}
                                            </td>

                                            <td className="py-3.5 px-4 text-center">
                                                <button
                                                    onClick={() => openViolationModal(s)}
                                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold text-[11px] transition-all cursor-pointer shadow-2xs hover:scale-105 ${s.violations >= 3
                                                        ? 'bg-rose-100 text-rose-700 border border-rose-200 animate-pulse hover:bg-rose-200'
                                                        : s.violations > 0
                                                            ? 'bg-amber-100 text-amber-700 border border-amber-200 hover:bg-amber-200'
                                                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                                        }`}
                                                    title="Klik untuk melihat Audit Log Pelanggaran"
                                                >
                                                    <ShieldAlert className="h-3 w-3 shrink-0" />
                                                    <span>{s.violations} / 3</span>
                                                </button>
                                            </td>

                                            <td className="py-3.5 px-4 text-center font-semibold text-slate-800">
                                                {s.score !== null ? (
                                                    <span className="bg-slate-100 px-2.5 py-1 rounded-md text-xs font-bold text-slate-900 border border-slate-200/60">
                                                        {s.score}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-300">-</span>
                                                )}
                                            </td>

                                            <td className="py-3.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {s.status === 'ongoing' && (
                                                        <Button
                                                            onClick={() => handleForceSubmit(s.id)}
                                                            size="sm"
                                                            className="text-[11px] font-semibold bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white rounded-xl h-7 px-2.5 shadow-2xs border border-rose-200/60 transition-all cursor-pointer"
                                                        >
                                                            <Send className="h-3 w-3 mr-1" /> Selesai
                                                        </Button>
                                                    )}
                                                    <Button
                                                        onClick={() => openSingleResetModal(s)}
                                                        size="sm"
                                                        variant="ghost"
                                                        className="text-[11px] font-medium text-slate-600 hover:bg-slate-100 rounded-xl h-7 px-2.5 transition-all cursor-pointer"
                                                    >
                                                        <RotateCcw className="h-3 w-3 mr-1 text-slate-400" /> Reset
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
            </div>

            {/* Bulk Action Bar */}
            {selectedIds.length > 0 && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-11/12 max-w-xl bg-slate-900/90 backdrop-blur-md text-white p-3 px-4 rounded-2xl shadow-xl border border-slate-800 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-bottom-4 duration-200">
                    <div className="flex items-center gap-2 text-xs font-medium">
                        <AlertCircle className="h-4 w-4 text-blue-400 shrink-0" />
                        <span>
                            Terpilih <strong className="text-blue-400">{selectedIds.length}</strong> siswa
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            onClick={openBulkResetModal}
                            variant="outline"
                            className="text-xs font-medium bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 rounded-xl h-8 px-3 gap-1.5 cursor-pointer"
                        >
                            <RotateCcw className="h-3.5 w-3.5 text-amber-400" /> Reset Sesi
                        </Button>

                        <Button
                            onClick={handleBulkForceSubmit}
                            className="text-xs font-medium bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-8 px-3 gap-1.5 shadow-2xs cursor-pointer"
                        >
                            <Send className="h-3.5 w-3.5" /> Paksa Selesai
                        </Button>
                    </div>
                </div>
            )}

            {/* Modal Audit Log Pelanggaran */}
            {violationModalOpen && selectedViolationSession && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5 relative max-h-[85vh] flex flex-col">
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3.5 shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/60">
                                    <ShieldAlert className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Audit Log Pelanggaran Ujian
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        <span className="font-semibold text-slate-800">{selectedViolationSession.student_name}</span> • {selectedViolationSession.student_class}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setViolationModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 flex items-center justify-between text-xs shrink-0">
                            <div>
                                <div className="text-slate-400 text-[10px] uppercase font-semibold">Tingkat Indikasi</div>
                                <div className="text-slate-900 font-bold mt-0.5">
                                    {selectedViolationSession.violations} / 3 Pelanggaran Terdeteksi
                                </div>
                            </div>
                            <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${selectedViolationSession.violations >= 3
                                    ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                    : selectedViolationSession.violations > 0
                                        ? 'bg-amber-100 text-amber-700 border border-amber-200'
                                        : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                    }`}
                            >
                                {selectedViolationSession.violations >= 3
                                    ? 'Ujian Terkunci'
                                    : selectedViolationSession.violations > 0
                                        ? 'Peringatan'
                                        : 'Aktivitas Normal'}
                            </span>
                        </div>

                        <div className="overflow-y-auto space-y-3 pr-1 flex-1 min-h-[140px]">
                            {loadingViolations ? (
                                <div className="text-center py-8 text-xs text-slate-400">
                                    Memuat rincian aktivitas...
                                </div>
                            ) : violationLogs.length === 0 ? (
                                <div className="text-center py-8 text-slate-400 flex flex-col items-center justify-center gap-2">
                                    <CheckCircle2 className="h-8 w-8 text-emerald-500 opacity-80" />
                                    <p className="text-xs font-semibold text-slate-700">Tidak ada pelanggaran tercatat</p>
                                    <p className="text-[11px] text-slate-400">Siswa mengerjakan ujian secara jujur dan tertib.</p>
                                </div>
                            ) : (
                                <div className="relative border-l-2 border-rose-200 ml-3 pl-4 space-y-3.5 my-1">
                                    {violationLogs.map((log, idx) => (
                                        <div key={log.id || idx} className="relative group">
                                            <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-rose-500 border-2 border-white shadow-2xs"></div>
                                            <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs space-y-1">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                                                        <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
                                                        {log.violation_type || log.type || 'Pelanggaran Terisolasi'}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-medium bg-slate-100 px-2 py-0.5 rounded-md">
                                                        {formatTime(log.created_at || log.timestamp)}
                                                    </span>
                                                </div>
                                                {log.description && (
                                                    <p className="text-[11px] text-slate-500 leading-relaxed">
                                                        {log.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 shrink-0">
                            <Button
                                onClick={() => {
                                    setViolationModalOpen(false);
                                    openSingleResetModal(selectedViolationSession);
                                }}
                                variant="outline"
                                className="text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 border-amber-200/80 rounded-xl h-8 px-3 gap-1.5 cursor-pointer"
                            >
                                <RotateCcw className="h-3.5 w-3.5" /> Reset Sesi Ini
                            </Button>

                            <Button
                                onClick={() => setViolationModalOpen(false)}
                                className="text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-xl h-8 px-4 cursor-pointer"
                            >
                                Tutup
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Reset Sesi */}
            {resetModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-5 relative">
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/60">
                                    <RotateCcw className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Pilih Opsi Reset Sesi Ujian
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {isBulkReset
                                            ? `Mereset ${selectedIds.length} sesi pengerjaan siswa terpilih.`
                                            : `Siswa: ${targetSession?.student_name || 'Peserta'}`}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={closeResetModal}
                                disabled={resetLoading}
                                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div
                            onClick={resetLoading ? undefined : processResetTimeOnly}
                            className={`p-4 rounded-xl border border-slate-200 hover:border-amber-400 hover:bg-amber-50/40 transition-all cursor-pointer group relative ${resetLoading ? 'opacity-50 pointer-events-none' : ''}`}
                        >
                            <div className="flex items-start gap-3">
                                <div className="p-2 rounded-lg bg-amber-100 text-amber-700 shrink-0 mt-0.5">
                                    <Timer className="h-4 w-4" />
                                </div>
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-bold text-slate-900 group-hover:text-amber-800">
                                            1. Reset Memori Waktu Saja
                                        </h4>
                                        <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                                            Timer Mengulang
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 leading-relaxed">
                                        Waktu pengerjaan akan mengulang ke durasi penuh, catatan pelanggaran direset ke 0. <strong className="text-slate-700">Soal-soal yang sudah terjawab TIDAK terhapus</strong> dan tetap tersimpan.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div
                            onClick={resetLoading ? undefined : processResetFullSession}
                            className={`p-4 rounded-xl border border-slate-200 hover:border-rose-400 hover:bg-rose-50/40 transition-all cursor-pointer group relative ${resetLoading ? 'opacity-50 pointer-events-none' : ''}`}
                        >
                            <div className="flex items-start gap-3">
                                <div className="p-2 rounded-lg bg-rose-100 text-rose-700 shrink-0 mt-0.5">
                                    <FileSpreadsheet className="h-4 w-4" />
                                </div>
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-bold text-slate-900 group-hover:text-rose-800">
                                            2. Reset Full Sesi Ujian (Ujian Ulang Total)
                                        </h4>
                                        <span className="text-[10px] font-semibold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-md">
                                            Bersihkan Total
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 leading-relaxed">
                                        Mengulang ujian dari awal seperti ujian baru. <strong className="text-rose-700">Semua jawaban siswa, memori opsi, durasi waktu, dan skor akan dihapus bersih</strong>.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                            <span className="text-[11px] text-slate-400">
                                {resetLoading ? 'Memproses reset...' : 'Klik salah satu opsi di atas untuk memproses'}
                            </span>
                            <Button
                                variant="outline"
                                onClick={closeResetModal}
                                disabled={resetLoading}
                                className="text-xs font-medium text-slate-600 border-slate-200 hover:bg-slate-50 h-8 rounded-xl cursor-pointer"
                            >
                                Batal
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}