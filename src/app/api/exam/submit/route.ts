import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

function evaluateQuestionAnswer(q: any, rawAns: any): boolean {
    const qType = String(q.type || 'PG').toUpperCase();

    let options: any[] = [];
    if (Array.isArray(q.options)) {
        options = q.options;
    } else if (typeof q.options === 'string') {
        try { options = JSON.parse(q.options); } catch { options = []; }
    }

    let studentAnsStr = '';
    if (typeof rawAns === 'object' && rawAns !== null && !Array.isArray(rawAns)) {
        studentAnsStr = String(rawAns.answer || rawAns.selected_option || rawAns.value || '').trim();
    } else if (Array.isArray(rawAns)) {
        studentAnsStr = JSON.stringify(rawAns);
    } else {
        studentAnsStr = String(rawAns ?? '').trim();
    }

    if (!studentAnsStr) return false;

    if (qType === 'PG') {
        let correctOptIdx = -1;
        let correctOptText = String(q.correct_answer || q.correct_option || '').trim();

        if (options.length > 0) {
            correctOptIdx = options.findIndex((o: any) => o.isCorrect === true);
            if (correctOptIdx !== -1 && options[correctOptIdx].text) {
                correctOptText = String(options[correctOptIdx].text).trim();
            }
        }

        let studentOptIdx = -1;
        const upperStudentAns = studentAnsStr.toUpperCase();

        if (/^[A-E]$/.test(upperStudentAns)) {
            studentOptIdx = upperStudentAns.charCodeAt(0) - 65;
        } else if (options.length > 0) {
            studentOptIdx = options.findIndex((o: any) => String(o.id) === studentAnsStr || String(o.id) === upperStudentAns);
        }

        if (studentOptIdx === -1 && options.length > 0) {
            studentOptIdx = options.findIndex((o: any) =>
                String(o.text || '').trim().toLowerCase() === studentAnsStr.toLowerCase()
            );
        }

        if (correctOptIdx !== -1 && studentOptIdx !== -1) {
            return correctOptIdx === studentOptIdx;
        } else if (correctOptText) {
            if (studentOptIdx !== -1 && options[studentOptIdx]) {
                const selectedText = String(options[studentOptIdx].text || '').trim();
                return selectedText.toLowerCase() === correctOptText.toLowerCase();
            }
            return studentAnsStr.toLowerCase() === correctOptText.toLowerCase();
        }
    } else if (qType === 'ISIAN_SINGKAT') {
        let keys: string[] = [];
        if (Array.isArray(q.correct_answer)) {
            keys = q.correct_answer.map((k: any) => String(k).trim().toLowerCase());
        } else if (typeof q.correct_answer === 'string') {
            try {
                const parsed = JSON.parse(q.correct_answer);
                if (Array.isArray(parsed)) keys = parsed.map((k: any) => String(k).trim().toLowerCase());
                else keys = q.correct_answer.split(',').map((s: string) => s.trim().toLowerCase());
            } catch {
                keys = q.correct_answer.split(',').map((s: string) => s.trim().toLowerCase());
            }
        }
        return keys.some((k) => k === studentAnsStr.toLowerCase());
    } else if (qType === 'PG_KOMPLEKS') {
        let correctTexts: string[] = [];
        if (options.length > 0) {
            correctTexts = options.filter((o: any) => o.isCorrect).map((o: any) => String(o.text).trim().toLowerCase());
        }
        let studentTexts: string[] = [];
        try {
            const parsed = typeof rawAns === 'string' ? JSON.parse(rawAns) : rawAns;
            if (Array.isArray(parsed)) {
                studentTexts = parsed.map((item: any) => String(typeof item === 'object' ? item.text || item.value : item).trim().toLowerCase());
            }
        } catch {
            studentTexts = [studentAnsStr.toLowerCase()];
        }

        if (correctTexts.length > 0) {
            return correctTexts.length === studentTexts.length &&
                correctTexts.every((t) => studentTexts.includes(t));
        }
    }

    return false;
}

export async function POST(request: Request) {
    try {
        const { sessionId, answers } = await request.json();

        if (!sessionId) {
            return NextResponse.json({ error: 'Session ID wajib diisi.' }, { status: 400 });
        }

        const { data: sessionData, error: sessionErr } = await supabase
            .from('exam_sessions')
            .select('*')
            .eq('id', sessionId)
            .single();

        if (sessionErr || !sessionData) {
            return NextResponse.json({ error: 'Sesi ujian tidak ditemukan.' }, { status: 404 });
        }

        const { data: examData } = await supabase
            .from('exams')
            .select('bank_soal_id')
            .eq('id', sessionData.exam_id)
            .maybeSingle();

        const bankId = examData?.bank_soal_id || sessionData.exam_id;

        let query = supabase.from('questions').select('id, bank_id, exam_id, type, points, options, correct_option, correct_answer');
        if (bankId && bankId !== sessionData.exam_id) {
            query = query.or(`exam_id.eq.${sessionData.exam_id},bank_soal_id.eq.${bankId},bank_id.eq.${bankId}`);
        } else {
            query = query.or(`exam_id.eq.${sessionData.exam_id},bank_id.eq.${sessionData.exam_id}`);
        }

        const { data: questions } = await query;

        let totalEarnedPoints = 0;
        let correctCount = 0;
        let autoGradedQuestionsCount = 0;
        const userAnswers = answers || sessionData.answers || {};

        if (questions && questions.length > 0) {
            questions.forEach((q) => {
                const qType = String(q.type || 'PG').toUpperCase();

                // ABAIKAN ESSAY saat perhitungan otomatis
                if (qType === 'ESSAY') return;

                autoGradedQuestionsCount++;
                const qPoints = Number(q.points) > 0 ? Number(q.points) : 2;

                const rawAns = userAnswers[q.id] ?? userAnswers[String(q.id)];
                const isCorrect = evaluateQuestionAnswer(q, rawAns);

                if (isCorrect) {
                    correctCount++;
                    totalEarnedPoints += qPoints; // Penjumlahan murni poin
                }
            });
        }

        // Nilai akhir murni total penjumlahan poin
        const finalScore = totalEarnedPoints;
        const now = new Date().toISOString();

        const { error: updateErr } = await supabase
            .from('exam_sessions')
            .update({
                status: 'submitted',
                score: finalScore,
                answers: userAnswers,
                submitted_at: now,
            })
            .eq('id', sessionId);

        if (updateErr) {
            return NextResponse.json({ error: updateErr.message }, { status: 500 });
        }

        return NextResponse.json({
            success: true,
            score: finalScore,
            totalQuestions: autoGradedQuestionsCount,
            correctAnswers: correctCount,
            submittedAt: now,
        });
    } catch (err: any) {
        return NextResponse.json({ error: err.message || 'Terjadi kesalahan server.' }, { status: 500 });
    }
}