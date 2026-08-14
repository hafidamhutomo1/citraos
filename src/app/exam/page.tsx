'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    KeyRound,
    User,
    GraduationCap,
    ArrowRight,
    ShieldCheck,
    Loader2,
    AlertCircle,
    BookOpen,
    Clock,
    Lock,
    Search,
    CheckCircle2
} from 'lucide-react';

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

export default function StudentPortalPage() {
    const router = useRouter();
    const supabase = createClient();

    const [studentNis, setStudentNis] = useState('');
    const [studentName, setStudentName] = useState('');
    const [studentClass, setStudentClass] = useState(ROMBEL_LIST[0]);
    const [token, setToken] = useState('');

    const [isSearchingStudent, setIsSearchingStudent] = useState(false);
    const [autoFoundStudent, setAutoFoundStudent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Load data identitas tersimpan di localStorage
    useEffect(() => {
        try {
            const savedProfile = localStorage.getItem('cbt_student_profile');
            if (savedProfile) {
                const parsed = JSON.parse(savedProfile);
                if (parsed.nis) setStudentNis(parsed.nis);
                if (parsed.name) setStudentName(parsed.name);
                if (parsed.class) setStudentClass(parsed.class);
            }
        } catch (e) {
            console.error('Gagal membaca profil tersimpan:', e);
        }
    }, []);

    // Function Auto-Lookup Data Siswa dari Supabase berdasarkan NISN / NIS
    const handleLookupStudent = async (nisValue: string) => {
        const cleanNis = nisValue.trim();
        if (!cleanNis || cleanNis.length < 3) return;

        setIsSearchingStudent(true);
        setAutoFoundStudent(false);

        try {
            // Search in profiles table
            const { data: profile } = await supabase
                .from('profiles')
                .select('*, classes!left(name)')
                .eq('nisn_nip', cleanNis)
                .maybeSingle();

            if (profile) {
                const foundName = profile.full_name || profile.name || '';
                const foundClass = profile.classes?.name || profile.class_name || profile.class_group || '';

                if (foundName) setStudentName(foundName);
                if (foundClass) {
                    const matchedRombel = ROMBEL_LIST.find(r => r.toLowerCase() === foundClass.toLowerCase());
                    setStudentClass(matchedRombel || foundClass);
                }
                setAutoFoundStudent(true);
            } else {
                // Fallback search in students table
                const { data: student } = await supabase
                    .from('students')
                    .select('*')
                    .or(`nisn.eq.${cleanNis},nis.eq.${cleanNis}`)
                    .maybeSingle();

                if (student) {
                    if (student.name) setStudentName(student.name);
                    const stClass = student.class_name || student.class_group || '';
                    if (stClass) {
                        const matchedRombel = ROMBEL_LIST.find(r => r.toLowerCase() === stClass.toLowerCase());
                        setStudentClass(matchedRombel || stClass);
                    }
                    setAutoFoundStudent(true);
                }
            }
        } catch (err) {
            console.warn('Error looking up student:', err);
        } finally {
            setIsSearchingStudent(false);
        }
    };

    const handleStartExam = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setLoading(true);

        const cleanNis = studentNis.trim();
        const cleanName = studentName.trim();
        const cleanClass = studentClass.trim();
        const cleanToken = token.trim().toUpperCase();

        try {
            // 1. Cari data Ujian berdasarkan Token & Status 'Aktif'
            const { data: exam, error: examError } = await supabase
                .from('exams')
                .select('*')
                .eq('token', cleanToken)
                .in('status', ['Aktif', 'aktif', 'Active', 'active'])
                .maybeSingle();

            if (examError) {
                console.error('Error querying exam:', examError);
                throw new Error('Terjadi kesalahan sistem saat memverifikasi token ujian.');
            }

            if (!exam) {
                throw new Error('Token Ujian tidak valid atau ujian belum diaktifkan oleh pengawas!');
            }

            // Validasi Rentang Waktu Ujian
            const now = new Date();
            if (exam.start_time && new Date(exam.start_time) > now) {
                throw new Error('Pelaksanaan ujian ini belum dimulai.');
            }
            if (exam.end_time && new Date(exam.end_time) < now) {
                throw new Error('Waktu pelaksanaan ujian ini sudah berakhir.');
            }

            // 2. Validasi Akses Multi-Rombel / Target Class
            let targetClasses: string[] = [];
            if (Array.isArray(exam.target_classes)) {
                targetClasses = exam.target_classes;
            } else if (typeof exam.target_classes === 'string') {
                try {
                    const parsed = JSON.parse(exam.target_classes);
                    if (Array.isArray(parsed)) targetClasses = parsed;
                } catch {
                    targetClasses = exam.target_classes.split(',').map((s: string) => s.trim());
                }
            } else if (exam.target_class) {
                targetClasses = exam.target_class.split(',').map((s: string) => s.trim());
            }

            if (targetClasses.length > 0) {
                const studentClassLower = cleanClass.toLowerCase();
                const isAllClasses = targetClasses.some(tc => tc.toLowerCase().includes('semua'));
                const isMatch = isAllClasses || targetClasses.some(tc =>
                    tc.toLowerCase() === studentClassLower ||
                    studentClassLower.includes(tc.toLowerCase()) ||
                    tc.toLowerCase().includes(studentClassLower)
                );

                if (!isMatch) {
                    throw new Error(`Token "${cleanToken}" diperuntukkan untuk Rombel [${targetClasses.join(', ')}], bukan ${cleanClass}.`);
                }
            }

            // 3. Simpan Profil Siswa Terverifikasi ke LocalStorage
            localStorage.setItem('cbt_student_profile', JSON.stringify({
                nis: cleanNis,
                name: cleanName,
                class: cleanClass
            }));

            // 4. Cek Sesi Ujian Eksisting
            const { data: existingSessions } = await supabase
                .from('exam_sessions')
                .select('*')
                .eq('exam_id', exam.id)
                .eq('student_nis', cleanNis);

            const finishedSession = existingSessions?.find(s =>
                s.status?.toLowerCase() === 'submitted' ||
                s.status?.toLowerCase() === 'finished' ||
                (typeof s.violations === 'number' && s.violations >= 3)
            );

            if (finishedSession) {
                throw new Error('Anda telah menyelesaikan atau dihentikan dari ujian ini. Akses masuk dikunci.');
            }

            const ongoingSession = existingSessions?.find(s => s.status?.toLowerCase() === 'ongoing');

            let activeSessionId = '';
            let sessionStartTime = new Date().toISOString();

            if (ongoingSession) {
                activeSessionId = ongoingSession.id;
                sessionStartTime = ongoingSession.started_at || ongoingSession.created_at || sessionStartTime;
            } else {
                const nowIso = new Date().toISOString();
                const { data: newSession, error: createError } = await supabase
                    .from('exam_sessions')
                    .insert({
                        exam_id: exam.id,
                        student_nis: cleanNis,
                        student_name: cleanName,
                        student_class: cleanClass,
                        status: 'ongoing',
                        violations: 0,
                        started_at: nowIso,
                    })
                    .select()
                    .single();

                if (createError) {
                    throw new Error('Gagal membuat sesi ujian baru. Silakan coba beberapa saat lagi.');
                }

                activeSessionId = newSession.id;
                sessionStartTime = newSession.started_at || nowIso;
            }

            // 5. Simpan info sesi aktif ke LocalStorage
            localStorage.setItem('cbt_student_session', JSON.stringify({
                sessionId: activeSessionId,
                examId: exam.id,
                studentNis: cleanNis,
                studentName: cleanName,
                studentClass: cleanClass,
                examTitle: exam.title,
                duration: exam.duration_minutes || exam.duration || 60,
                bankSoalId: exam.bank_soal_id || exam.question_bank_id,
                startTime: sessionStartTime
            }));

            // Redirect ke halaman pengerjaan ujian
            router.push(`/exam/${activeSessionId}`);
        } catch (err: any) {
            setErrorMsg(err?.message || 'Terjadi kesalahan sistem.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans relative overflow-hidden">
            <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/15 rounded-full blur-[128px] pointer-events-none" />
            <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-[128px] pointer-events-none" />

            <div className="w-full max-w-4xl bg-slate-900/90 border border-slate-800/80 rounded-2xl shadow-2xl shadow-black/50 overflow-hidden grid grid-cols-1 md:grid-cols-12 backdrop-blur-xl relative z-10">

                {/* Kolom Kiri: Branding & Informasi Ujian */}
                <div className="md:col-span-5 bg-gradient-to-br from-blue-900/40 via-slate-900 to-slate-950 p-6 sm:p-8 border-b md:border-b-0 md:border-r border-slate-800/80 flex flex-col justify-between relative">
                    <div className="space-y-6">
                        <div className="flex items-center gap-2">
                            <div className="h-9 w-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-black text-lg shadow-md shadow-blue-500/20">
                                C
                            </div>
                            <div>
                                <h2 className="text-sm font-bold text-slate-100 tracking-wide">CitraOS CBT</h2>
                                <p className="text-[10px] text-slate-400 font-medium">SMK Citra Edukasi Bangsa</p>
                            </div>
                        </div>

                        <div className="pt-2 space-y-2">
                            <h1 className="text-2xl font-extrabold text-white leading-snug">
                                Portal Akses Ujian Siswa
                            </h1>
                            <p className="text-xs text-slate-400 leading-relaxed">
                                Masukkan NISN Anda. Sistem akan memverifikasi identitas dan Rombel Anda secara otomatis.
                            </p>
                        </div>

                        <div className="space-y-3 pt-2">
                            <div className="flex items-start gap-3">
                                <div className="p-1 rounded-md bg-emerald-500/10 text-emerald-400 mt-0.5">
                                    <ShieldCheck className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-slate-200">Sistem Proteksi Ujian</h4>
                                    <p className="text-[11px] text-slate-400">Pencatatan pelanggaran tab & sakelar sistem otomatis.</p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3">
                                <div className="p-1 rounded-md bg-blue-500/10 text-blue-400 mt-0.5">
                                    <Clock className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="text-xs font-semibold text-slate-200">Autosave Realtime</h4>
                                    <p className="text-[11px] text-slate-400">Jawaban otomatis tersimpan ke server cloud Supabase.</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="pt-8 border-t border-slate-800/60 mt-6 md:mt-0">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            <span>Koneksi Terenkripsi SSL 256-Bit</span>
                        </div>
                    </div>
                </div>

                {/* Kolom Kanan: Form Input Data Siswa */}
                <div className="md:col-span-7 p-6 sm:p-8 bg-slate-900 flex flex-col justify-center">

                    {errorMsg && (
                        <div className="mb-6 p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs rounded-xl flex items-start gap-2.5">
                            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    <form onSubmit={handleStartExam} className="space-y-4">

                        {/* NISN / NIS dengan Auto-Lookup */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-medium text-slate-300">Nomor Induk Siswa (NISN / NIS)</Label>
                                {autoFoundStudent && (
                                    <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3" /> Terverifikasi
                                    </span>
                                )}
                            </div>
                            <div className="relative">
                                <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Masukkan NISN / NIS Anda..."
                                    value={studentNis}
                                    onChange={(e) => {
                                        setStudentNis(e.target.value);
                                        handleLookupStudent(e.target.value);
                                    }}
                                    onBlur={() => handleLookupStudent(studentNis)}
                                    className="pl-9 pr-10 bg-slate-950/60 border-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-100 placeholder:text-slate-600 text-xs h-10 rounded-lg transition-all"
                                    required
                                />
                                {isSearchingStudent && (
                                    <Loader2 className="absolute right-3 top-3 h-4 w-4 text-blue-400 animate-spin" />
                                )}
                            </div>
                        </div>

                        {/* Nama Lengkap Siswa */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-slate-300">Nama Lengkap Siswa</Label>
                            <div className="relative">
                                <GraduationCap className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                                <Input
                                    placeholder="Nama Lengkap Siswa"
                                    value={studentName}
                                    onChange={(e) => setStudentName(e.target.value)}
                                    className="pl-9 bg-slate-950/60 border-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-100 placeholder:text-slate-600 text-xs h-10 rounded-lg transition-all"
                                    required
                                />
                            </div>
                        </div>

                        {/* Dropdown Rombel / Kelas */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-slate-300">Kelas / Rombongan Belajar</Label>
                            <div className="relative">
                                <BookOpen className="absolute left-3 top-3 h-4 w-4 text-slate-400 z-10" />
                                <select
                                    value={studentClass}
                                    onChange={(e) => setStudentClass(e.target.value)}
                                    className="w-full pl-9 pr-3 bg-slate-950/60 border border-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-100 text-xs h-10 rounded-lg transition-all appearance-none cursor-pointer font-semibold"
                                    required
                                >
                                    {ROMBEL_LIST.map((rombel) => (
                                        <option key={rombel} value={rombel} className="bg-slate-900 text-slate-100">
                                            {rombel}
                                        </option>
                                    ))}
                                    {!ROMBEL_LIST.includes(studentClass) && studentClass && (
                                        <option value={studentClass} className="bg-slate-900 text-slate-100">
                                            {studentClass}
                                        </option>
                                    )}
                                </select>
                            </div>
                        </div>

                        {/* Box Input Token */}
                        <div className="pt-2">
                            <div className="p-4 bg-slate-950/80 rounded-xl border border-blue-500/20 space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-semibold text-blue-400 flex items-center gap-1.5">
                                        <KeyRound className="w-3.5 h-3.5" />
                                        <span>Token Ujian</span>
                                    </Label>
                                    <span className="text-[10px] text-slate-500">Minta token ke pengawas</span>
                                </div>
                                <Input
                                    placeholder="KODE TOKEN"
                                    value={token}
                                    onChange={(e) => setToken(e.target.value.toUpperCase())}
                                    className="bg-slate-900 border-slate-700/80 focus:border-blue-500 text-slate-100 placeholder:text-slate-700 font-mono font-bold tracking-widest text-center text-sm h-11 rounded-lg uppercase transition-all"
                                    maxLength={10}
                                    required
                                />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 text-xs font-semibold gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-700 disabled:bg-slate-800 disabled:text-slate-500 text-white transition-all cursor-pointer shadow-lg shadow-blue-600/20 mt-2"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" /> Memverifikasi Sesi Ujian...
                                </>
                            ) : (
                                <>
                                    Masuk ke Ruang Ujian <ArrowRight className="h-4 w-4" />
                                </>
                            )}
                        </Button>
                    </form>

                </div>
            </div>
        </div>
    );
}