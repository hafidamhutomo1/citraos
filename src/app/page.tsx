import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    GraduationCap,
    ShieldCheck,
    ArrowRight,
    Sparkles,
    Clock,
    Lock,
    BarChart3,
    Zap,
    CheckCircle2,
    Shield
} from 'lucide-react';

export default function HomePage() {
    return (
        <div className="min-h-screen bg-slate-50/60 text-slate-800 flex flex-col justify-between items-center p-4 sm:p-8 relative overflow-hidden font-sans selection:bg-blue-500 selection:text-white">

            {/* Ambient Background Grid & Glow */}
            <div className="absolute inset-0 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px] opacity-30 pointer-events-none" />
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-tr from-blue-300/30 via-indigo-200/20 to-sky-200/30 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-200/30 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -top-24 -right-24 w-96 h-96 bg-indigo-200/30 rounded-full blur-3xl pointer-events-none" />

            {/* Top Navigation / Brand Bar */}
            <header className="w-full max-w-5xl flex items-center justify-between z-10 pt-2">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 via-blue-500 to-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20 font-black text-xl tracking-tight">
                        C
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-extrabold text-slate-900 tracking-tight text-lg">CitraOS</span>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50/80 px-2.5 py-0.5 rounded-full border border-blue-200/60 shadow-2xs backdrop-blur-xs">
                                CBT Portal
                            </span>
                        </div>
                    </div>
                </div>

                <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-slate-600 bg-white/80 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-slate-200/80 shadow-2xs hover:border-slate-300 transition-colors">
                    <Zap className="h-3.5 w-3.5 text-amber-500 fill-amber-500 animate-pulse" />
                    <span>Versi Terbaru • Ultra Fast</span>
                </div>
            </header>

            {/* Main Hero Container */}
            <main className="w-full max-w-4xl mx-auto flex flex-col items-center text-center space-y-8 z-10 my-auto py-8">

                {/* Hero Badge */}
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/80 border border-slate-200/80 shadow-2xs text-xs font-semibold text-slate-700 backdrop-blur-md hover:scale-105 transition-transform duration-300 cursor-default">
                    <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                    <span>Platform Ujian CBT Berbasis Cloud Modern</span>
                </div>

                {/* Hero Title & Subtitle */}
                <div className="space-y-3.5 max-w-2xl">
                    <h1 className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight leading-[1.12]">
                        Selamat Datang di <br />
                        <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 bg-clip-text text-transparent">
                            CitraOS CBT Portal
                        </span>
                    </h1>
                    <p className="text-slate-500 text-sm sm:text-base leading-relaxed max-w-lg mx-auto font-normal">
                        Sistem ujian sekolah terintegrasi dengan proteksi keamanan tinggi, timer akurat, dan rekap penilaian otomatis.
                    </p>
                </div>

                {/* Role Selection Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-2xl pt-2">

                    {/* Portal Siswa Card */}
                    <Card className="group relative bg-white/80 backdrop-blur-xl border border-slate-200/80 rounded-3xl p-6 sm:p-7 text-left shadow-lg shadow-slate-200/40 hover:shadow-2xl hover:shadow-blue-500/10 hover:border-blue-400/80 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-400/10 rounded-full blur-2xl group-hover:bg-blue-500/20 transition-all pointer-events-none" />

                        <div className="space-y-4 relative z-10">
                            <div className="flex items-center justify-between">
                                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center group-hover:scale-110 group-hover:bg-blue-600 group-hover:text-white transition-all duration-300 shadow-xs border border-blue-100/50">
                                    <GraduationCap className="h-6 w-6" />
                                </div>
                                <span className="text-[10px] font-bold text-blue-600 bg-blue-50/80 px-2.5 py-1 rounded-full border border-blue-100/80 shadow-2xs">
                                    Peserta Ujian
                                </span>
                            </div>

                            <div>
                                <h2 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                                    Portal Siswa
                                </h2>
                                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                                    Masuk menggunakan Kode Token Ujian yang diberikan oleh pengawas di ruangan.
                                </p>
                            </div>

                            <ul className="space-y-2 pt-1 text-[11px] text-slate-600 font-medium">
                                <li className="flex items-center gap-2">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                    <span>Tampilan Soal Responsif & Jelas</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                    <span>Penyimpanan Jawaban Otomatis</span>
                                </li>
                            </ul>
                        </div>

                        <div className="pt-6 relative z-10">
                            <Link href="/exam" className="w-full block">
                                <Button className="w-full h-11 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 text-white font-bold text-xs gap-2 shadow-md shadow-blue-500/25 active:scale-[0.98] transition-all">
                                    Masuk Halaman Ujian
                                    <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                                </Button>
                            </Link>
                        </div>
                    </Card>

                    {/* Portal Staff / Guru Card */}
                    <Card className="group relative bg-white/80 backdrop-blur-xl border border-slate-200/80 rounded-3xl p-6 sm:p-7 text-left shadow-lg shadow-slate-200/40 hover:shadow-2xl hover:shadow-indigo-500/10 hover:border-indigo-400/80 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-400/10 rounded-full blur-2xl group-hover:bg-indigo-500/20 transition-all pointer-events-none" />

                        <div className="space-y-4 relative z-10">
                            <div className="flex items-center justify-between">
                                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300 shadow-xs border border-indigo-100/50">
                                    <ShieldCheck className="h-6 w-6" />
                                </div>
                                <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50/80 px-2.5 py-1 rounded-full border border-indigo-100/80 shadow-2xs">
                                    Admin & Pengawas
                                </span>
                            </div>

                            <div>
                                <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                                    Portal Staff & Pengawas
                                </h2>
                                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                                    Kelola bank soal, token ujian, serta pantau progres siswa secara real-time.
                                </p>
                            </div>

                            <ul className="space-y-2 pt-1 text-[11px] text-slate-600 font-medium">
                                <li className="flex items-center gap-2">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                                    <span>Monitoring Pengerjaan Siswa</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                                    <span>Ekspor Hasil Rekap nilai Excel</span>
                                </li>
                            </ul>
                        </div>

                        <div className="pt-6 relative z-10">
                            <Link href="/login" className="w-full block">
                                <Button variant="outline" className="w-full h-11 rounded-2xl border-slate-200 bg-white/90 hover:bg-slate-50 hover:border-slate-300 text-slate-800 font-bold text-xs gap-2 shadow-2xs active:scale-[0.98] transition-all">
                                    Login Portal Staff
                                    <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                                </Button>
                            </Link>
                        </div>
                    </Card>

                </div>

                {/* Feature Cards Grid (Bottom Highlights) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-4 w-full max-w-2xl">
                    <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/70 shadow-2xs hover:shadow-md hover:border-slate-300/80 hover:-translate-y-0.5 transition-all duration-200 text-left space-y-1.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Lock className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-900">Anti-Curang</p>
                            <p className="text-[10px] text-slate-500 font-medium">Deteksi Pindah Tab</p>
                        </div>
                    </div>

                    <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/70 shadow-2xs hover:shadow-md hover:border-slate-300/80 hover:-translate-y-0.5 transition-all duration-200 text-left space-y-1.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Clock className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-900">Timer Presisi</p>
                            <p className="text-[10px] text-slate-500 font-medium">Auto Submit Selesai</p>
                        </div>
                    </div>

                    <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/70 shadow-2xs hover:shadow-md hover:border-slate-300/80 hover:-translate-y-0.5 transition-all duration-200 text-left space-y-1.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <BarChart3 className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-900">Kalkulasi Cepat</p>
                            <p className="text-[10px] text-slate-500 font-medium">Nilai Langsung Keluar</p>
                        </div>
                    </div>

                    <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/70 shadow-2xs hover:shadow-md hover:border-slate-300/80 hover:-translate-y-0.5 transition-all duration-200 text-left space-y-1.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Shield className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-900">Data Aman</p>
                            <p className="text-[10px] text-slate-500 font-medium">Tersimpan di Cloud</p>
                        </div>
                    </div>
                </div>

            </main>

            {/* Bottom Footer */}
            <footer className="w-full max-w-5xl text-center py-4 z-10">
                <p className="text-[11px] font-medium text-slate-400">
                    © {new Date().getFullYear()} CitraOS CBT - Platform Ujian Sekolah Terintegrasi. Hak Cipta Dilindungi.
                </p>
            </footer>

        </div>
    );
}