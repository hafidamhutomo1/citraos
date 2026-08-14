import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

/**
 * Helper verifikasi pengguna yang sedang login & ambil role dari tabel profiles
 */
async function getAuthUser(request: Request) {
    try {
        let token: string | null = null;
        const authHeader = request.headers.get('authorization') || request.headers.get('Authorization');

        if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
            token = authHeader.substring(7).trim();
        }

        if (!token) {
            const cookieHeader = request.headers.get('cookie') || '';
            const match = cookieHeader.match(/sb-[^=]+-auth-token=([^;]+)/) || cookieHeader.match(/supabase-auth-token=([^;]+)/);
            if (match) {
                try {
                    const parsed = JSON.parse(decodeURIComponent(match[1]));
                    token = Array.isArray(parsed) ? parsed[0] : (parsed.access_token || parsed);
                } catch {
                    token = decodeURIComponent(match[1]);
                }
            }
        }

        if (!token) return { user: null, role: 'GUEST' };

        const { data: { user }, error } = await supabase.auth.getUser(token);
        if (error || !user) return { user: null, role: 'GUEST' };

        const { data: profile } = await supabase
            .from('profiles')
            .select('role, full_name')
            .eq('id', user.id)
            .maybeSingle();

        // Normalisasi role ke HURUF KAPITAL ('GURU', 'OPERATOR', 'SISWA')
        const role = String(profile?.role || 'GURU').toUpperCase();
        return { user, role, fullName: profile?.full_name || '' };
    } catch {
        return { user: null, role: 'GUEST' };
    }
}

function evaluateAnswer(q: any, rawAns: any): boolean {
    if (rawAns === undefined || rawAns === null || rawAns === '') return false;

    const qType = String(q.type || 'PG').toUpperCase();

    let studentAnsStr = '';
    if (typeof rawAns === 'object' && !Array.isArray(rawAns)) {
        studentAnsStr = String(rawAns.answer || rawAns.selected_option || rawAns.value || rawAns.text || '').trim();
    } else if (Array.isArray(rawAns)) {
        studentAnsStr = JSON.stringify(rawAns);
    } else {
        studentAnsStr = String(rawAns).trim();
    }

    if (!studentAnsStr) return false;

    const correctAnsRaw = String(q.correct_answer ?? q.correct_option ?? q.key ?? '').trim();
    if (!correctAnsRaw) return false;

    if (qType === 'PG' || qType === 'MULTIPLE_CHOICE') {
        if (studentAnsStr.toLowerCase() === correctAnsRaw.toLowerCase()) {
            return true;
        }

        const upperAns = studentAnsStr.toUpperCase();
        const upperCorrect = correctAnsRaw.toUpperCase();

        if (/^[A-E]$/.test(upperAns) && /^[A-E]$/.test(upperCorrect)) {
            return upperAns === upperCorrect;
        }

        let options: any[] = [];
        if (Array.isArray(q.options)) {
            options = q.options;
        } else if (typeof q.options === 'string') {
            try { options = JSON.parse(q.options); } catch { options = []; }
        }

        if (options.length > 0) {
            let correctIdx = options.findIndex((o: any) =>
                o.isCorrect === true ||
                String(o.id) === correctAnsRaw ||
                String(o.key || '').toUpperCase() === upperCorrect ||
                String(o.text || '').trim().toLowerCase() === correctAnsRaw.toLowerCase()
            );

            let studentIdx = -1;
            if (/^[A-E]$/.test(upperAns)) {
                studentIdx = upperAns.charCodeAt(0) - 65;
            } else {
                studentIdx = options.findIndex((o: any) =>
                    String(o.id) === studentAnsStr ||
                    String(o.text || '').trim().toLowerCase() === studentAnsStr.toLowerCase()
                );
            }

            if (correctIdx !== -1 && studentIdx !== -1) {
                return correctIdx === studentIdx;
            }
        }
    } else if (qType === 'ISIAN_SINGKAT' || qType === 'SHORT_ANSWER') {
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
    }

    return false;
}

