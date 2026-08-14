'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Subject } from '@/types/database.types';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import {
    User,
    Mail,
    Lock,
    KeyRound,
    ArrowLeft,
    Eye,
    EyeOff,
    UserPlus,
    Sparkles,
    Loader2,
    CheckCircle2,
    AlertCircle,
    BookOpen
} from 'lucide-react';

export default function RegisterPage() {
    const router = useRouter();

    // State Data Mapel dari DB
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [loadingSubjects, setLoadingSubjects] = useState(true);

    // State Form
    const [formData, setFormData] = useState({
        fullName: '',
        email: '',
        subjectId: '',
        pinCode: '',
        password: '',
        confirmPassword: '',
    });

    // State UI
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Fetch daftar Mata Pelajaran saat komponen di-load
    useEffect(() => {
        let isMounted = true;

        async function fetchSubjects() {
            try {
                setLoadingSubjects(true);
                const supabase = createClient();
                const { data, error } = await supabase
                    .from('subjects')
                    .select('*')
                    .order('name', { ascending: true });

                if (error) {
                    console.error('Gagal mengambil data mata pelajaran:', error.message);
                } else if (data && isMounted) {
                    setSubjects(data);
                }
            } catch (err) {
                console.error('Kesalahan server saat mengambil data mapel:', err);
            } finally {
                if (isMounted) setLoadingSubjects(false);
            }
        }

        fetchSubjects();

        return () => {
            isMounted = false;
        };
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        // 1. Validasi Mata Pelajaran
        if (!formData.subjectId) {
            setErrorMsg('Silakan pilih Mata Pelajaran yang Anda ampu.');
            return;
        }

        // 2. Validasi Input Password
        if (formData.password !== formData.confirmPassword) {
            setErrorMsg('Konfirmasi password tidak cocok.');
            return;
        }

        if (formData.password.length < 6) {
            setErrorMsg('Password minimal harus 6 karakter.');
            return;
        }

        setLoading(true);

        try {
            const supabase = createClient();

            // 3. Verifikasi Kode PIN Sekolah via Server API
            const pinRes = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pin: formData.pinCode }),
            });

            const pinResult = await pinRes.json();
            if (!pinRes.ok || !pinResult.success) {
                throw new Error(pinResult.message || 'Kode PIN Sekolah tidak valid.');
            }

            // 4. Pendaftaran Akun di Supabase Auth
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: formData.email,
                password: formData.password,
                options: {
                    data: {
                        full_name: formData.fullName,
                        role: 'GURU',
                    },
                },
            });

            if (authError) {
                if (authError.message.includes('User already registered')) {
                    throw new Error('Email sudah terdaftar. Silakan gunakan email lain atau login.');
                }
                throw authError;
            }

            // 5. Simpan/Update Data Profil Pengajar ke Tabel 'profiles'
            if (authData.user) {
                const { error: profileError } = await supabase.from('profiles').upsert([
                    {
                        id: authData.user.id,
                        full_name: formData.fullName,
                        role: 'GURU',
                        mapel_id: formData.subjectId,
                    },
                ]);

                if (profileError) {
                    console.error('Peringatan simpan profil:', profileError.message);
                }
            }

            setSuccessMsg('Pendaftaran berhasil! Mengalihkan ke halaman login...');
            setTimeout(() => {
                router.push('/login');
            }, 1500);

        } catch (err: any) {
            setErrorMsg(err?.message || 'Gagal mendaftar. Silakan periksa data Anda.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans selection:bg-blue-500 selection:text-white">
            {/* Soft Ambient Background Light */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[650px] h-[650px] bg-gradient-to-tr from-blue-200/40 via-indigo-100/30 to-sky-200/40 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-blue-100/50 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -top-20 -left-20 w-80 h-80 bg-indigo-100/40 rounded-full blur-2xl pointer-events-none" />

            {/* Back Button Container */}
            <div className="w-full max-w-lg mb-3 sm:mb-0 sm:absolute sm:top-6 sm:left-6 sm:w-auto z-20 flex justify-start">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-all bg-white/80 hover:bg-white backdrop-blur-md px-4 py-2.5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md"
                >
                    <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Beranda
                </Link>
            </div>

            {/* Main Register Card */}
            <Card className="w-full max-w-lg bg-white/80 backdrop-blur-2xl rounded-[2.5rem] border border-slate-200/70 text-slate-800 shadow-2xl shadow-blue-900/5 relative z-10 p-3 sm:p-6 transition-all my-2 sm:my-0">
                <CardHeader className="text-center pb-3 pt-2 space-y-2.5">
                    <div className="mx-auto w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-b from-blue-500 to-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/25 ring-8 ring-blue-500/10">
                        <UserPlus className="h-7 w-7 sm:h-8 sm:w-8" />
                    </div>

                    <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-600 text-[10px] font-bold uppercase tracking-wider mb-1">
                            <Sparkles className="h-3 w-3" /> CitraOS Portal
                        </div>
                        <CardTitle className="text-2xl font-extrabold text-slate-900 tracking-tight">
                            Pendaftaran Akun Guru
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-500 leading-relaxed max-w-xs sm:max-w-sm mx-auto">
                            Buat akun pengajar untuk mulai menyusun bank soal & ujian sekolah.
                        </CardDescription>
                    </div>
                </CardHeader>

                <CardContent className="pt-2 space-y-4">
                    {/* Alert Error */}
                    {errorMsg && (
                        <div className="p-3.5 bg-rose-50/90 border border-rose-200/80 text-rose-700 text-xs font-medium rounded-2xl flex items-start gap-2.5 shadow-xs">
                            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                            <span className="leading-tight">{errorMsg}</span>
                        </div>
                    )}

                    {/* Alert Sukses */}
                    {successMsg && (
                        <div className="p-3.5 bg-emerald-50/90 border border-emerald-200/80 text-emerald-700 text-xs font-medium rounded-2xl flex items-start gap-2.5 shadow-xs">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                            <span className="leading-tight">{successMsg}</span>
                        </div>
                    )}

                    {/* Form Registrasi */}
                    <form onSubmit={handleSubmit} className="space-y-3.5">
                        {/* Input Nama Lengkap */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 pl-1">
                                Nama Lengkap & Gelar
                            </Label>
                            <div className="relative group">
                                <User className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <Input
                                    type="text"
                                    name="fullName"
                                    placeholder="Contoh: Ahmad Fauzi, S.Pd"
                                    value={formData.fullName}
                                    onChange={handleChange}
                                    className="pl-11 bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                    required
                                />
                            </div>
                        </div>

                        {/* Dropdown Mata Pelajaran */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 pl-1">
                                Mata Pelajaran yang Diampu
                            </Label>
                            <div className="relative group">
                                <BookOpen className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors pointer-events-none z-10" />
                                <select
                                    name="subjectId"
                                    value={formData.subjectId}
                                    onChange={handleChange}
                                    disabled={loadingSubjects}
                                    className="w-full pl-11 pr-8 bg-slate-100/60 border border-slate-200/80 text-slate-900 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 focus:outline-none transition-all shadow-2xs cursor-pointer disabled:cursor-not-allowed"
                                    required
                                >
                                    <option value="" disabled className="bg-white text-slate-500">
                                        {loadingSubjects ? 'Memuat mata pelajaran...' : '-- Pilih Mata Pelajaran --'}
                                    </option>
                                    {subjects && subjects.length > 0 ? (
                                        subjects.map((sub) => (
                                            <option key={sub.id} value={sub.id} className="bg-white text-slate-900 py-1">
                                                {sub.name} ({sub.code})
                                            </option>
                                        ))
                                    ) : (
                                        !loadingSubjects && (
                                            <option value="" disabled className="bg-white text-rose-500">
                                                Data mata pelajaran belum tersedia
                                            </option>
                                        )
                                    )}
                                </select>
                            </div>
                        </div>

                        {/* Input Email */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 pl-1">
                                Email Pengajar
                            </Label>
                            <div className="relative group">
                                <Mail className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <Input
                                    type="email"
                                    name="email"
                                    placeholder="Alamat email aktif Anda"
                                    value={formData.email}
                                    onChange={handleChange}
                                    className="pl-11 bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                    required
                                />
                            </div>
                        </div>

                        {/* Input PIN Kode Sekolah */}
                        <div className="space-y-1.5">
                            <div className="flex justify-between items-center px-1">
                                <Label className="text-xs font-bold text-slate-700">
                                    Kode PIN Sekolah
                                </Label>
                                <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200/50">
                                    Diminta dari Admin
                                </span>
                            </div>
                            <div className="relative group">
                                <KeyRound className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <Input
                                    type="text"
                                    name="pinCode"
                                    placeholder="MASUKKAN KODE PIN GURU"
                                    value={formData.pinCode}
                                    onChange={handleChange}
                                    className="pl-11 uppercase font-mono tracking-wider bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:tracking-normal text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                    required
                                />
                            </div>
                        </div>

                        {/* Grid Password */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-700 pl-1">Password</Label>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                    <Input
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        placeholder="••••••••"
                                        value={formData.password}
                                        onChange={handleChange}
                                        className="pl-11 pr-10 bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-slate-700 pl-1">Ulangi Password</Label>
                                <div className="relative group">
                                    <Lock className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                    <Input
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        name="confirmPassword"
                                        placeholder="••••••••"
                                        value={formData.confirmPassword}
                                        onChange={handleChange}
                                        className="pl-11 pr-10 bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                                    >
                                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 text-xs font-bold gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-lg shadow-blue-600/25 transition-all mt-4"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Mendaftarkan Akun...
                                </>
                            ) : (
                                'Daftar Akun Guru'
                            )}
                        </Button>
                    </form>

                    {/* Link Login */}
                    <div className="mt-4 text-center pt-3.5 border-t border-slate-100">
                        <p className="text-xs text-slate-500 font-medium">
                            Sudah memiliki akun?{' '}
                            <Link
                                href="/login"
                                className="font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                            >
                                Masuk di Sini
                            </Link>
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Footer Copyright */}
            <p className="text-[11px] text-slate-400 font-medium text-center mt-6">
                © {new Date().getFullYear()} CitraOS CBT - Sistem Ujian Sekolah Terintegrasi.
            </p>
        </div>
    );
}