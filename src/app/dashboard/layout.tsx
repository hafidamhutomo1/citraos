'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
    LayoutDashboard,
    GraduationCap,
    BookOpen,
    ChevronDown,
    Users,
    Settings,
    LogOut,
    Menu,
    X,
    Loader2,
    Shield
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

interface UserProfile {
    name: string;
    role: string;
    isOperator: boolean;
    initial: string;
}

function Sidebar({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
    const pathname = usePathname();
    const router = useRouter();
    const supabase = createClient();

    const cbtSubMenus = [
        { title: 'Soal', href: '/dashboard/bank-soal' },
        { title: 'Rencana Ujian', href: '/dashboard/exams' },
        { title: 'Monitor Ujian', href: '/dashboard/monitor' },
        { title: 'Nilai Ujian', href: '/dashboard/rekap' },
    ];

    const isCbtActive = cbtSubMenus.some((sub) => pathname.startsWith(sub.href));
    const [isCbtOpen, setIsCbtOpen] = useState(true);

    const [profile, setProfile] = useState<UserProfile>({
        name: '',
        role: 'Pengajar CBT',
        isOperator: false,
        initial: 'P',
    });
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);

    useEffect(() => {
        async function fetchUser() {
            try {
                const { data: { user } } = await supabase.auth.getUser();

                // PROTEKSI AKSES: Jika tidak ada user login, tendang langsung ke /login
                if (!user) {
                    router.replace('/login');
                    return;
                }

                const { data: dbProfile } = await supabase
                    .from('profiles')
                    .select('full_name, name, role')
                    .eq('id', user.id)
                    .maybeSingle();

                const fullName =
                    dbProfile?.full_name ||
                    dbProfile?.name ||
                    user.user_metadata?.full_name ||
                    user.user_metadata?.name ||
                    user.email?.split('@')[0] ||
                    'Pengajar';

                const rawRole = (dbProfile?.role || 'GURU').toUpperCase();
                const isOp = rawRole === 'OPERATOR' || user.email === 'citraos@sekolah.sch.id';
                const roleText = isOp ? 'Operator Sekolah' : 'Pengajar CBT';
                const initial = fullName.charAt(0).toUpperCase();

                setProfile({
                    name: fullName,
                    role: roleText,
                    isOperator: isOp,
                    initial: initial,
                });
            } catch (err) {
                console.error('Gagal memuat profil sidebar:', err);
                router.replace('/login');
            } finally {
                setLoading(false);
            }
        }

        fetchUser();
    }, [supabase, router]);

    const handleLogout = async () => {
        try {
            setLoggingOut(true);
            await supabase.auth.signOut();
            router.push('/login');
        } catch (error) {
            console.error('Gagal keluar:', error);
        } finally {
            setLoggingOut(false);
        }
    };

    return (
        <>
            {/* OVERLAY MOBILE BACKDROP */}
            {isOpen && (
                <div
                    className="fixed inset-0 bg-slate-900/40 z-40 md:hidden backdrop-blur-xs"
                    onClick={onClose}
                />
            )}

            <aside
                className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between p-4 shrink-0 transition-transform duration-200 ease-in-out md:static md:translate-x-0 ${isOpen ? 'translate-x-0' : '-translate-x-full'
                    }`}
            >
                <div className="space-y-6">
                    {/* LOGO BRAND */}
                    <div className="flex items-center justify-between px-2">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold shadow-md shadow-blue-200">
                                <GraduationCap className="h-5 w-5" />
                            </div>
                            <div>
                                <h2 className="font-bold text-slate-900 text-base leading-tight">CitraOS</h2>
                                <p className="text-[10px] text-slate-400 font-medium">Panel Pengajar CBT</p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* MENU NAVIGASI */}
                    <nav className="space-y-1">
                        <Link
                            href="/dashboard"
                            onClick={onClose}
                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${pathname === '/dashboard'
                                ? 'bg-blue-50 text-blue-600 font-bold'
                                : 'text-slate-600 hover:bg-slate-50'
                                }`}
                        >
                            <LayoutDashboard className="h-4 w-4" /> Beranda
                        </Link>

                        <div>
                            <button
                                onClick={() => setIsCbtOpen(!isCbtOpen)}
                                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${isCbtActive ? 'text-blue-600' : 'text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <BookOpen className="h-4 w-4 text-blue-600" />
                                    <span className="font-bold">CBT</span>
                                </div>
                                <ChevronDown
                                    className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${isCbtOpen ? 'rotate-180' : ''
                                        }`}
                                />
                            </button>

                            {isCbtOpen && (
                                <div className="ml-4 pl-4 border-l border-slate-100 space-y-1 mt-1">
                                    {cbtSubMenus.map((sub) => {
                                        const isActive = pathname === sub.href;
                                        return (
                                            <Link
                                                key={sub.href}
                                                href={sub.href}
                                                onClick={onClose}
                                                className={`block px-3 py-2 rounded-lg text-xs font-medium transition-colors ${isActive
                                                    ? 'bg-blue-50 text-blue-600 font-bold'
                                                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                                                    }`}
                                            >
                                                {sub.title}
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <Link
                            href="/dashboard/siswa"
                            onClick={onClose}
                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${pathname === '/dashboard/siswa'
                                ? 'bg-blue-50 text-blue-600 font-bold'
                                : 'text-slate-600 hover:bg-slate-50'
                                }`}
                        >
                            <Users className="h-4 w-4" /> Data Siswa
                        </Link>

                        {/* MENU KHUSUS OPERATOR: PENGATURAN SEKOLAH */}
                        {profile.isOperator && (
                            <Link
                                href="/dashboard/settings"
                                onClick={onClose}
                                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${pathname === '/dashboard/settings'
                                    ? 'bg-blue-50 text-blue-600 font-bold'
                                    : 'text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                <Settings className="h-4 w-4" /> Pengaturan Sekolah
                            </Link>
                        )}
                    </nav>
                </div>

                {/* PROFILE & LOGOUT */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center gap-3 px-2">
                        {loading ? (
                            <div className="w-8 h-8 rounded-full bg-slate-200 animate-pulse shrink-0" />
                        ) : (
                            <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                                {profile.initial}
                            </div>
                        )}
                        <div className="overflow-hidden min-w-0">
                            {loading ? (
                                <div className="space-y-1">
                                    <div className="w-24 h-3 bg-slate-200 animate-pulse rounded" />
                                    <div className="w-16 h-2.5 bg-slate-200 animate-pulse rounded" />
                                </div>
                            ) : (
                                <>
                                    <p className="text-xs font-bold text-slate-800 truncate">{profile.name}</p>
                                    <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                                        {profile.isOperator && <Shield className="h-2.5 w-2.5 text-blue-600 shrink-0" />}
                                        {profile.role}
                                    </p>
                                </>
                            )}
                        </div>
                    </div>

                    <button
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                    >
                        {loggingOut ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <LogOut className="h-4 w-4" />
                        )}
                        {loggingOut ? 'Memproses...' : 'Keluar'}
                    </button>
                </div>
            </aside>
        </>
    );
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    return (
        <div className="flex min-h-screen bg-slate-50">
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

            <div className="flex-1 flex flex-col min-w-0">
                <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 sticky top-0 z-30">
                    <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                            <GraduationCap className="h-4 w-4" />
                        </div>
                        <span className="font-bold text-slate-900 text-sm">CitraOS</span>
                    </div>
                    <button
                        onClick={() => setIsSidebarOpen(true)}
                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                        <Menu className="h-5 w-5" />
                    </button>
                </header>

                <main className="flex-1 overflow-y-auto">
                    {children}
                </main>
            </div>
        </div>
    );
}