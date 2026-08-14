'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
    BookOpen,
    Clock,
    Users,
    CheckCircle2,
    PlusCircle,
    Activity,
    ArrowRight,
    Loader2,
    KeyRound,
    Calendar
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface ExamItem {
    id: string;
    title: string;
    subject: string | null;
    mapel_id?: string | null;
    target_class: string | null;
    created_at: string;
    status: string | null;
    token: string | null;
    duration_minutes: number | null;
    start_time: string | null;
    end_time: string | null;
}

export default function DashboardBerandaPage() {
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [userName, setUserName] = useState<string>('');
    const [userRole, setUserRole] = useState<string>('GURU');
    const [stats, setStats] = useState({
        bankSoal: 0,
        ujianAktif: 0,
        totalSiswa: 0,
        submisiUjian: 0,
    });
    const [activeExams, setActiveExams] = useState<ExamItem[]>([]);

    // Helper: Pengecekan apakah ujian sedang berlangsung secara real-time
    const checkExamStatus = (exam: ExamItem) => {
        const statusLower = exam.status?.toLowerCase() || '';

        if (statusLower !== 'aktif' && statusLower !== 'active') {
            return { isOngoing: false, label: exam.status || 'Nonaktif', color: 'bg-slate-100 text-slate-600' };
        }

        const now = new Date();
        const startTime = exam.start_time ? new Date(exam.start_time) : null;
        const endTime = exam.end_time ? new Date(exam.end_time) : null;

        if (startTime && now < startTime) {
            return { isOngoing: false, label: 'Mendatang', color: 'bg-amber-100 text-amber-700' };
        }

        if (endTime && now > endTime) {
            return { isOngoing: false, label: 'Selesai', color: 'bg-slate-100 text-slate-500' };
        }

        return { isOngoing: true, label: 'Berlangsung', color: 'bg-emerald-100 text-emerald-700' };
    };

    useEffect(() => {
        async function fetchDashboardData() {
            try {
                setLoading(true);

                // 1. Ambil Data User & Profil lengkap (termasuk Role & Mapel ID)
                const { data: { user } } = await supabase.auth.getUser();
                
                let currentRole = 'GURU';
                let currentMapelId: string | null = null;

                if (user) {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('full_name, name, role, mapel_id')
                        .eq('id', user.id)
                        .maybeSingle();

                    const fetchedName =
                        profile?.full_name ||
                        profile?.name ||
                        user.user_metadata?.full_name ||
                        user.user_metadata?.name ||
                        'Pengajar';

                    currentRole = profile?.role || 'GURU';
                    currentMapelId = profile?.mapel_id || null;

                    setUserName(fetchedName);
                    setUserRole(currentRole);
                }

                // 2. Siapkan Query Terfilter Berdasarkan Role
                let bankSoalQuery = supabase.from('question_banks').select('*', { count: 'exact', head: true });
                let examsQuery = supabase.from('exams').select('*').order('created_at', { ascending: false });

                // JIKA ROLE GURU: Filter hanya data milik mapel guru tersebut
                if (currentRole === 'GURU' && currentMapelId) {
                    bankSoalQuery = bankSoalQuery.eq('mapel_id', currentMapelId);
                    examsQuery = examsQuery.eq('mapel_id', currentMapelId);
                }

                // 3. Jalankan Query Paralel
                const [
                    { count: bankSoalCount },
                    { data: examsData },
                    { count: siswaCount },
                    { count: submisiCount }
                ] = await Promise.all([
                    bankSoalQuery,
                    examsQuery,
                    // Total siswa khusus yang ber-role SISWA
                    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'SISWA'),
                    supabase.from('exam_submissions').select('*', { count: 'exact', head: true })
                ]);

                const examsList = (examsData as ExamItem[]) || [];

                // Filter ujian yang sedang berlangsung
                const activeList = examsList.filter((exam) => checkExamStatus(exam).isOngoing);

                setStats({
                    bankSoal: bankSoalCount ?? 0,
                    ujianAktif: activeList.length,
                    totalSiswa: siswaCount ?? 0,
                    submisiUjian: submisiCount ?? 0,
                });

                setActiveExams(examsList);
            } catch (error) {
                console.error('Gagal mengambil data dashboard:', error);
            } finally {
                setLoading(false);
            }
        }

        fetchDashboardData();
    }, [supabase]);

    return (
        <div className="p-6 max-w-6xl mx-auto space-y-6 text-slate-800">
            {/* GREETING HEADER */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                        Selamat Datang Kembali, {loading ? (
                            <span className="inline-block w-32 h-6 bg-slate-200 animate-pulse rounded-md"></span>
                        ) : (
                            `${userName}!`
                        )} 👋
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        {userRole === 'OPERATOR' 
                            ? 'Anda masuk sebagai Operator (Akses Penuh Seluruh Mapel & Sistem).' 
                            : 'Berikut adalah ringkasan aktivitas CBT dan status pelaksanaan ujian mapel Anda.'}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <Link
                        href="/dashboard/bank-soal"
                        className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                    >
                        Kelola Soal
                    </Link>
                    <Link
                        href="/dashboard/exams"
                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs"
                    >
                        <PlusCircle className="h-4 w-4" /> Buat Ujian Baru
                    </Link>
                </div>
            </div>

            {/* RINGKASAN STATISTIK */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                        <BookOpen className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Bank Soal</p>
                        <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                            {loading ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : stats.bankSoal}
                        </h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                        <Activity className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Ujian Aktif</p>
                        <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                            {loading ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : stats.ujianAktif}
                        </h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="p-3 bg-violet-50 text-violet-600 rounded-xl">
                        <Users className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Total Siswa</p>
                        <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                            {loading ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : stats.totalSiswa}
                        </h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
                        <CheckCircle2 className="h-6 w-6" />
                    </div>
                    <div>
                        <p className="text-xs font-medium text-slate-500">Submisi Ujian</p>
                        <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                            {loading ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" /> : stats.submisiUjian}
                        </h3>
                    </div>
                </div>
            </div>

            {/* SEKSI INFORMASI CEPAT & UJIAN BERJALAN */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Clock className="h-4 w-4 text-blue-600" />
                            Pelaksanaan Ujian
                        </h2>
                        <Link href="/dashboard/exams" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
                            Lihat Semua <ArrowRight className="h-3 w-3" />
                        </Link>
                    </div>

                    <div className="space-y-3">
                        {loading ? (
                            <div className="flex items-center justify-center py-8">
                                <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                            </div>
                        ) : activeExams.length === 0 ? (
                            <p className="text-xs text-slate-500 text-center py-6">Belum ada ujian terdaftar untuk mapel ini.</p>
                        ) : (
                            activeExams.map((exam) => {
                                const statusInfo = checkExamStatus(exam);

                                return (
                                    <div key={exam.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${statusInfo.color}`}>
                                                    {statusInfo.label}
                                                </span>
                                                {exam.token && (
                                                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md border border-blue-100 flex items-center gap-1">
                                                        <KeyRound className="h-2.5 w-2.5" /> {exam.token}
                                                    </span>
                                                )}
                                            </div>
                                            <h4 className="text-sm font-bold text-slate-900">{exam.title}</h4>
                                            <p className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                                                <span>Mapel: <strong>{exam.subject || '-'}</strong></span>
                                                <span>•</span>
                                                <span>Kelas: <strong>{exam.target_class || 'Semua'}</strong></span>
                                                {exam.duration_minutes && (
                                                    <>
                                                        <span>•</span>
                                                        <span className="flex items-center gap-1">
                                                            <Calendar className="h-3 w-3 text-slate-400" /> {exam.duration_minutes} Menit
                                                        </span>
                                                    </>
                                                )}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            <Link
                                                href="/dashboard/exams"
                                                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-100 text-slate-700 transition-colors"
                                            >
                                                Pantau Live
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                    <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">Akses Cepat</h2>
                    <div className="space-y-2">
                        <Link
                            href="/dashboard/bank-soal"
                            className="block p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-colors"
                        >
                            <p className="text-xs font-bold text-slate-800">Bank Soal</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Buat, edit, dan atur butir pertanyaan</p>
                        </Link>

                        <Link
                            href="/dashboard/exams"
                            className="block p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-colors"
                        >
                            <p className="text-xs font-bold text-slate-800">Rencana Ujian</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Jadwalkan ujian dan rilis token</p>
                        </Link>

                        <Link
                            href="/dashboard/siswa"
                            className="block p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 transition-colors"
                        >
                            <p className="text-xs font-bold text-slate-800">Data Siswa</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Kelola data peserta dan akun ujian</p>
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}