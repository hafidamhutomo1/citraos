'use client';

import { useState, useEffect, Suspense, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Save, Edit3, User, ArrowLeft, Loader2, Search, ChevronDown } from 'lucide-react';

interface Question {
    id: string;
    question_number: number;
    question_text: string;
    max_score: number;
}

interface StudentSession {
    id: string;
    student_nis: string;
    student_name: string;
    class_name: string;
    score_pg: number;
    score_essay: number;
    total_score: number;
    status: string;
    is_graded?: boolean;
    answers: any;
}

function KoreksiEsaiContent() {
    const searchParams = useSearchParams();
    const router = useRouter();

    const paramExamId = searchParams.get('examId') || '';
    const paramSessionId = searchParams.get('sessionId') || '';

    const [exams, setExams] = useState<any[]>([]);
    const [selectedExamId, setSelectedExamId] = useState<string>(paramExamId);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [sessions, setSessions] = useState<StudentSession[]>([]);
    const [activeSession, setActiveSession] = useState<StudentSession | null>(null);

    const [studentSearch, setStudentSearch] = useState<string>('');
    const [inputScores, setInputScores] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [saveSuccessMessage, setSaveSuccessMessage] = useState<string>('');

    useEffect(() => {
        fetch('/api/rekap')
            .then((res) => res.json())
            .then((data) => {
                if (data.examPackages && data.examPackages.length > 0) {
                    setExams(data.examPackages);
                    if (!selectedExamId) {
                        setSelectedExamId(data.examPackages[0].id);
                    }
                }
            })
            .catch((err) => console.error('Error fetching exam packages:', err));
    }, [selectedExamId]);

    const activateStudentSession = useCallback((session: StudentSession, qList: Question[]) => {
        setActiveSession(session);
        setSaveSuccessMessage('');
        const initialScores: Record<string, number> = {};

        let answersObj: any = session.answers;
        if (typeof answersObj === 'string') {
            try {
                answersObj = JSON.parse(answersObj);
            } catch {
                answersObj = {};
            }
        }

        qList.forEach((q) => {
            let score = 0;

            if (Array.isArray(answersObj)) {
                const found = answersObj.find(
                    (a: any) =>
                        String(a.question_id || a.questionId || a.id) === String(q.id) ||
                        Number(a.questionNumber || a.question_number) === Number(q.question_number)
                );
                if (found) {
                    score = Number(found.scoreGiven ?? found.score ?? 0);
                }
            } else if (typeof answersObj === 'object' && answersObj !== null) {
                if (answersObj[`essay_score_${q.id}`] !== undefined) {
                    score = Number(answersObj[`essay_score_${q.id}`]);
                } else if (answersObj[q.id]) {
                    const val = answersObj[q.id];
                    if (typeof val === 'object') {
                        score = Number(val.scoreGiven ?? val.score ?? 0);
                    } else if (typeof val === 'number') {
                        score = val;
                    }
                }
            }

            if (score === 0 && qList.length === 1 && (session.score_essay ?? 0) > 0) {
                score = Number(session.score_essay);
            }

            initialScores[q.id] = isNaN(score) ? 0 : score;
        });

        setInputScores(initialScores);
    }, []);

    useEffect(() => {
        if (!selectedExamId) return;

        let isMounted = true;
        setLoading(true);

        const loadKoreksiData = async () => {
            try {
                let fetchedQuestions: Question[] = [];
                let fetchedSessions: StudentSession[] = [];

                const res = await fetch(`/api/rekap?examId=${selectedExamId}`);
                if (res.ok) {
                    const data = await res.json();

                    if (data.questionAnalyses) {
                        fetchedQuestions = data.questionAnalyses
                            .filter((q: any) => q.type === 'ESSAY' || q.type === 'ESAI')
                            .map((q: any) => ({
                                id: q.id,
                                question_number: q.number,
                                question_text: q.questionText || `Soal Esai No. ${q.number}`,
                                max_score: q.maxScore || 100,
                            }));
                    }

                    if (data.studentResults && data.studentResults.length > 0) {
                        fetchedSessions = data.studentResults.map((s: any) => ({
                            id: s.id,
                            student_nis: s.nisn || '-',
                            student_name: s.name || 'Siswa',
                            class_name: s.classGroup || '-',
                            score_pg: s.scorePg ?? 0,
                            score_essay: s.scoreEssay ?? 0,
                            total_score: s.totalScore ?? (s.scorePg + s.scoreEssay),
                            status: s.status || 'REMIDI',
                            is_graded: Boolean(s.scoreEssay > 0),
                            answers: s.answers || [],
                        }));
                    }
                }

                if (!isMounted) return;

                setQuestions(fetchedQuestions);
                setSessions(fetchedSessions);

                if (paramSessionId && fetchedSessions.length > 0) {
                    const targetSession = fetchedSessions.find((s) => s.id === paramSessionId);
                    if (targetSession) {
                        activateStudentSession(targetSession, fetchedQuestions);
                    } else {
                        activateStudentSession(fetchedSessions[0], fetchedQuestions);
                    }
                } else if (fetchedSessions.length > 0) {
                    activateStudentSession(fetchedSessions[0], fetchedQuestions);
                } else {
                    setActiveSession(null);
                }
            } catch (err) {
                console.error('Error loading data koreksi:', err);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        loadKoreksiData();

        return () => {
            isMounted = false;
        };
    }, [selectedExamId, paramSessionId, activateStudentSession]);

    const handleScoreChange = (qId: string, value: number, maxScore: number) => {
        const validValue = Math.min(Math.max(0, value), maxScore || 100);
        setInputScores((prev) => ({ ...prev, [qId]: validValue }));
    };

    const currentEssayTotal = Object.values(inputScores).reduce((acc, curr) => acc + (Number(curr) || 0), 0);
    const scorePg = activeSession?.score_pg ?? 0;
    const currentFinalTotal = scorePg + currentEssayTotal;

    const filteredSessions = sessions.filter(
        (s) =>
            s.student_name.toLowerCase().includes(studentSearch.toLowerCase()) ||
            s.student_nis.includes(studentSearch)
    );

    const handleSaveScores = async () => {
        if (!activeSession) return;
        setSaving(true);
        setSaveSuccessMessage('');

        let answersArr: any[] = [];
        if (Array.isArray(activeSession.answers)) {
            answersArr = [...activeSession.answers];
        } else if (typeof activeSession.answers === 'string') {
            try {
                answersArr = JSON.parse(activeSession.answers);
            } catch {
                answersArr = [];
            }
        }

        const updatedAnswers = answersArr.map((a: any) => {
            const qId = a.question_id || a.questionId || a.id;
            if (qId && inputScores[qId] !== undefined) {
                return { ...a, score: inputScores[qId], scoreGiven: inputScores[qId] };
            }
            return a;
        });

        try {
            const res = await fetch('/api/rekap', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sessionId: activeSession.id,
                    essayScores: inputScores,
                    scoreEssay: currentEssayTotal,
                    totalScore: currentFinalTotal,
                    updatedAnswers,
                }),
            });

            const data = await res.json();

            if (res.ok) {
                setSaveSuccessMessage('Nilai esai & Nilai Akhir berhasil diperbarui!');

                setSessions((prev) =>
                    prev.map((s) => {
                        if (s.id === activeSession.id) {
                            return {
                                ...s,
                                score_essay: currentEssayTotal,
                                total_score: currentFinalTotal,
                                status: currentFinalTotal >= 75 ? 'LULUS' : 'REMIDI',
                                is_graded: true,
                                answers: updatedAnswers,
                            };
                        }
                        return s;
                    })
                );

                setActiveSession((prev) =>
                    prev
                        ? {
                            ...prev,
                            score_essay: currentEssayTotal,
                            total_score: currentFinalTotal,
                            is_graded: true,
                            answers: updatedAnswers,
                        }
                        : null
                );
            } else {
                alert(`Gagal menyimpan nilai: ${data.error || 'Terjadi kesalahan pada server.'}`);
            }
        } catch (e: any) {
            console.error(e);
            alert(`Terjadi kesalahan server: ${e.message || String(e)}`);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6 font-sans">
            {/* Header Utama */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
                <div className="space-y-1">
                    <button
                        onClick={() => router.push(`/dashboard/rekap?examId=${selectedExamId}`)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 transition cursor-pointer mb-1"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Rekap Nilai
                    </button>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Koreksi & Penilaian Soal Esai</h1>
                    <p className="text-xs md:text-sm text-slate-500">Evaluasi jawaban esai siswa dan tentukan skor manual per butir soal.</p>
                </div>

                <div className="relative min-w-[240px]">
                    <select
                        value={selectedExamId}
                        onChange={(e) => {
                            setSelectedExamId(e.target.value);
                            router.push(`/dashboard/koreksi-esai?examId=${e.target.value}`);
                        }}
                        className="w-full px-3.5 py-2 pr-8 border border-slate-200 rounded-xl text-xs md:text-sm bg-slate-50/80 font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none cursor-pointer appearance-none"
                    >
                        {exams.length === 0 ? (
                            <option value="">Tidak ada ujian tersedia</option>
                        ) : (
                            exams.map((exam) => (
                                <option key={exam.id} value={exam.id}>
                                    {exam.name}
                                </option>
                            ))
                        )}
                    </select>
                    <ChevronDown className="h-4 w-4 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
            </div>

            {/* Layout Utama */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Panel Kiri: Daftar Siswa */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-4 space-y-4 shadow-xs h-fit">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <h2 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                            Daftar Lembar Jawaban ({sessions.length})
                        </h2>
                    </div>

                    <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Cari siswa..."
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                        />
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-10 text-slate-400 gap-2 text-xs">
                            <Loader2 className="w-4 h-4 animate-spin text-blue-600" /> Memuat data lembar pengerjaan...
                        </div>
                    ) : filteredSessions.length === 0 ? (
                        <p className="text-center text-slate-400 py-10 text-xs">Tidak ada pengerjaan ujian.</p>
                    ) : (
                        <div className="space-y-2 max-h-[550px] overflow-y-auto pr-1 custom-scrollbar">
                            {filteredSessions.map((s) => {
                                const isSelected = activeSession?.id === s.id;
                                return (
                                    <div
                                        key={s.id}
                                        onClick={() => activateStudentSession(s, questions)}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${isSelected
                                            ? 'border-blue-600 bg-blue-50/70 border-l-4 border-l-blue-600 shadow-2xs'
                                            : 'border-slate-100 hover:border-slate-300 hover:bg-slate-50'
                                            }`}
                                    >
                                        <div className="space-y-0.5 min-w-0 pr-2">
                                            <div className="font-bold text-slate-800 text-xs truncate">{s.student_name}</div>
                                            <div className="text-[10px] text-slate-500 truncate">
                                                NISN: {s.student_nis} • Kelas: {s.class_name}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            {s.is_graded || s.score_essay > 0 ? (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800">
                                                    <CheckCircle2 className="w-3 h-3" /> Dinilai
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100/80 text-amber-800">
                                                    <Clock className="w-3 h-3" /> Belum
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Panel Kanan: Lembar Koreksi */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
                    {!activeSession ? (
                        <div className="flex flex-col items-center justify-center py-24 text-slate-400 space-y-3">
                            <Edit3 className="w-12 h-12 stroke-1 text-slate-300" />
                            <p className="text-xs text-center">Pilih salah satu siswa dari daftar di sebelah kiri untuk memulai koreksi esai.</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Card Profil & Skor Ringkas */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-gradient-to-r from-slate-50 to-blue-50/30 rounded-2xl border border-slate-200/80">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-2xs shrink-0">
                                        <User className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-900 text-sm">{activeSession.student_name}</div>
                                        <div className="text-xs text-slate-500">
                                            NISN: {activeSession.student_nis} • Kelas: {activeSession.class_name}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-4 text-right bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs self-start md:self-auto">
                                    <div>
                                        <div className="text-[10px] text-slate-400 uppercase font-bold">NILAI PG</div>
                                        <div className="text-sm font-bold text-slate-700">{scorePg}</div>
                                    </div>
                                    <div className="h-6 w-px bg-slate-200" />
                                    <div>
                                        <div className="text-[10px] text-slate-400 uppercase font-bold">SKOR ESAI</div>
                                        <div className="text-sm font-bold text-blue-600">{currentEssayTotal}</div>
                                    </div>
                                    <div className="h-6 w-px bg-slate-200" />
                                    <div>
                                        <div className="text-[10px] text-slate-400 uppercase font-bold">NILAI AKHIR</div>
                                        <div className="text-lg font-black text-emerald-600">{currentFinalTotal}</div>
                                    </div>
                                </div>
                            </div>

                            {saveSuccessMessage && (
                                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl flex items-center gap-2 animate-in fade-in">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    {saveSuccessMessage}
                                </div>
                            )}

                            {/* Daftar Soal Esai */}
                            {questions.length === 0 ? (
                                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
                                    <p className="text-xs text-slate-600 font-semibold">Tidak ditemukan rincian butir soal bertipe Esai.</p>
                                    <p className="text-[11px] text-slate-400">Pastikan jenis soal pada paket ini disetting sebagai ESSAY/ESAI.</p>
                                </div>
                            ) : (
                                <div className="space-y-6">
                                    {questions.map((q, idx) => {
                                        let studentAnswerText = '(Siswa tidak mengisi jawaban)';
                                        let answersArr: any[] = [];

                                        if (Array.isArray(activeSession.answers)) {
                                            answersArr = activeSession.answers;
                                        } else if (typeof activeSession.answers === 'string') {
                                            try {
                                                answersArr = JSON.parse(activeSession.answers);
                                            } catch { }
                                        }

                                        const ansObj = answersArr.find(
                                            (a: any) =>
                                                a.question_id === q.id ||
                                                a.id === q.id ||
                                                a.questionNumber === q.question_number ||
                                                a.question_number === q.question_number
                                        );

                                        if (ansObj) {
                                            studentAnswerText = ansObj.answer || ansObj.studentAnswer || ansObj.text || studentAnswerText;
                                        }

                                        const maxScore = q.max_score || 100;

                                        return (
                                            <div key={q.id} className="p-5 rounded-2xl border border-slate-200/80 space-y-4 bg-white shadow-2xs hover:border-slate-300 transition-all">
                                                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                                    <span className="font-bold text-xs text-slate-800">
                                                        Soal No. {q.question_number || idx + 1} (Esai)
                                                    </span>
                                                    <span className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg font-bold">
                                                        Maksimal Skor: {maxScore}
                                                    </span>
                                                </div>

                                                <div className="text-xs text-slate-800 font-medium leading-relaxed" dangerouslySetInnerHTML={{ __html: q.question_text }} />

                                                <div className="p-4 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-1.5 shadow-2xs">
                                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">JAWABAN SISWA:</div>
                                                    <div className="text-xs text-slate-800 whitespace-pre-wrap font-sans leading-relaxed">{studentAnswerText}</div>
                                                </div>

                                                {/* Form Input & Quick Buttons */}
                                                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                                    <div className="flex items-center gap-2">
                                                        <label className="text-xs font-bold text-slate-700">Berikan Skor:</label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={maxScore}
                                                            value={inputScores[q.id] ?? 0}
                                                            onChange={(e) => handleScoreChange(q.id, parseFloat(e.target.value) || 0, maxScore)}
                                                            className="w-24 px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                                                        />
                                                        <span className="text-xs text-slate-400 font-medium">/ {maxScore} Poin</span>
                                                    </div>

                                                    {/* Quick Action Buttons */}
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleScoreChange(q.id, 0, maxScore)}
                                                            className="px-3 py-1.5 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer hover:scale-105 active:scale-95"
                                                        >
                                                            0 Poin
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleScoreChange(q.id, Math.round(maxScore / 2), maxScore)}
                                                            className="px-3 py-1.5 text-[11px] font-bold bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200/60 rounded-xl transition-all cursor-pointer hover:scale-105 active:scale-95"
                                                        >
                                                            50% ({Math.round(maxScore / 2)})
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleScoreChange(q.id, maxScore, maxScore)}
                                                            className="px-3 py-1.5 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/60 rounded-xl transition-all cursor-pointer hover:scale-105 active:scale-95"
                                                        >
                                                            Maksimal ({maxScore})
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Tombol Simpan */}
                            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                                <div className="text-xs text-slate-500">
                                    Total Nilai Akhir Baru:{' '}
                                    <strong className="text-emerald-600 text-sm font-extrabold">{currentFinalTotal}</strong>
                                </div>
                                <button
                                    onClick={handleSaveScores}
                                    disabled={saving || questions.length === 0}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 text-white text-xs font-bold rounded-xl hover:bg-blue-700 transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                                >
                                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                    {saving ? 'Menyimpan...' : 'Simpan Nilai Esai & Hitung Nilai Akhir'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function KoreksiEsaiPage() {
    return (
        <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Memuat modul koreksi esai...</div>}>
            <KoreksiEsaiContent />
        </Suspense>
    );
}