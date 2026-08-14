'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

import katex from 'katex';
import 'katex/dist/katex.min.css';

import { Button } from '@/components/ui/button';
import {
    Clock,
    ChevronLeft,
    ChevronRight,
    AlertCircle,
    CheckCircle2,
    XCircle,
    ShieldAlert,
    Loader2,
    Bookmark,
    Send,
    FileText,
    Grid,
    User,
    Sparkles,
    Check,
    Maximize,
    Lock,
    Volume2,
    ImageIcon,
    PenTool,
    BookOpen,
} from 'lucide-react';

// Fungsi Seeded Pseudo-Random Generator
function seededRandom(seedStr: string) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
        h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);
    }
    return function () {
        h += h << 13;
        h ^= h >>> 7;
        h += h << 3;
        h ^= h >>> 17;
        return ((h += h << 5) >>> 0) / 4294967296;
    };
}

// Algoritma Fisher-Yates Shuffle
function shuffleArray<T>(array: T[], seed: string): T[] {
    const arr = [...array];
    const rng = seededRandom(seed);
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// Helper untuk normalisasi kunci jawaban (A, B, C, D, E) dari berbagai format database
function normalizeOptionKey(
    rawVal: any,
    optA: string = '',
    optB: string = '',
    optC: string = '',
    optD: string = '',
    optE: string = ''
): string {
    if (rawVal === undefined || rawVal === null) return '';

    let strVal = typeof rawVal === 'object' ? String(rawVal.answer || rawVal.selected_option || '') : String(rawVal);
    strVal = strVal.trim();

    try {
        if (strVal.startsWith('"') && strVal.endsWith('"')) {
            strVal = JSON.parse(strVal);
        }
    } catch { }

    strVal = strVal.trim();
    if (!strVal) return '';

    const upper = strVal.toUpperCase();

    if (['A', 'B', 'C', 'D', 'E'].includes(upper)) return upper;

    const optionMatch = upper.match(/(?:OPTION|OPT|JAWABAN)[_\s-]*([A-E])/);
    if (optionMatch && optionMatch[1]) return optionMatch[1];

    if (['0', '1', '2', '3', '4'].includes(upper)) {
        return ['A', 'B', 'C', 'D', 'E'][Number(upper)];
    }

    const prefixMatch = upper.match(/^([A-E])[\.\)\-\s]/);
    if (prefixMatch && prefixMatch[1]) return prefixMatch[1];

    const stripHtml = (s: string) => s.replace(/<[^>]*>/g, '').trim().toLowerCase();
    const target = stripHtml(strVal);
    if (target) {
        if (optA && stripHtml(optA) === target) return 'A';
        if (optB && stripHtml(optB) === target) return 'B';
        if (optC && stripHtml(optC) === target) return 'C';
        if (optD && stripHtml(optD) === target) return 'D';
        if (optE && stripHtml(optE) === target) return 'E';
    }

    return upper;
}

interface QuestionOption {
    originalKey: string;
    text: string;
}

interface Question {
    id: string;
    question_text: string;
    question_type?: 'multiple_choice' | 'essay' | string;
    points?: number;
    option_a?: string;
    option_b?: string;
    option_c?: string;
    option_d?: string;
    option_e?: string;
    image_url?: string;
    audio_url?: string;
    passage_title?: string;
    passage_text?: string;
    correct_option?: string;
    shuffled_options?: QuestionOption[];
}

interface ExamSession {
    id: string;
    exam_id: string;
    student_name: string;
    student_nis: string;
    student_class: string;
    status: 'ongoing' | 'submitted';
    violations: number;
    started_at: string;
    submitted_at?: string;
    score: number | null;
    correct_count?: number;
    wrong_count?: number;
    unanswered_count?: number;
    answers?: Record<string, string>;
    exams: {
        title: string;
        subject: string;
        duration_minutes: number;
        bank_soal_id?: string;
        randomize_questions?: boolean;
        randomize_options?: boolean;
    };
}

interface ExamSummary {
    correct: number;
    wrong: number;
    unanswered: number;
    totalScore: number;
}

function renderLatexInHtml(htmlText?: string): string {
    if (!htmlText) return '';
    try {
        let rendered = htmlText.replace(/\$\$(.*?)\$\$/g, (_, equation) => {
            try {
                return katex.renderToString(equation, { displayMode: true, throwOnError: false });
            } catch {
                return `$$${equation}$$`;
            }
        });

        rendered = rendered.replace(/\$(.*?)\$/g, (_, equation) => {
            try {
                return katex.renderToString(equation, { displayMode: false, throwOnError: false });
            } catch {
                return `$${equation}$`;
            }
        });

        return rendered;
    } catch {
        return htmlText;
    }
}

