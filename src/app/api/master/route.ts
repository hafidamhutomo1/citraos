import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
    try {
        const supabase = await createClient();

        // Ambil 11 Rombel Kelas
        const { data: classes, error: classErr } = await supabase
            .from('classes')
            .select('id, name, grade_level, major')
            .order('name', { ascending: true });

        // Ambil 27 Mata Pelajaran
        const { data: subjects, error: subjErr } = await supabase
            .from('subjects')
            .select('*')
            .order('name', { ascending: true });

        if (classErr || subjErr) {
            throw new Error(classErr?.message || subjErr?.message);
        }

        return NextResponse.json({
            classes: classes || [],
            subjects: subjects || []
        });

    } catch (error: any) {
        return NextResponse.json(
            { message: 'Gagal memuat master data.', error: error.message },
            { status: 500 }
        );
    }
}