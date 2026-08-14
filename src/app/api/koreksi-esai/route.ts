import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// 1. GET: Ambil daftar siswa & soal esai berdasarkan ujian
export async function GET(request: Request) {
    try {
        const supabase = await createClient();
        const { searchParams } = new URL(request.url);
        const examId = searchParams.get('examId');

        if (!examId) {
            return NextResponse.json({ message: 'Exam ID diperlukan.' }, { status: 400 });
        }

        // Ambil data ujian
        const { data: examData, error: examError } = await supabase
            .from('exams')
            .select('id, title, question_bank_id')
            .eq('id', examId)
            .single();

        if (examError || !examData) {
            return NextResponse.json({ message: 'Ujian tidak ditemukan.', error: examError?.message }, { status: 404 });
        }

        // Ambil soal tipe ESSAY / ESAI dari bank soal
        const { data: essayQuestions, error: qError } = await supabase
            .from('questions')
            .select('id, question_number, question_text, max_score, type')
            .eq('question_bank_id', examData.question_bank_id)
            .in('type', ['ESSAY', 'ESAI', 'essay', 'esai'])
            .order('question_number', { ascending: true });

        if (qError) {
            console.error('Error fetching questions:', qError);
        }

        // Ambil semua sesi ujian siswa TANPA filter status
        const { data: rawSessions, error: sError } = await supabase
            .from('exam_sessions')
            .select(`
                *,
                students (
                    name,
                    nis,
                    nisn,
                    class_name
                )
            `)
            .eq('exam_id', examId)
            .order('created_at', { ascending: false });

        if (sError) throw sError;

        // Normalisasi data sesi pengerjaan
        const sessions = (rawSessions || []).map((session: any) => {
            const studentInfo = session.students || {};
            return {
                id: session.id,
                exam_id: session.exam_id,
                student_id: session.student_id,
                student_nis: session.student_nis || session.nisn || studentInfo.nisn || studentInfo.nis || '-',
                student_name: session.student_name || session.name || studentInfo.name || 'Siswa',
                class_name: session.class_name || session.classGroup || studentInfo.class_name || '-',
                score_pg: Number(session.score_pg ?? session.score_mc ?? 0),
                score_essay: Number(session.score_essay ?? session.essay_score ?? 0),
                total_score: Number(session.total_score ?? session.final_score ?? 0),
                status: session.status || 'SELESAI',
                is_graded: Boolean(session.is_graded || Number(session.score_essay) > 0),
                answers: session.answers || [],
                submitted_at: session.submitted_at || session.created_at
            };
        });

        return NextResponse.json({
            exam: examData,
            essayQuestions: essayQuestions || [],
            sessions: sessions
        });

    } catch (error: any) {
        console.error('Error fetching koreksi esai:', error);
        return NextResponse.json(
            { message: 'Gagal memuat data koreksi esai.', error: error.message },
            { status: 500 }
        );
    }
}

// 2. POST: Simpan nilai esai & perbarui Nilai Akhir + Status
export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const body = await request.json();
        const { sessionId, essayScores, updatedAnswers } = body;

        if (!sessionId || !essayScores) {
            return NextResponse.json({ message: 'Data sessionId atau essayScores tidak lengkap.' }, { status: 400 });
        }

        // Ambil sesi ujian saat ini
        const { data: session, error: fetchError } = await supabase
            .from('exam_sessions')
            .select('*')
            .eq('id', sessionId)
            .single();

        if (fetchError || !session) {
            return NextResponse.json(
                { message: 'Sesi ujian tidak ditemukan di database.', error: fetchError?.message },
                { status: 404 }
            );
        }

        // Hitung total skor esai baru
        const totalEssayScore = Object.values(essayScores as Record<string, number>).reduce(
            (acc, curr) => acc + (Number(curr) || 0),
            0
        );

        const scorePg = Number(session.score_pg ?? session.score_mc ?? 0);
        const totalScore = scorePg + totalEssayScore;
        const status = totalScore >= 75 ? 'LULUS' : 'REMIDI';

        // Siapkan objek update dasar
        const updatePayload: Record<string, any> = {
            score_essay: totalEssayScore,
            total_score: totalScore,
            status: status,
            answers: updatedAnswers || session.answers
        };

        // Hanya sertakan 'is_graded' jika kolom tersebut ada di skema database
        if ('is_graded' in session) {
            updatePayload.is_graded = true;
        }

        // Update exam_sessions di Supabase
        const { error: updateError } = await supabase
            .from('exam_sessions')
            .update(updatePayload)
            .eq('id', sessionId);

        if (updateError) {
            console.error('Supabase update error:', updateError);
            return NextResponse.json(
                { message: 'Gagal update database Supabase.', error: updateError.message, details: updateError.details },
                { status: 500 }
            );
        }

        return NextResponse.json({
            message: 'Nilai esai berhasil disimpan.',
            scoreEssay: totalEssayScore,
            totalScore: totalScore,
            status: status
        });

    } catch (error: any) {
        console.error('Error saving essay scores:', error);
        return NextResponse.json(
            { message: 'Gagal menyimpan nilai esai.', error: error.message || String(error) },
            { status: 500 }
        );
    }
}