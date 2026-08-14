'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UserRole } from '@/types/database.types';
import { siteConfig } from '@/config/site';
import {
    LayoutDashboard,
    BookOpen,
    ClipboardCheck,
    Building2,
    GraduationCap,
    FileSpreadsheet,
    Users,
    Settings,
    Bot,
} from 'lucide-react';

interface SidebarProps {
    role: UserRole;
}

interface NavItem {
    title: string;
    href: string;
    icon: React.ElementType;
    roles: UserRole[];
}

const navItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        roles: ['SUPER_ADMIN', 'KEPALA_SEKOLAH', 'GURU', 'WALI_KELAS', 'SISWA', 'ORANG_TUA'],
    },
    {
        title: 'CBT & Ujian',
        href: '/dashboard/cbt',
        icon: BookOpen,
        roles: ['SUPER_ADMIN', 'GURU', 'SISWA'],
    },
    {
        title: 'Presensi',
        href: '/dashboard/presensi',
        icon: ClipboardCheck,
        roles: ['SUPER_ADMIN', 'GURU', 'WALI_KELAS', 'SISWA'],
    },
    {
        title: 'Classroom',
        href: '/dashboard/classroom',
        icon: GraduationCap,
        roles: ['SUPER_ADMIN', 'GURU', 'SISWA'],
    },
    {
        title: 'PKL / Industri',
        href: '/dashboard/pkl',
        icon: Building2,
        roles: ['SUPER_ADMIN', 'GURU', 'SISWA'],
    },
    {
        title: 'E-Rapor',
        href: '/dashboard/rapor',
        icon: FileSpreadsheet,
        roles: ['SUPER_ADMIN', 'KEPALA_SEKOLAH', 'WALI_KELAS', 'SISWA', 'ORANG_TUA'],
    },
    {
        title: 'AI Assistant',
        href: '/dashboard/ai-assistant',
        icon: Bot,
        roles: ['SUPER_ADMIN', 'KEPALA_SEKOLAH', 'GURU', 'WALI_KELAS', 'SISWA'],
    },
    {
        title: 'Manajemen User',
        href: '/dashboard/users',
        icon: Users,
        roles: ['SUPER_ADMIN'],
    },
    {
        title: 'Pengaturan',
        href: '/dashboard/settings',
        icon: Settings,
        roles: ['SUPER_ADMIN', 'KEPALA_SEKOLAH'],
    },
];

export function Sidebar({ role }: SidebarProps) {
    const pathname = usePathname();

    // Filter menu berdasarkan role pengguna yang sedang login
    const filteredNavItems = navItems.filter((item) => item.roles.includes(role));

    return (
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r bg-card md:flex">
            {/* Brand Header */}
            <div className="flex h-16 items-center border-b px-6">
                <Link href="/dashboard" className="flex items-center gap-2 font-bold text-xl tracking-tight text-primary">
                    <span>{siteConfig.name}</span>
                </Link>
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 overflow-y-auto p-4 space-y-1">
                {filteredNavItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive
                                    ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                }`}
                        >
                            <Icon className="h-4 w-4" />
                            <span>{item.title}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* Footer Info */}
            <div className="border-t p-4 text-xs text-muted-foreground text-center">
                SMK Citra Edukasi Bangsa
            </div>
        </aside>
    );
}