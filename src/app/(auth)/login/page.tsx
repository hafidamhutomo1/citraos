'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Lock, Mail, Loader2, AlertCircle, ShieldCheck, Eye, EyeOff, ArrowLeft, Sparkles } from 'lucide-react';
import Link from 'next/link';

export default function StaffLoginPage() {
    const router = useRouter();
    const supabase = createClient();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setLoading(true);

        try {
            const { error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                if (error.message.includes('Invalid login credentials')) {
                    throw new Error('Email atau Password yang Anda masukkan salah.');
                }
                throw error;
            }

            router.push('/dashboard');
            router.refresh();
        } catch (err: any) {
            setErrorMsg(err?.message || 'Gagal login. Periksa koneksi dan kredensial Anda.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans selection:bg-blue-500 selection:text-white">
            {/* Soft Ambient Background Light */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-blue-200/40 via-indigo-100/30 to-sky-200/40 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 -right-20 w-80 h-80 bg-blue-100/50 rounded-full blur-2xl pointer-events-none" />

            {/* Back Button */}
            <div className="w-full max-w-lg mb-3 sm:mb-0 sm:absolute sm:top-6 sm:left-6 sm:w-auto z-20 flex justify-start">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-all bg-white/70 hover:bg-white backdrop-blur-md px-4 py-2.5 rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md"
                >
                    <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Beranda
                </Link>
            </div>

            {/* Main Login Card */}
            <Card className="w-full max-w-md bg-white/80 backdrop-blur-2xl rounded-[2.5rem] border border-slate-200/70 text-slate-800 shadow-2xl shadow-blue-900/5 relative z-10 p-4 sm:p-6 transition-all">
                <CardHeader className="text-center pb-4 pt-4 space-y-3">
                    {/* Floating Icon Badge */}
                    <div className="mx-auto w-16 h-16 bg-gradient-to-b from-blue-500 to-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/25 ring-8 ring-blue-500/10">
                        <ShieldCheck className="h-8 w-8" />
                    </div>

                    <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-600 text-[10px] font-bold uppercase tracking-wider mb-1">
                            <Sparkles className="h-3 w-3" /> CitraOS Portal
                        </div>
                        <CardTitle className="text-2xl font-extrabold text-slate-900 tracking-tight">
                            Portal Pengawas & Staff
                        </CardTitle>
                        <CardDescription className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                            Masuk untuk mengelola paket ujian & memantau pengerjaan siswa secara real-time.
                        </CardDescription>
                    </div>
                </CardHeader>

                <CardContent className="pt-2">
                    <form onSubmit={handleLogin} className="space-y-4">
                        {/* Error Alert */}
                        {errorMsg && (
                            <div className="p-3.5 bg-rose-50/90 border border-rose-200/80 text-rose-700 text-xs font-medium rounded-2xl flex items-start gap-2.5 shadow-xs">
                                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                                <span className="leading-tight">{errorMsg}</span>
                            </div>
                        )}

                        {/* Input Email */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 pl-1">
                                Email Administrator / Guru
                            </Label>
                            <div className="relative group">
                                <Mail className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <Input
                                    type="email"
                                    placeholder="Alamat email Anda"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="pl-11 bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                    required
                                />
                            </div>
                        </div>

                        {/* Input Password */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-slate-700 pl-1">Password</Label>
                            <div className="relative group">
                                <Lock className="absolute left-4 top-3.5 h-4 w-4 text-slate-400 group-focus-within:text-blue-600 transition-colors" />
                                <Input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="••••••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="pl-11 pr-11 bg-slate-100/60 border-slate-200/80 text-slate-900 placeholder:text-slate-400 text-xs h-11 rounded-2xl focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-600/10 transition-all shadow-2xs"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 transition-colors p-0.5"
                                    title={showPassword ? 'Sembunyikan Password' : 'Tampilkan Password'}
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 text-xs font-bold gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white shadow-lg shadow-blue-600/25 transition-all mt-2"
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Memverifikasi Kredensial...
                                </>
                            ) : (
                                'Masuk ke Dashboard'
                            )}
                        </Button>
                    </form>

                    {/* Link ke Pendaftaran Akun Guru */}
                    <div className="mt-5 text-center pt-4 border-t border-slate-100">
                        <p className="text-xs text-slate-500 font-medium">
                            Belum memiliki akun guru?{' '}
                            <Link
                                href="/register"
                                className="font-bold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                            >
                                Daftar Akun Baru
                            </Link>
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Footer Copyright */}
            <p className="text-[11px] text-slate-400 font-medium text-center mt-6">
                © {new Date().getFullYear()} CitraOS - Sistem Ujian CBT Online. Hak Cipta Dilindungi.
            </p>
        </div>
    );
}