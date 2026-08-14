import { Profile } from '@/types/database.types';
import { Button } from '@/components/ui/button';
import { User, LogOut, Bell } from 'lucide-react';

interface HeaderProps {
    profile: Profile | null;
    email: string;
}

export function Header({ profile, email }: HeaderProps) {
    return (
        <header className="sticky top-0 z-20 flex h-16 w-full items-center justify-between border-b bg-card/80 px-6 backdrop-blur">
            <div className="flex items-center gap-4">
                <h1 className="text-sm font-medium text-muted-foreground">
                    Portal Sistem Informasi Sekolah
                </h1>
            </div>

            <div className="flex items-center gap-4">
                {/* Tombol Notifikasi */}
                <Button variant="ghost" size="icon" className="relative text-muted-foreground">
                    <Bell className="h-5 w-5" />
                    <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-destructive" />
                </Button>

                {/* User Badge Info */}
                <div className="flex items-center gap-3 border-l pl-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary font-bold">
                        <User className="h-5 w-5" />
                    </div>
                    <div className="hidden text-left md:block">
                        <p className="text-sm font-semibold leading-none">{profile?.full_name}</p>
                        <p className="text-xs text-muted-foreground mt-1">{profile?.role}</p>
                    </div>
                </div>

                {/* Tombol Logout */}
                <form action="/auth/signout" method="post">
                    <Button variant="ghost" size="icon" title="Keluar Akun" type="submit" className="text-muted-foreground hover:text-destructive">
                        <LogOut className="h-5 w-5" />
                    </Button>
                </form>
            </div>
        </header>
    );
}