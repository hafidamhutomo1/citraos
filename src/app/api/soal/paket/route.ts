import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// GET: Ambil semua data paket soal dari Supabase
export async function GET() {
    try {
        const supabase = await createClient();

        // Coba ambil dari question_banks terlebih dahulu
        let { data, error } = await supabase
            .from('question_banks')
            .select('*')
            .order('created_at', { ascending: false });

        // Fallback ke tabel paket_soal jika question_banks tidak ditemukan/error
        if (error) {
            const fallbackResponse = await supabase
                .from('paket_soal')
                .select('*')
                .order('created_at', { ascending: false });

            data = fallbackResponse.data;
            error = fallbackResponse.error;
        }

        if (error) {
            console.error('Error Supabase GET:', error.message);
            return NextResponse.json({ message: error.message }, { status: 500 });
        }

        const formattedData = (data || []).map((item: any) => ({
            id: item.id,
            nama: item.title || item.nama || 'Tanpa Judul',
            jenis: item.jenis || 'Umum',
            tingkat: item.grade_level || item.tingkat || '-',
            mataPelajaran: item.subject || item.mata_pelajaran || '-',
            jumlahSoal: item.jumlah_soal || 0,
        }));

        return NextResponse.json(formattedData);
    } catch (error: any) {
        return NextResponse.json({ message: error.message || 'Gagal mengambil data' }, { status: 500 });
    }
}

// POST: Simpan paket soal baru ke Supabase
export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const body = await request.json();

        // Coba insert ke question_banks
        let { data, error } = await supabase
            .from('question_banks')
            .insert([
                {
                    title: body.nama || body.title,
                    subject: body.mataPelajaran || body.subject,
                    grade_level: body.tingkat || body.grade_level,
                },
            ])
            .select();

        // Fallback ke tabel paket_soal jika insert ke question_banks gagal
        if (error) {
            const fallbackInsert = await supabase
                .from('paket_soal')
                .insert([
                    {
                        nama: body.nama,
                        jenis: body.jenis,
                        tingkat: body.tingkat,
                        mata_pelajaran: body.mataPelajaran,
                        jumlah_soal: Number(body.jumlahSoal) || 0,
                    },
                ])
                .select();

            data = fallbackInsert.data;
            error = fallbackInsert.error;
        }

        if (error) {
            console.error('Error Supabase POST:', error.message);
            return NextResponse.json({ message: error.message }, { status: 500 });
        }

        return NextResponse.json(
            { message: 'Paket soal berhasil disimpan', data: data ? data[0] : null },
            { status: 201 }
        );
    } catch (error: any) {
        return NextResponse.json({ message: error.message || 'Gagal menyimpan data' }, { status: 500 });
    }
}