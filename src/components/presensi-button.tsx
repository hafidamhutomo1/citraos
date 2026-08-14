'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { CalendarCheck, Loader2 } from 'lucide-react';

export function PresensiButton({ userId }: { userId: string }) {
    const [loading, setLoading] = useState(false);
    const router = useRouter();
    const supabase = createClient();

    const handleCheckIn = async () => {
        setLoading(true);
        const todayStr = new Date().toISOString().split('T')[0];

        const { error } = await supabase.from('attendances').insert({
            user_id: userId,
            date: todayStr,
            status: 'HADIR',
            notes: 'Hadir Tepat Waktu (Mandiri via Web)',
        });

        if (error) {
            alert('Gagal melakukan presensi: ' + error.message);
        } else {
            // Refresh halaman agar data terbaru langsung ditarik dari server
            router.refresh();
        }
        setLoading(false);
    };

    return (
        <Button onClick={handleCheckIn} disabled={loading} className="gap-2 bg-primary">
            {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
                <CalendarCheck className="h-4 w-4" />
            )}
            {loading ? 'Memproses...' : 'Isi Presensi Hari Ini'}
        </Button>
    );
}