// GET: Ambil Rekap Ujian yang Aman dan Sesuai Kolom Database Supabase
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const examIdParam = searchParams.get('examId');

        // Autentikasi User
        const { role } = await getAuthUser(request);

        // Keamanan: Tolak jika role bukan GURU atau OPERATOR
        if (role === 'GURU ' || role === 'OPRATOR') {
            return NextResponse.json({ error: 'Akses ditolak. Hanya Guru & Operator yang dapat melihat rekap.' }, { status: 403 });
        }

        // Kueri HANYA kolom yang TERBUKTI ADA di tabel `exams`
        const { data: exams, error: examErr } = await supabase
            .from('exams')
            .select('id, title, pass_grade, subject, bank_soal_id, question_bank_id');

        if (examErr) {
            return NextResponse.json({ error: examErr.message }, { status: 500 });
        }

        const accessibleExams = exams || [];

        // Hitung total peserta per ujian
        const { data: sessionsCount } = await supabase
            .from('exam_sessions')
            .select('exam_id');

        const countMap: Record<string, number> = {};
        (sessionsCount || []).forEach((s) => {
            if (s.exam_id) {
                countMap[s.exam_id] = (countMap[s.exam_id] || 0) + 1;
            }
        });

        const examPackages = accessibleExams.map((e: any) => ({
            id: e.id,
            name: e.title || 'Ujian Tanpa Nama',
            totalStudents: countMap[e.id] || 0,
            kkm: Number(e.pass_grade || 75)
        }));

        let targetExamId = examIdParam && examIdParam !== 'all' ? examIdParam : (examPackages[0]?.id ?? null);

        if (!targetExamId) {
            return NextResponse.json({
                examPackages,
                studentResults: [],
                questionAnalyses: []
            });
        }

        const { data: examData } = await supabase
            .from('exams')
            .select('*')
            .eq('id', targetExamId)
            .maybeSingle();

        const bankId = examData?.bank_soal_id || examData?.question_bank_id || targetExamId;

        const { data: rawQuestions } = await supabase.from('questions').select('*');
        const allQuestions = rawQuestions || [];

        let filteredQuestions = allQuestions.filter((q: any) => {
            const qExamId = String(q.exam_id || q.examId || '');
            const qBankId = String(q.bank_soal_id || q.bank_id || q.bankId || q.question_bank_id || '');
            const targetStr = String(targetExamId);
            const bankStr = String(bankId);

            return qExamId === targetStr || qBankId === targetStr || qExamId === bankStr || qBankId === bankStr;
        });

        const sortedQuestions = (filteredQuestions.length > 0 ? filteredQuestions : allQuestions)
            .sort((a: any, b: any) => (a.number || a.question_number || 0) - (b.number || b.question_number || 0));

        const { data: sessions, error: sessErr } = await supabase
            .from('exam_sessions')
            .select('*')
            .eq('exam_id', targetExamId);

        if (sessErr) {
            return NextResponse.json({ error: sessErr.message }, { status: 500 });
        }

        // Ambil data profil siswa & guru
        let usersMap: Record<string, any> = {};

        const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, full_name, nisn_nip, class_name');

        if (profilesData) {
            profilesData.forEach((p: any) => {
                const userObj = {
                    name: p.full_name || p.name,
                    nisn: p.nisn_nip,
                    class_group: p.class_name || '-'
                };
                if (p.id) usersMap[p.id] = userObj;
                if (p.nisn_nip) usersMap[p.nisn_nip] = userObj;
            });
        }

        const kkm = Number(examData?.pass_grade || 75);

        const studentResults = (sessions || []).map((session) => {
            const userId = session.user_id || session.student_id;
            const nis = session.student_nis || session.nisn;
            const userObj = usersMap[userId] || usersMap[nis] || {};

            const classGroupResolved =
                session.student_class ||
                session.class_name ||
                session.class_group ||
                userObj.class_group ||
                '-';

            let userAnswers = session.answers || {};
            if (typeof userAnswers === 'string') {
                try { userAnswers = JSON.parse(userAnswers); } catch { userAnswers = {}; }
            }

            let calculatedPg = 0;
            let calculatedEssay = 0;

            const answersDetail = sortedQuestions.map((q: any, idx: number) => {
                const qType = String(q.type || 'PG').toUpperCase();

                let rawAns: any = undefined;
                let essayScoreFromAns: number | undefined = undefined;

                if (Array.isArray(userAnswers)) {
                    const matched = userAnswers.find((a: any) => String(a.question_id || a.questionId || a.id) === String(q.id));
                    if (matched) {
                        rawAns = matched.answer ?? matched.studentAnswer ?? matched.value ?? matched.text ?? matched;
                        essayScoreFromAns = matched.scoreGiven ?? matched.score;
                    }
                } else if (typeof userAnswers === 'object' && userAnswers !== null) {
                    rawAns = userAnswers[q.id] ?? userAnswers[String(q.id)];
                    if (userAnswers[`essay_score_${q.id}`] !== undefined) {
                        essayScoreFromAns = Number(userAnswers[`essay_score_${q.id}`]);
                    } else if (typeof rawAns === 'object' && rawAns !== null) {
                        essayScoreFromAns = rawAns.scoreGiven ?? rawAns.score;
                    }
                }

                const qPoints = Number(q.points || q.max_score || q.maxScore) > 0
                    ? Number(q.points || q.max_score || q.maxScore)
                    : (qType === 'ESSAY' || qType === 'ESAI' ? 100 : 2);

                let isCorrect = false;
                let scoreGiven = 0;

                if (qType === 'ESSAY' || qType === 'ESAI') {
                    if (essayScoreFromAns !== undefined && !isNaN(Number(essayScoreFromAns))) {
                        scoreGiven = Number(essayScoreFromAns);
                    } else {
                        scoreGiven = Number(session.score_essay ?? session.essay_score ?? 0);
                    }
                    calculatedEssay += scoreGiven;
                } else {
                    isCorrect = evaluateAnswer(q, rawAns);
                    if (isCorrect) {
                        scoreGiven = qPoints;
                        calculatedPg += qPoints;
                    }
                }

                let studentAnsText = '-';
                if (rawAns !== undefined && rawAns !== null) {
                    studentAnsText = typeof rawAns === 'object'
                        ? (rawAns.text || rawAns.answer || JSON.stringify(rawAns))
                        : String(rawAns);
                }

                return {
                    questionId: q.id,
                    questionNumber: idx + 1,
                    type: qType,
                    studentAnswer: studentAnsText,
                    correctAnswer: q.correct_answer || q.correct_option || '-',
                    isCorrect: (qType === 'ESSAY' || qType === 'ESAI') ? false : isCorrect,
                    scoreGiven,
                    maxScore: qPoints
                };
            });

            const finalPgScore = session.score_pg !== null && session.score_pg !== undefined
                ? Number(session.score_pg)
                : calculatedPg;

            const finalEssayScore = calculatedEssay > 0
                ? calculatedEssay
                : Number(session.score_essay ?? session.essay_score ?? 0);

            const totalScore = finalPgScore + finalEssayScore;
            const computedStatus = totalScore >= kkm ? 'LULUS' : 'REMIDI';

            return {
                id: session.id,
                nisn: userObj.nisn || session.student_nis || session.nisn || '-',
                name: userObj.name || session.student_name || session.name || 'Siswa',
                classGroup: classGroupResolved,
                scorePg: finalPgScore,
                scoreEssay: finalEssayScore,
                totalScore: totalScore,
                status: computedStatus,
                submittedAt: session.submitted_at || session.created_at || '',
                durationSpent: session.duration_spent || session.duration || '-',
                answers: answersDetail
            };
        });

        // Analisis Butir Soal
        const questionAnalyses = sortedQuestions.map((q: any, idx: number) => {
            const qType = String(q.type || 'PG').toUpperCase();
            let correctCount = 0;
            let wrongCount = 0;

            (sessions || []).forEach((sess) => {
                let userAns = sess.answers || {};
                if (typeof userAns === 'string') {
                    try { userAns = JSON.parse(userAns); } catch { userAns = {}; }
                }
                let rawAns: any = undefined;

                if (Array.isArray(userAns)) {
                    const matched = userAns.find((a: any) => String(a.question_id || a.questionId || a.id) === String(q.id));
                    if (matched) rawAns = matched.answer ?? matched.studentAnswer ?? matched.value ?? matched.text ?? matched;
                } else if (typeof userAns === 'object' && userAns !== null) {
                    rawAns = userAns[q.id] ?? userAns[String(q.id)];
                }

                if (qType !== 'ESSAY' && qType !== 'ESAI') {
                    if (evaluateAnswer(q, rawAns)) correctCount++;
                    else wrongCount++;
                }
            });

            const total = correctCount + wrongCount;
            const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;

            return {
                id: q.id,
                number: idx + 1,
                type: qType,
                correctAnswer: q.correct_answer || q.correct_option || '-',
                correctCount,
                wrongCount,
                correctPercentage: pct,
                difficultyLevel: pct >= 70 ? 'MUDAH' : pct >= 30 ? 'SEDANG' : 'SUKAR',
                optionDistribution: { A: 0, B: correctCount, C: 0, D: 0, E: wrongCount }
            };
        });

        return NextResponse.json({
            examPackages,
            studentResults,
            questionAnalyses
        });

    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}