export default function ExamExecutionPage() {
    const params = useParams();
    const router = useRouter();
    const sessionId = params.sessionId as string;
    const supabase = createClient();

    const [session, setSession] = useState<ExamSession | null>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [flagged, setFlagged] = useState<Record<string, boolean>>({});
    const [currentIndex, setCurrentIndex] = useState(0);

    const [timeLeft, setTimeLeft] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [, setSummary] = useState<ExamSummary | null>(null);

    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [showViolationModal, setShowViolationModal] = useState(false);
    const [showNavGrid, setShowNavGrid] = useState(false);
    const [violationCount, setViolationCount] = useState(0);
    const [forcedByViolation, setForcedByViolation] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const violationCountRef = useRef(0);
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const saveTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});

    const enterFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch((err) => {
                console.warn(`Gagal masuk ke mode layar penuh: ${err.message}`);
            });
        }
    };

    const initExam = useCallback(async () => {
        try {
            // 1. Ambil data Sesi Ujian
            const { data: sessionData, error: sessionErr } = await supabase
                .from('exam_sessions')
                .select('*')
                .eq('id', sessionId)
                .maybeSingle();

            let currentSession: ExamSession | null = null;

            if (sessionData && !sessionErr) {
                const { data: examData } = await supabase
                    .from('exams')
                    .select('*')
                    .eq('id', sessionData.exam_id)
                    .maybeSingle();

                const examDuration = Number(
                    examData?.duration ||
                    examData?.duration_minutes ||
                    examData?.durationMinutes ||
                    60
                );

                currentSession = {
                    ...sessionData,
                    exams: {
                        title: examData?.title || 'Ujian CBT',
                        subject: examData?.subject || 'Mata Pelajaran',
                        duration_minutes: examDuration,
                        bank_soal_id: examData?.bank_soal_id || examData?.bankSoalId || null,
                        randomize_questions: Boolean(
                            examData?.randomize_questions ??
                            examData?.shuffle_questions ??
                            examData?.random_questions ??
                            examData?.randomize_soal ??
                            false
                        ),
                        randomize_options: Boolean(
                            examData?.randomize_options ??
                            examData?.shuffle_options ??
                            examData?.random_options ??
                            examData?.randomize_opsi ??
                            false
                        )
                    }
                };
            } else {
                const localInfo = localStorage.getItem('cbt_student_session');
                let parsedLocal = null;
                if (localInfo) {
                    try { parsedLocal = JSON.parse(localInfo); } catch { }
                }

                const localDuration = Number(parsedLocal?.duration || parsedLocal?.duration_minutes || 60);

                currentSession = {
                    id: sessionId,
                    exam_id: parsedLocal?.examId || '',
                    student_name: parsedLocal?.studentName || 'Siswa Peserta',
                    student_nis: parsedLocal?.studentNis || '12345',
                    student_class: parsedLocal?.studentClass || 'Kelas',
                    status: 'ongoing',
                    violations: 0,
                    started_at: parsedLocal?.startTime || new Date().toISOString(),
                    score: null,
                    exams: {
                        title: parsedLocal?.examTitle || 'Ujian CBT',
                        subject: 'Mata Pelajaran',
                        duration_minutes: localDuration,
                        bank_soal_id: parsedLocal?.bankSoalId || null,
                        randomize_questions: Boolean(parsedLocal?.randomizeQuestions ?? parsedLocal?.randomize_questions ?? false),
                        randomize_options: Boolean(parsedLocal?.randomizeOptions ?? parsedLocal?.randomize_options ?? false)
                    },
                };
            }

            if (!currentSession) return;

            const initialViolations = currentSession.violations || 0;
            violationCountRef.current = initialViolations;
            setViolationCount(initialViolations);

            if (currentSession.status === 'submitted' || initialViolations >= 3) {
                if (initialViolations >= 3) {
                    setForcedByViolation(true);
                }
                setIsSubmitted(true);
                setSession(currentSession);
                if (currentSession.score !== null) {
                    setSummary({
                        correct: currentSession.correct_count || 0,
                        wrong: currentSession.wrong_count || 0,
                        unanswered: currentSession.unanswered_count || 0,
                        totalScore: currentSession.score
                    });
                }
                setLoading(false);
                return;
            } else {
                setIsSubmitted(false);
                setForcedByViolation(false);
            }

            setSession(currentSession);

            // 2. Ambil Soal
            let loadedQuestions: Question[] = [];
            const examId = currentSession.exam_id;
            const bankSoalId = currentSession.exams?.bank_soal_id;

            let supabaseQuestions: any[] = [];

            try {
                if (bankSoalId && examId) {
                    const { data } = await supabase
                        .from('questions')
                        .select('*, passages(*)')
                        .or(`bank_soal_id.eq.${bankSoalId},exam_id.eq.${examId}`)
                        .order('id', { ascending: true });
                    supabaseQuestions = data || [];
                } else if (bankSoalId) {
                    const { data } = await supabase
                        .from('questions')
                        .select('*, passages(*)')
                        .eq('bank_soal_id', bankSoalId)
                        .order('id', { ascending: true });
                    supabaseQuestions = data || [];
                } else if (examId) {
                    const { data } = await supabase
                        .from('questions')
                        .select('*, passages(*)')
                        .eq('exam_id', examId)
                        .order('id', { ascending: true });
                    supabaseQuestions = data || [];
                }
            } catch {
                const { data } = await supabase
                    .from('questions')
                    .select('*')
                    .order('created_at', { ascending: true });
                supabaseQuestions = data || [];
            }

            if (!supabaseQuestions || supabaseQuestions.length === 0) {
                const { data: allQuestions } = await supabase
                    .from('questions')
                    .select('*')
                    .order('created_at', { ascending: true });
                if (allQuestions && allQuestions.length > 0) {
                    supabaseQuestions = allQuestions;
                }
            }

            const shouldRandomizeQuestions = currentSession.exams?.randomize_questions ?? false;
            const shouldRandomizeOptions = currentSession.exams?.randomize_options ?? false;

            if (supabaseQuestions && supabaseQuestions.length > 0) {
                loadedQuestions = supabaseQuestions.map((q: any) => {
                    const optA = q.option_a || q.options?.[0]?.text || '';
                    const optB = q.option_b || q.options?.[1]?.text || '';
                    const optC = q.option_c || q.options?.[2]?.text || '';
                    const optD = q.option_d || q.options?.[3]?.text || '';
                    const optE = q.option_e || q.options?.[4]?.text || '';

                    const isOptionEmpty = !optA.trim() && !optB.trim() && !optC.trim() && !optD.trim();
                    const detectedType = q.question_type || q.type || (isOptionEmpty ? 'essay' : 'multiple_choice');

                    const passageTitle = q.passage_title || q.passages?.title || q.passage?.title || q.wacana_title || '';
                    const passageText =
                        q.passage_text ||
                        q.passage ||
                        q.stimulus ||
                        q.wacana ||
                        q.reading_text ||
                        q.passages?.content ||
                        q.passages?.text ||
                        q.passage?.content ||
                        '';

                    let rawOptions: QuestionOption[] = [
                        { originalKey: 'A', text: optA },
                        { originalKey: 'B', text: optB },
                        { originalKey: 'C', text: optC },
                        { originalKey: 'D', text: optD },
                        { originalKey: 'E', text: optE },
                    ].filter((opt) => opt.text.trim() !== '');

                    if (shouldRandomizeOptions && rawOptions.length > 0) {
                        rawOptions = shuffleArray(rawOptions, `${sessionId}_opt_${q.id}`);
                    }

                    const rawCorrectVal = q.correct_option || q.correctOption || q.correct_answer || q.jawaban || q.answer || '';
                    const finalCorrectKey = normalizeOptionKey(rawCorrectVal, optA, optB, optC, optD, optE);

                    const questionPoint = q.points !== undefined && q.points !== null && q.points !== '' ? Number(q.points) : 10;

                    return {
                        id: String(q.id),
                        question_text: q.question_text || q.questionText || q.text || 'Pertanyaan tidak tersedia',
                        question_type: detectedType,
                        points: questionPoint,
                        option_a: optA,
                        option_b: optB,
                        option_c: optC,
                        option_d: optD,
                        option_e: optE,
                        image_url: q.image_url || q.imageUrl || q.image || '',
                        audio_url: q.audio_url || q.audioUrl || q.audio || '',
                        passage_title: passageTitle,
                        passage_text: passageText,
                        correct_option: finalCorrectKey,
                        shuffled_options: rawOptions
                    };
                });

                const mcQuestions = loadedQuestions.filter(
                    (q) => q.question_type !== 'essay' && q.question_type !== 'essai'
                );
                const essayQuestions = loadedQuestions.filter(
                    (q) => q.question_type === 'essay' || q.question_type === 'essai'
                );

                let finalMc = mcQuestions;
                let finalEssay = essayQuestions;

                if (shouldRandomizeQuestions) {
                    if (mcQuestions.length > 0) {
                        finalMc = shuffleArray(mcQuestions, `${sessionId}_mc_questions`);
                    }
                    if (essayQuestions.length > 0) {
                        finalEssay = shuffleArray(essayQuestions, `${sessionId}_essay_questions`);
                    }
                }

                loadedQuestions = [...finalMc, ...finalEssay];
            }

            setQuestions(loadedQuestions);

            // 3. Restorasi Jawaban
            let mergedAnswers: Record<string, string> = {};

            if (currentSession.answers && typeof currentSession.answers === 'object') {
                Object.entries(currentSession.answers).forEach(([key, val]) => {
                    let stringVal = val;
                    if (typeof val === 'object' && val !== null) {
                        stringVal = (val as any).answer || (val as any).selected_option || (val as any).value || '';
                    }
                    if (stringVal) {
                        mergedAnswers[String(key)] = String(stringVal).trim().toUpperCase();
                    }
                });
            }

            try {
                const { data: savedAnswers } = await supabase
                    .from('student_answers')
                    .select('question_id, selected_option, essay_answer, answer_text')
                    .eq('session_id', sessionId);

                if (savedAnswers && savedAnswers.length > 0) {
                    savedAnswers.forEach((ans) => {
                        if (ans.question_id) {
                            const rawVal = ans.essay_answer || ans.answer_text || ans.selected_option || '';
                            let cleanVal = rawVal;
                            if (typeof rawVal === 'object' && rawVal !== null) {
                                cleanVal = (rawVal as any).answer || (rawVal as any).selected_option || (rawVal as any).value || '';
                            }
                            if (cleanVal) mergedAnswers[String(ans.question_id)] = String(cleanVal).trim().toUpperCase();
                        }
                    });
                }
            } catch (err) {
                console.warn('Gagal mengambil jawaban tersimpan:', err);
            }

            setAnswers(mergedAnswers);

            // 4. Hitung Sisa Waktu
            const startTimeMs = new Date(currentSession.started_at || Date.now()).getTime();
            const durationMinutes = currentSession.exams?.duration_minutes || 60;
            const durationMs = durationMinutes * 60 * 1000;
            const endTimeMs = startTimeMs + durationMs;
            const initialTimeLeft = Math.max(0, Math.floor((endTimeMs - Date.now()) / 1000));

            setTimeLeft(isNaN(initialTimeLeft) ? durationMinutes * 60 : initialTimeLeft);
        } catch (err) {
            console.error('Error initializing exam:', err);
        } finally {
            setLoading(false);
        }
    }, [sessionId, supabase]);

    // REALTIME LISTENER TEROPTIMASI
    // Mencegah initExam() dipanggil saat siswa menyimpan jawabannya sendiri
    useEffect(() => {
        initExam();

        const channel = supabase
            .channel(`exam_session_live_${sessionId}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'exam_sessions',
                    filter: `id=eq.${sessionId}`,
                },
                (payload: any) => {
                    const oldData = payload.old || {};
                    const newData = payload.new || {};

                    // Hanya muat ulang jika pengawas mengubah status atau mereset waktu pengerjaan
                    const isStatusChanged = oldData.status !== newData.status;
                    const isTimeReset = oldData.started_at !== newData.started_at;
                    const isViolationReset = (oldData.violations ?? 0) > (newData.violations ?? 0);

                    if (isStatusChanged || isTimeReset || isViolationReset) {
                        initExam();
                    }
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [sessionId, initExam, supabase]);

    // HANDLER SUBMIT PENILAIAN
    const handleSubmitExam = useCallback(async (isForced = false, forcedViolationsCount?: number) => {
        if (submitting || isSubmitted) return;
        setSubmitting(true);

        const currentViolations = forcedViolationsCount ?? violationCountRef.current;
        const submittedAtTimestamp = new Date().toISOString();

        let totalMcQuestions = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let unansweredCount = 0;

        questions.forEach((q) => {
            const isEssay = q.question_type === 'essay' || q.question_type === 'essai' || (!q.option_a && !q.option_b && !q.shuffled_options?.length);

            if (!isEssay) {
                totalMcQuestions++;
                const studentAnsKey = normalizeOptionKey(answers[q.id] || '');
                const correctKey = normalizeOptionKey(q.correct_option || '', q.option_a, q.option_b, q.option_c, q.option_d, q.option_e);

                if (!studentAnsKey) {
                    unansweredCount++;
                } else {
                    const norm = (str: string) => str.replace(/<[^>]*>/g, '').trim().toLowerCase();
                    const selectedOpt = q.shuffled_options?.find((o) => o.originalKey.toUpperCase() === studentAnsKey);

                    const isKeyMatched = studentAnsKey === correctKey;
                    const isTextMatched = selectedOpt && norm(selectedOpt.text) === norm(q.correct_option || '');

                    if (isKeyMatched || isTextMatched) {
                        correctCount++;
                    } else {
                        wrongCount++;
                    }
                }
            }
        });

        // Skor Skala 0-100
        const calculatedScore = totalMcQuestions > 0 ? Math.round((correctCount / totalMcQuestions) * 100) : 0;

        const summaryData: ExamSummary = {
            correct: correctCount,
            wrong: wrongCount,
            unanswered: unansweredCount,
            totalScore: calculatedScore
        };

        setSummary(summaryData);

        try {
            await supabase
                .from('exam_sessions')
                .update({
                    violations: currentViolations,
                    status: 'submitted',
                    submitted_at: submittedAtTimestamp,
                    score: calculatedScore,
                    correct_count: correctCount,
                    wrong_count: wrongCount,
                    unanswered_count: unansweredCount
                })
                .eq('id', sessionId);

            const res = await fetch('/api/exam/submit', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId,
                    answers,
                    violations: currentViolations,
                    submittedAt: submittedAtTimestamp,
                    score: calculatedScore,
                    correctCount,
                    wrongCount,
                    unansweredCount
                }),
            });

            const result = await res.json();

            if (!res.ok) {
                console.error('Gagal memproses submit di server API:', result.error || result.message);
            }

            localStorage.removeItem('cbt_student_session');

            if (isForced || currentViolations >= 3) {
                setForcedByViolation(true);
            }

            setIsSubmitted(true);
            setShowConfirmModal(false);
            setShowViolationModal(false);

            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => { });
            }
        } catch (err) {
            console.error('Error submitting exam:', err);
            alert('Gagal terhubung ke server. Pastikan jaringan internet terhubung.');
        } finally {
            setSubmitting(false);
        }
    }, [submitting, isSubmitted, sessionId, answers, questions, supabase]);

    // Timer Countdown
    useEffect(() => {
        if (timeLeft === null || isSubmitted) return;

        if (timeLeft <= 0) {
            handleSubmitExam(false);
            return;
        }

        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev === null || prev <= 1) {
                    clearInterval(timerRef.current!);
                    handleSubmitExam(false);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => {
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [timeLeft, isSubmitted, handleSubmitExam]);

    // Anti-Kecurangan Event Listeners
    useEffect(() => {
        if (isSubmitted || loading) return;

        const recordViolation = async () => {
            const nextViolations = violationCountRef.current + 1;
            violationCountRef.current = nextViolations;
            setViolationCount(nextViolations);

            try {
                await supabase
                    .from('exam_sessions')
                    .update({ violations: nextViolations })
                    .eq('id', sessionId);
            } catch (err) {
                console.error('Gagal memperbarui catatan pelanggaran:', err);
            }

            if (nextViolations >= 3) {
                handleSubmitExam(true, nextViolations);
            } else {
                setShowViolationModal(true);
            }
        };

        const handleVisibilityChange = () => {
            if (document.hidden) recordViolation();
        };

        const handleFullscreenChange = () => {
            const inFS = !!document.fullscreenElement;
            setIsFullscreen(inFS);
            if (!inFS && !isSubmitted && !loading) recordViolation();
        };

        const preventAction = (e: Event) => e.preventDefault();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (
                e.key === 'F12' ||
                (e.ctrlKey && e.shiftKey && ['I', 'J', 'C', 'i', 'j', 'c'].includes(e.key)) ||
                (e.ctrlKey && ['u', 'U', 's', 'S', 'p', 'P', 'a', 'A', 'c', 'C', 'v', 'V'].includes(e.key))
            ) {
                e.preventDefault();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        document.addEventListener('contextmenu', preventAction);
        document.addEventListener('copy', preventAction);
        document.addEventListener('cut', preventAction);
        document.addEventListener('paste', preventAction);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            document.removeEventListener('fullscreenchange', handleFullscreenChange);
            document.removeEventListener('contextmenu', preventAction);
            document.removeEventListener('copy', preventAction);
            document.removeEventListener('cut', preventAction);
            document.removeEventListener('paste', preventAction);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isSubmitted, loading, sessionId, supabase, handleSubmitExam]);

    // Select Option (Pilihan Ganda)
    const handleSelectOption = async (questionId: string, optionKey: string) => {
        if (isSubmitted) return;

        const cleanKey = optionKey.trim().toUpperCase();
        const updatedAnswers = {
            ...answers,
            [questionId]: cleanKey,
        };

        setAnswers(updatedAnswers);

        try {
            await supabase.from('student_answers').upsert(
                {
                    session_id: sessionId,
                    question_id: questionId,
                    selected_option: cleanKey,
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'session_id,question_id' }
            );

            await supabase
                .from('exam_sessions')
                .update({ answers: updatedAnswers })
                .eq('id', sessionId);
        } catch (err) {
            console.warn('Gagal menyimpan jawaban ke server:', err);
        }
    };

    // Jawaban Esai
    const handleEssayChange = (questionId: string, text: string) => {
        if (isSubmitted) return;

        const updatedAnswers = {
            ...answers,
            [questionId]: text,
        };
        setAnswers(updatedAnswers);

        if (saveTimeoutRef.current[questionId]) {
            clearTimeout(saveTimeoutRef.current[questionId]);
        }

        saveTimeoutRef.current[questionId] = setTimeout(async () => {
            try {
                await supabase.from('student_answers').upsert(
                    {
                        session_id: sessionId,
                        question_id: questionId,
                        selected_option: text,
                        essay_answer: text,
                        answer_text: text,
                        updated_at: new Date().toISOString(),
                    },
                    { onConflict: 'session_id,question_id' }
                );

                await supabase
                    .from('exam_sessions')
                    .update({ answers: updatedAnswers })
                    .eq('id', sessionId);
            } catch (err) {
                console.warn('Gagal autosave jawaban esai:', err);
            }
        }, 700);
    };

    const toggleFlag = (questionId: string) => {
        setFlagged((prev) => ({
            ...prev,
            [questionId]: !prev[questionId],
        }));
    };

    const formatTime = (seconds: number) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-100 text-slate-700 flex items-center justify-center p-4">
                <div className="text-center space-y-3 bg-white p-8 rounded-2xl shadow-xs border border-slate-200">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
                    <p className="text-sm font-medium text-slate-500">Menyiapkan lembar ujian & memuat soal...</p>
                </div>
            </div>
        );
    }

    // TAMPILAN SESI UJIAN SELESAI
    if (isSubmitted) {
        return (
            <div className="min-h-screen bg-slate-100/70 text-slate-800 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-6 shadow-xs">
                    <div className="relative">
                        <div className="h-3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-t-2xl -mt-8 -mx-8 mb-6" />
                        {forcedByViolation || (session?.violations && session.violations >= 3) ? (
                            <div className="w-16 h-16 bg-red-50 text-red-600 border border-red-100 rounded-2xl flex items-center justify-center mx-auto">
                                <XCircle className="h-8 w-8" />
                            </div>
                        ) : (
                            <div className="w-16 h-16 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-2xl flex items-center justify-center mx-auto">
                                <CheckCircle2 className="h-8 w-8" />
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <h2 className="text-xl font-bold text-slate-900">
                            {forcedByViolation || (session?.violations && session.violations >= 3)
                                ? 'Ujian Dihentikan Sistem'
                                : 'Jawaban Telah Terkirim'}
                        </h2>
                        <p className="text-xs text-slate-500 leading-relaxed">
                            {forcedByViolation || (session?.violations && session.violations >= 3)
                                ? 'Jawaban tersimpan otomatis karena terdeteksi pelanggaran (keluar layar / pindah tab 3 kali).'
                                : 'Terima kasih telah menyelesaikan ujian. Tanggapan Anda sudah berhasil dicatat.'}
                        </p>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-4 text-xs space-y-2 text-left border border-slate-200">
                        <div className="flex justify-between items-center py-1 border-b border-slate-200/50">
                            <span className="text-slate-500">Nama Peserta</span>
                            <span className="font-semibold text-slate-800">{session?.student_name}</span>
                        </div>
                        <div className="flex justify-between items-center py-1 border-b border-slate-200/50">
                            <span className="text-slate-500">Mata Pelajaran</span>
                            <span className="font-semibold text-slate-800">{session?.exams?.subject}</span>
                        </div>
                        <div className="flex justify-between items-center py-1">
                            <span className="text-slate-500">Pelanggaran</span>
                            <span className={`font-semibold ${violationCount >= 3 || (session?.violations && session.violations >= 3) ? 'text-red-600' : 'text-slate-700'}`}>
                                {violationCount || session?.violations || 0} / 3 Catatan
                            </span>
                        </div>
                    </div>

                    <Button
                        onClick={() => router.push('/exam')}
                        className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-medium h-11 transition-all cursor-pointer"
                    >
                        Kembali ke Halaman Utama
                    </Button>
                </div>
            </div>
        );
    }

    const currentQuestion = questions[currentIndex];
    const answeredCount = Object.keys(answers).filter((key) => (answers[key] || '').trim() !== '').length;
    const progressPercent = Math.round((answeredCount / (questions.length || 1)) * 100);

    const activeOptions = currentQuestion
        ? (currentQuestion.shuffled_options && currentQuestion.shuffled_options.length > 0
            ? currentQuestion.shuffled_options
                .filter((opt): opt is QuestionOption => Boolean(opt && opt.originalKey))
                .map((opt, idx) => ({
                    key: opt.originalKey,
                    displayLabel: String.fromCharCode(65 + idx),
                    text: opt.text,
                }))
            : [
                { key: 'A', displayLabel: 'A', text: currentQuestion.option_a || '' },
                { key: 'B', displayLabel: 'B', text: currentQuestion.option_b || '' },
                { key: 'C', displayLabel: 'C', text: currentQuestion.option_c || '' },
                { key: 'D', displayLabel: 'D', text: currentQuestion.option_d || '' },
                { key: 'E', displayLabel: 'E', text: currentQuestion.option_e || '' },
            ].filter((opt) => opt.text.trim() !== '')
        )
        : [];

    const isEssay = currentQuestion?.question_type === 'essay' || currentQuestion?.question_type === 'essai' || activeOptions.length === 0;

    return (
        <div className="min-h-screen bg-slate-100/90 text-slate-800 font-sans pb-20 select-none">
            <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs px-4 md:px-8 py-3 transition-all">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl flex items-center justify-center text-white font-bold shadow-md shadow-blue-500/10">
                            <FileText className="h-5 w-5" />
                        </div>
                        <div className="hidden sm:block">
                            <h1 className="text-sm font-bold text-slate-900 leading-tight">
                                {session?.exams?.title || 'Lembar Ujian'}
                            </h1>
                            <p className="text-[11px] text-slate-500">
                                {session?.exams?.subject} • {session?.student_name}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {!isFullscreen && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={enterFullscreen}
                                className="h-9 border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-xl text-xs gap-1 font-semibold animate-bounce cursor-pointer"
                            >
                                <Maximize className="h-3.5 w-3.5" />
                                <span>Layar Penuh</span>
                            </Button>
                        )}

                        {violationCount > 0 && (
                            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-red-50 text-red-600 rounded-xl text-xs font-semibold border border-red-200">
                                <AlertCircle className="h-3.5 w-3.5" />
                                <span>{violationCount}/3</span>
                            </div>
                        )}

                        <div
                            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${timeLeft !== null && timeLeft < 300
                                ? 'bg-red-50 border-red-200 text-red-600 animate-pulse'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                        >
                            <Clock className="h-3.5 w-3.5 text-blue-600" />
                            <span className="font-mono tracking-wide">{timeLeft !== null ? formatTime(timeLeft) : '00:00'}</span>
                        </div>

                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowNavGrid(!showNavGrid)}
                            className={`h-9 border-slate-200 rounded-xl text-xs gap-1.5 transition-all cursor-pointer ${showNavGrid ? 'bg-blue-50 border-blue-200 text-blue-700' : 'text-slate-700 hover:bg-slate-50'
                                }`}
                        >
                            <Grid className="h-3.5 w-3.5" />
                            <span className="hidden md:inline">Nomor Soal</span>
                        </Button>
                    </div>
                </div>

                <div className="max-w-3xl mx-auto mt-2.5 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-blue-600 to-indigo-600 transition-all duration-300"
                        style={{ width: `${progressPercent}%` }}
                    />
                </div>
            </header>

            <div className="max-w-3xl mx-auto px-4 mt-3">
                <div className="bg-slate-800 text-slate-200 text-[11px] py-1.5 px-4 rounded-xl flex items-center justify-between shadow-xs">
                    <div className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Mode Ujian Terproteksi Aktif (Anti-Copy & Switch Tab)</span>
                    </div>
                    <span className="text-slate-400 hidden sm:inline">Dilarang berpindah halaman</span>
                </div>
            </div>

            <main className="max-w-3xl mx-auto mt-3 px-4 space-y-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="h-3 bg-gradient-to-r from-blue-600 to-indigo-600" />
                    <div className="p-6 md:p-8 space-y-4">
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
                                    {session?.exams?.title}
                                </h2>
                                <p className="text-xs text-slate-500 mt-1">
                                    Mata Pelajaran: <span className="font-semibold text-slate-700">{session?.exams?.subject}</span>
                                </p>
                            </div>
                            <span className="px-3 py-1 bg-blue-50 text-blue-700 font-semibold text-xs rounded-full border border-blue-100 flex items-center gap-1.5 shrink-0">
                                <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                                Pengerjaan Aktif
                            </span>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                            <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                                <User className="h-3.5 w-3.5 text-slate-400" />
                                <span>{session?.student_name} ({session?.student_class || 'Siswa'})</span>
                            </div>
                            <div className="bg-blue-50/50 text-slate-600 px-3 py-1.5 rounded-lg border border-blue-100/50">
                                Dijawab <span className="font-bold text-blue-700">{answeredCount}</span> dari <span className="font-bold text-slate-800">{questions.length}</span> soal
                            </div>
                        </div>
                    </div>
                </div>

                {showNavGrid && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3 transition-all animate-in fade-in duration-200">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                                Peta Nomor Soal
                            </h3>
                            <button
                                onClick={() => setShowNavGrid(false)}
                                className="text-xs font-medium text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                            >
                                Tutup
                            </button>
                        </div>
                        <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                            {questions.map((q, idx) => {
                                const isCurrent = idx === currentIndex;
                                const isAnswered = !!answers[q.id] && answers[q.id].trim() !== '';
                                const isFlagged = !!flagged[q.id];

                                let btnStyle = "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100";
                                if (isCurrent) {
                                    btnStyle = "bg-blue-600 border-blue-600 text-white font-bold ring-2 ring-blue-200 shadow-xs";
                                } else if (isFlagged) {
                                    btnStyle = "bg-amber-50 border-amber-300 text-amber-700 font-medium";
                                } else if (isAnswered) {
                                    btnStyle = "bg-emerald-50 border-emerald-300 text-emerald-700 font-medium";
                                }

                                return (
                                    <button
                                        key={q.id}
                                        onClick={() => {
                                            setCurrentIndex(idx);
                                            setShowNavGrid(false);
                                        }}
                                        className={`h-9 rounded-xl text-xs flex items-center justify-center border transition-all cursor-pointer ${btnStyle}`}
                                    >
                                        {idx + 1}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {currentQuestion ? (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 md:p-8 space-y-6">
                        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
                            <div className="flex items-center gap-2">
                                <span className="px-3 py-1 bg-slate-100 text-slate-800 font-bold text-xs rounded-lg">
                                    Soal Nomor {currentIndex + 1}
                                </span>
                                <span className="text-xs text-slate-400">dari {questions.length}</span>

                                {isEssay ? (
                                    <span className="px-2.5 py-0.5 bg-purple-50 text-purple-700 text-[10px] font-bold rounded-md border border-purple-200 flex items-center gap-1">
                                        <PenTool className="w-3 h-3" /> Soal Esai
                                    </span>
                                ) : (
                                    <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-md border border-blue-200">
                                        Pilihan Ganda ({currentQuestion.points ?? 10} Poin)
                                    </span>
                                )}
                            </div>

                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => toggleFlag(currentQuestion.id)}
                                className={`text-xs h-8 gap-1.5 rounded-xl border transition-all cursor-pointer ${flagged[currentQuestion.id]
                                    ? 'bg-amber-50 border-amber-300 text-amber-700 font-medium'
                                    : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                                    }`}
                            >
                                <Bookmark
                                    className={`h-3.5 w-3.5 ${flagged[currentQuestion.id] ? 'fill-amber-500 text-amber-500' : ''
                                        }`}
                                />
                                <span>{flagged[currentQuestion.id] ? 'Ragu-ragu' : 'Tandai Ragu'}</span>
                            </Button>
                        </div>

                        {currentQuestion.passage_text && currentQuestion.passage_text.trim() !== '' && (
                            <div className="p-4 md:p-5 bg-blue-50/50 border border-blue-200/80 rounded-2xl space-y-2">
                                <div className="flex items-center gap-2 text-xs font-bold text-blue-800 uppercase tracking-wider">
                                    <BookOpen className="h-4 w-4 text-blue-600" />
                                    <span>{currentQuestion.passage_title || 'Teks Bacaan / Referensi'}</span>
                                </div>
                                <div
                                    className="text-sm md:text-base text-slate-800 leading-relaxed max-h-80 overflow-y-auto pr-2 custom-scrollbar bg-white p-4 rounded-xl border border-blue-100 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg"
                                    dangerouslySetInnerHTML={{ __html: renderLatexInHtml(currentQuestion.passage_text) }}
                                />
                            </div>
                        )}

                        {currentQuestion.image_url && (
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                                    <ImageIcon className="h-4 w-4 text-blue-600" />
                                    <span>Lampiran Gambar Soal:</span>
                                </div>
                                <img
                                    src={currentQuestion.image_url}
                                    alt="Lampiran Soal"
                                    className="max-h-72 w-auto max-w-full rounded-lg border border-slate-200 object-contain mx-auto"
                                />
                            </div>
                        )}

                        {currentQuestion.audio_url && (
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                                    <Volume2 className="h-4 w-4 text-blue-600" />
                                    <span>Audio Listening Soal:</span>
                                </div>
                                <audio controls className="w-full h-10">
                                    <source src={currentQuestion.audio_url} />
                                    Browser Anda tidak mendukung pemutaran audio.
                                </audio>
                            </div>
                        )}

                        <div
                            className="text-base md:text-lg text-slate-800 leading-relaxed font-normal [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-lg [&_img]:my-2"
                            dangerouslySetInnerHTML={{ __html: renderLatexInHtml(currentQuestion.question_text) }}
                        />

                        {isEssay ? (
                            <div className="space-y-2 pt-2 animate-in fade-in duration-200">
                                <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                                    <label htmlFor="essay-input" className="flex items-center gap-1.5 text-purple-700 font-semibold">
                                        <PenTool className="w-3.5 h-3.5" /> Tuliskan Jawaban Esai Anda:
                                    </label>
                                    <span>{(answers[currentQuestion.id] || '').length} karakter</span>
                                </div>
                                <textarea
                                    id="essay-input"
                                    rows={6}
                                    placeholder="Ketik jawaban lengkap Anda di sini..."
                                    value={answers[currentQuestion.id] || ''}
                                    onChange={(e) => handleEssayChange(currentQuestion.id, e.target.value)}
                                    className="w-full p-4 text-sm text-slate-800 bg-slate-50/50 border border-slate-300 rounded-xl focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200 focus:outline-hidden transition-all leading-relaxed placeholder:text-slate-400"
                                />
                                <div className="flex items-center justify-between text-[11px] text-slate-400">
                                    <span>*Jawaban akan tersimpan secara otomatis</span>
                                    {answers[currentQuestion.id] && answers[currentQuestion.id].trim() !== '' && (
                                        <span className="text-emerald-600 font-medium flex items-center gap-1">
                                            <Check className="w-3 h-3" /> Tersimpan ke server
                                        </span>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3 pt-2">
                                {activeOptions.map((opt) => {
                                    const selectedVal = (answers[currentQuestion.id] || '').trim().toUpperCase();
                                    const isSelected = selectedVal === opt.key.toUpperCase();

                                    return (
                                        <div
                                            key={opt.key}
                                            onClick={() => handleSelectOption(currentQuestion.id, opt.key)}
                                            className={`w-full cursor-pointer p-4 rounded-xl text-sm flex items-start gap-3.5 border transition-all duration-150 ${isSelected
                                                ? 'bg-blue-50/70 border-blue-500 text-slate-900 shadow-xs ring-1 ring-blue-500'
                                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300'
                                                }`}
                                        >
                                            <div
                                                className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 text-xs font-bold transition-all ${isSelected
                                                    ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                                    : 'bg-slate-100 border-slate-200 text-slate-500'
                                                    }`}
                                            >
                                                {isSelected ? <Check className="h-4 w-4 stroke-[3]" /> : opt.displayLabel}
                                            </div>

                                            <div className="flex-1 leading-relaxed pt-0.5">
                                                <span
                                                    className="[&_img]:max-w-full [&_img]:h-auto [&_img]:inline-block"
                                                    dangerouslySetInnerHTML={{ __html: renderLatexInHtml(opt.text) }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400 text-sm">
                        Tidak ada soal yang dapat ditampilkan.
                    </div>
                )}

                <div className="flex items-center justify-between pt-2">
                    <Button
                        onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                        disabled={currentIndex === 0}
                        variant="outline"
                        className="px-5 h-10 rounded-xl text-xs font-semibold border-slate-200 text-slate-700 hover:bg-white bg-white/90 disabled:opacity-40 shadow-xs cursor-pointer"
                    >
                        <ChevronLeft className="h-4 w-4 mr-1" />
                        Sebelumnya
                    </Button>

                    <div className="flex items-center gap-2">
                        {currentIndex === questions.length - 1 ? (
                            <Button
                                onClick={() => setShowConfirmModal(true)}
                                className="px-6 h-10 rounded-xl text-xs font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-blue-500/20 gap-1.5 transition-all cursor-pointer"
                            >
                                <Send className="h-3.5 w-3.5" />
                                Kirim Ujian
                            </Button>
                        ) : (
                            <Button
                                onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                                className="px-6 h-10 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all cursor-pointer"
                            >
                                Berikutnya
                                <ChevronRight className="h-4 w-4 ml-1" />
                            </Button>
                        )}
                    </div>
                </div>
            </main>

            {showViolationModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
                    <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                                <ShieldAlert className="h-5 w-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Peringatan Pelanggaran</h3>
                                <p className="text-xs text-amber-600 font-medium mt-0.5">
                                    Peringatan Ke-{violationCount} dari Maksimal 3
                                </p>
                            </div>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                            Terdeteksi meninggalkan halaman ujian atau keluar dari mode layar penuh. Mohon tetap berada di lembar ujian hingga selesai.
                        </p>
                        <Button
                            onClick={() => {
                                setShowViolationModal(false);
                                enterFullscreen();
                            }}
                            className="w-full text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-10 transition-all cursor-pointer"
                        >
                            Saya Mengerti & Masuk Layar Penuh Lagi
                        </Button>
                    </div>
                </div>
            )}

            {showConfirmModal && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in">
                    <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xl">
                        <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${answeredCount < questions.length
                                ? 'bg-amber-50 text-amber-600 border-amber-200'
                                : 'bg-blue-50 text-blue-600 border-blue-200'
                                }`}>
                                {answeredCount < questions.length ? (
                                    <AlertCircle className="h-5 w-5 text-amber-600" />
                                ) : (
                                    <CheckCircle2 className="h-5 w-5 text-blue-600" />
                                )}
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Kumpulkan Ujian Sekarang?</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Dijawab: <span className="font-semibold text-slate-700">{answeredCount}</span> dari <span className="font-semibold text-slate-700">{questions.length}</span> soal
                                </p>
                            </div>
                        </div>

                        {answeredCount < questions.length ? (
                            <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200 text-xs text-amber-800 space-y-1">
                                <p className="font-bold flex items-center gap-1.5">
                                    <span>⚠️</span> Masih Ada Soal Belum Dijawab!
                                </p>
                                <p className="text-amber-700">
                                    Ada <strong>{questions.length - answeredCount} soal</strong> yang masih kosong.
                                </p>
                            </div>
                        ) : (
                            <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                                Seluruh soal telah terisi. Pastikan jawaban Anda sudah benar sebelum mengirimkan lembar ujian.
                            </p>
                        )}

                        <div className="flex gap-2 justify-end pt-1">
                            <Button
                                variant="outline"
                                onClick={() => setShowConfirmModal(false)}
                                className="text-xs font-semibold border-slate-200 text-slate-600 hover:bg-slate-50 rounded-xl h-10 cursor-pointer"
                            >
                                Periksa Kembali
                            </Button>
                            <Button
                                onClick={() => handleSubmitExam(false)}
                                disabled={submitting}
                                className={`text-xs font-semibold rounded-xl px-5 h-10 transition-all text-white cursor-pointer ${answeredCount < questions.length
                                    ? 'bg-amber-600 hover:bg-amber-700'
                                    : 'bg-blue-600 hover:bg-blue-700'
                                    }`}
                            >
                                {submitting ? 'Mengirim...' : 'Tetap Kumpulkan'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}