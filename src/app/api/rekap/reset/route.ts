import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const body = await request.json();
        const { studentResultId } = body;

        if (!studentResultId) {
            return NextResponse.json(
                { message: 'ID sesi ujian siswa tidak ditemukan.' },
                { status: 400 }
            );
        }

        // Hapus baris dari tabel exam_sessions agar siswa bisa ujian ulang
        const { error } = await supabase
            .from('exam_sessions')
            .delete()
            .eq('id', studentResultId);

        if (error) throw error;

        return NextResponse.json({
            message: 'Sesi pengerjaan ujian berhasil direset.'
        });

    } catch (error: any) {
        console.error('Error resetting exam:', error);
        return NextResponse.json(
            { message: 'Gagal mereset sesi ujian.', error: error.message },
            { status: 500 }
        );
    }
}