// POST: Menyimpan Nilai Esai
export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { sessionId, essayScores, scoreEssay, updatedAnswers } = body;

        if (!sessionId) {
            return NextResponse.json({ error: 'sessionId wajib diisi.' }, { status: 400 });
        }

        const { role } = await getAuthUser(request);

        if (role === 'SISWA' || role === 'GUEST') {
            return NextResponse.json({ error: 'Akses ditolak. Anda tidak memiliki wewenang mengedit nilai.' }, { status: 403 });
        }

        const { data: session, error: fetchErr } = await supabase
            .from('exam_sessions')
            .select('*')
            .eq('id', sessionId)
            .single();

        if (fetchErr || !session) {
            return NextResponse.json({ error: fetchErr?.message || 'Sesi ujian tidak ditemukan.' }, { status: 404 });
        }

        let calculatedEssayScore = 0;
        if (essayScores && typeof essayScores === 'object') {
            calculatedEssayScore = Object.values(essayScores).reduce((a: number, b: any) => a + (Number(b) || 0), 0);
        } else if (typeof scoreEssay === 'number') {
            calculatedEssayScore = scoreEssay;
        }

        const currentPgScore = Number(session.score_pg ?? 0);
        const computedTotalScore = currentPgScore + calculatedEssayScore;

        let existingAnswers = session.answers;
        if (typeof existingAnswers === 'string') {
            try { existingAnswers = JSON.parse(existingAnswers); } catch { existingAnswers = {}; }
        }

        let finalAnswersPayload: any;

        if (Array.isArray(updatedAnswers)) {
            finalAnswersPayload = updatedAnswers;
        } else if (Array.isArray(existingAnswers)) {
            finalAnswersPayload = existingAnswers.map((ansItem: any) => {
                const qId = ansItem.question_id || ansItem.questionId || ansItem.id;
                if (qId && essayScores && essayScores[qId] !== undefined) {
                    return {
                        ...ansItem,
                        score: Number(essayScores[qId]),
                        scoreGiven: Number(essayScores[qId])
                    };
                }
                return ansItem;
            });
        } else {
            finalAnswersPayload = typeof existingAnswers === 'object' && existingAnswers !== null ? { ...existingAnswers } : {};
            if (essayScores && typeof essayScores === 'object') {
                Object.entries(essayScores).forEach(([qId, score]) => {
                    finalAnswersPayload[`essay_score_${qId}`] = Number(score) || 0;
                });
            }
        }

        const { error: updateErr } = await supabase
            .from('exam_sessions')
            .update({
                answers: finalAnswersPayload,
                score_essay: calculatedEssayScore,
                total_score: computedTotalScore,
                status: computedTotalScore >= 75 ? 'LULUS' : 'REMIDI'
            })
            .eq('id', sessionId);

        if (updateErr) {
            return NextResponse.json({ error: updateErr.message }, { status: 500 });
        }

        return NextResponse.json({
            success: true,
            message: 'Nilai esai dan nilai akhir berhasil diperbarui.',
            scoreEssay: calculatedEssayScore,
            totalScore: computedTotalScore
        });

    } catch (err: any) {
        return NextResponse.json({ error: err.message }, { status: 500 });
    }
}