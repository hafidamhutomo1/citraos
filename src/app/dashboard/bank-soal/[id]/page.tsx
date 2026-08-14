'use client';

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import katex from 'katex';
import 'katex/dist/katex.min.css';

import {
    ArrowLeft,
    Plus,
    Trash2,
    Image as ImageIcon,
    Bold,
    Italic,
    Underline as UnderlineIcon,
    Strikethrough,
    List,
    ListOrdered,
    AlignLeft,
    AlignCenter,
    RemoveFormatting,
    Check,
    X,
    FileText,
    Save,
    Loader2,
    CheckCircle2,
    BookOpen,
    Copy,
    ListChecks,
    CheckSquare,
    ToggleLeft,
    KeyRound,
    Sigma,
    ArrowUp,
    ArrowDown,
    LayoutGrid,
    HelpCircle,
    ChevronDown,
    Gauge,
    FlaskConical
} from 'lucide-react';
import { Button } from '@/components/ui/button';

export type QuestionType = 'PG' | 'PG_KOMPLEKS' | 'ISIAN_SINGKAT' | 'TRUE_FALSE' | 'ESSAY';
export type DifficultyLevel = 'MUDAH' | 'SEDANG' | 'SULIT';

export interface Option {
    id: string;
    text: string;
    isCorrect: boolean;
    image?: string;
}

export interface Statement {
    id: string;
    text: string;
    isTrue: boolean;
}

export interface Question {
    id: string;
    type: QuestionType;
    points: number;
    difficulty?: DifficultyLevel;
    readingText?: string;
    questionText: string;
    explanation?: string;
    image?: string;
    options?: Option[];
    statements?: Statement[];
    shortAnswerKeys?: string[];
    answerKey?: string;
}

const createDefaultOptions = (baseId: string | number): Option[] => [
    { id: `opt_${baseId}_0`, text: 'Opsi A', isCorrect: true, image: '' },
    { id: `opt_${baseId}_1`, text: 'Opsi B', isCorrect: false, image: '' },
    { id: `opt_${baseId}_2`, text: 'Opsi C', isCorrect: false, image: '' },
    { id: `opt_${baseId}_3`, text: 'Opsi D', isCorrect: false, image: '' },
    { id: `opt_${baseId}_4`, text: 'Opsi E', isCorrect: false, image: '' },
];

export function renderLatexInHtml(htmlText: string): string {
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

export default function BankSoalDetailPage() {
    const supabase = createClient();
    const params = useParams();
    const bankId = (params?.id as string) || '';

    const [bankInfo, setBankInfo] = useState({
        title: 'Memuat...',
        subject: '',
        gradeClass: '',
    });

    const [questions, setQuestions] = useState<Question[]>([]);
    const [originalQuestionIds, setOriginalQuestionIds] = useState<string[]>([]);
    const [isLoaded, setIsLoaded] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
    const [showFormulaMenu, setShowFormulaMenu] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const activeImageUploadTarget = useRef<{ qId: string; optIdx?: number } | null>(null);

    const totalQuestions = useMemo(() => questions.length, [questions]);
    const totalPoints = useMemo(
        () => questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0),
        [questions]
    );

    const fetchBankAndQuestions = useCallback(async () => {
        if (!bankId) return;
        setIsLoaded(false);

        try {
            const { data: bankData } = await supabase
                .from('question_banks')
                .select('*')
                .eq('id', bankId)
                .maybeSingle();

            if (bankData) {
                setBankInfo({
                    title: bankData.title || bankData.nama || 'Bank Soal',
                    subject: bankData.subject || bankData.mata_pelajaran || '',
                    gradeClass: bankData.grade_level || bankData.tingkat || '',
                });
            }

            // Kueri fleksibel yang aman untuk fetching soal
            const { data: qData, error: qError } = await supabase
                .from('questions')
                .select('*')
                .eq('bank_id', bankId)
                .order('created_at', { ascending: true });

            if (qError) {
                console.error('Gagal mengambil data soal:', qError.message);
            }

            if (qData && qData.length > 0) {
                const formattedQuestions: Question[] = qData.map((q: any) => {
                    const typeUpper = (q.type || 'pg').toUpperCase() as QuestionType;

                    let optionsParsed: Option[] = [];
                    let statementsParsed: Statement[] = [];
                    let shortKeysParsed: string[] = [];

                    if (typeUpper === 'PG' || typeUpper === 'PG_KOMPLEKS') {
                        if (Array.isArray(q.options) && q.options.length > 0) {
                            optionsParsed = q.options.map((opt: any, idx: number) => ({
                                id: opt.id || `opt_${q.id}_${idx}`,
                                text: typeof opt === 'string' ? opt : (opt.text || ''),
                                isCorrect: opt.isCorrect ?? (
                                    String(q.correct_answer || '').trim().toLowerCase() === String(opt.text || '').trim().toLowerCase() ||
                                    String(q.correct_option || '').trim().toUpperCase() === String.fromCharCode(65 + idx)
                                ),
                                image: opt.image || '',
                            }));
                        } else {
                            optionsParsed = createDefaultOptions(q.id);
                        }
                    } else if (typeUpper === 'TRUE_FALSE') {
                        if (Array.isArray(q.options)) {
                            statementsParsed = q.options.map((s: any, idx: number) => ({
                                id: s.id || `stmt_${q.id}_${idx}`,
                                text: s.text || s.statement || '',
                                isTrue: s.isTrue ?? true,
                            }));
                        } else {
                            statementsParsed = [
                                { id: `stmt_${q.id}_0`, text: 'Pernyataan 1', isTrue: true },
                                { id: `stmt_${q.id}_1`, text: 'Pernyataan 2', isTrue: false },
                            ];
                        }
                    } else if (typeUpper === 'ISIAN_SINGKAT') {
                        if (Array.isArray(q.correct_answer)) {
                            shortKeysParsed = q.correct_answer;
                        } else if (typeof q.correct_answer === 'string') {
                            shortKeysParsed = q.correct_answer.split(',').map((s: string) => s.trim());
                        } else {
                            shortKeysParsed = [''];
                        }
                    }

                    return {
                        id: q.id,
                        type: typeUpper,
                        points: q.points || 10,
                        difficulty: q.difficulty || 'SEDANG',
                        readingText: q.reading_text || '',
                        questionText: q.question_text || '',
                        explanation: q.explanation || '',
                        image: q.image || '',
                        options: (typeUpper === 'PG' || typeUpper === 'PG_KOMPLEKS') ? optionsParsed : undefined,
                        statements: typeUpper === 'TRUE_FALSE' ? statementsParsed : undefined,
                        shortAnswerKeys: typeUpper === 'ISIAN_SINGKAT' ? shortKeysParsed : undefined,
                        answerKey: typeUpper === 'ESSAY' ? (q.correct_answer || '') : undefined,
                    };
                });

                setQuestions(formattedQuestions);
                setOriginalQuestionIds(qData.map((q: any) => q.id));
                setActiveQuestionId(formattedQuestions[0].id);
            } else {
                setQuestions([]);
                setOriginalQuestionIds([]);
            }
        } catch (err) {
            console.error('Error loading questions:', err);
        } finally {
            setIsLoaded(true);
        }
    }, [bankId, supabase]);

    useEffect(() => {
        fetchBankAndQuestions();
    }, [fetchBankAndQuestions]);

    const handleSaveAllQuestions = async () => {
        if (!bankId) return;
        setIsSaving(true);
        setSaveSuccess(false);

        try {
            const currentIds = questions.map((q) => q.id);
            const deletedIds = originalQuestionIds.filter((id) => !currentIds.includes(id));

            if (deletedIds.length > 0) {
                await supabase.from('questions').delete().in('id', deletedIds);
            }

            const formatPayload = (q: Question) => {
                let correctAnswer: any = '';
                let correctOption = '';

                if (q.type === 'PG' && q.options) {
                    const correctIdx = q.options.findIndex((o) => o.isCorrect);
                    const correctOpt = q.options[correctIdx];
                    correctAnswer = correctOpt ? correctOpt.text : '';
                    correctOption = correctIdx !== -1 ? String.fromCharCode(65 + correctIdx) : 'A';
                } else if (q.type === 'PG_KOMPLEKS' && q.options) {
                    correctAnswer = q.options.filter((o) => o.isCorrect).map((o) => o.text);
                } else if (q.type === 'ISIAN_SINGKAT') {
                    correctAnswer = q.shortAnswerKeys || [];
                } else if (q.type === 'TRUE_FALSE') {
                    correctAnswer = q.statements || [];
                } else if (q.type === 'ESSAY') {
                    correctAnswer = q.answerKey || '';
                }

                return {
                    bank_id: bankId,
                    type: q.type.toLowerCase(),
                    question_text: q.questionText,
                    reading_text: q.readingText || '',
                    explanation: q.explanation || '',
                    difficulty: q.difficulty || 'SEDANG',
                    image: q.image || '',
                    points: q.points,
                    options: (q.type === 'PG' || q.type === 'PG_KOMPLEKS') ? q.options : (q.type === 'TRUE_FALSE' ? q.statements : null),
                    correct_answer: typeof correctAnswer === 'object' ? JSON.stringify(correctAnswer) : correctAnswer,
                    correct_option: correctOption,
                };
            };

            const newQuestions = questions.filter((q) => q.id.startsWith('q_'));
            const existingQuestions = questions.filter((q) => !q.id.startsWith('q_'));

            if (newQuestions.length > 0) {
                const insertPayload = newQuestions.map((q) => formatPayload(q));
                const { error: insertError } = await supabase.from('questions').insert(insertPayload);
                if (insertError) throw insertError;
            }

            if (existingQuestions.length > 0) {
                const updatePayload = existingQuestions.map((q) => ({
                    id: q.id,
                    ...formatPayload(q),
                }));
                const { error: updateError } = await supabase.from('questions').upsert(updatePayload);
                if (updateError) throw updateError;
            }

            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);

            await fetchBankAndQuestions();
        } catch (error: any) {
            alert('Gagal menyimpan soal: ' + (error.message || 'Terjadi kesalahan'));
        } finally {
            setIsSaving(false);
        }
    };

    const handleAddNewQuestion = (type: QuestionType = 'PG') => {
        const now = Date.now();
        const newId = `q_${now}`;
        const newQuestion: Question = {
            id: newId,
            type: type,
            points: 10,
            difficulty: 'SEDANG',
            readingText: '',
            questionText: '',
            explanation: '',
            options: (type === 'PG' || type === 'PG_KOMPLEKS') ? createDefaultOptions(now) : undefined,
            statements: type === 'TRUE_FALSE' ? [
                { id: `stmt_${now}_1`, text: 'Pernyataan 1', isTrue: true },
                { id: `stmt_${now}_2`, text: 'Pernyataan 2', isTrue: false },
            ] : undefined,
            shortAnswerKeys: type === 'ISIAN_SINGKAT' ? [''] : undefined,
            answerKey: type === 'ESSAY' ? '' : undefined,
        };

        setQuestions((prev) => [...prev, newQuestion]);
        setActiveQuestionId(newId);
    };

    const handleDuplicateQuestion = (q: Question) => {
        const now = Date.now();
        const newId = `q_${now}`;
        const duplicated: Question = {
            ...q,
            id: newId,
            options: q.options ? q.options.map((opt, idx) => ({ ...opt, id: `opt_${now}_${idx}` })) : undefined,
            statements: q.statements ? q.statements.map((s, idx) => ({ ...s, id: `stmt_${now}_${idx}` })) : undefined,
        };
        setQuestions((prev) => [...prev, duplicated]);
        setActiveQuestionId(newId);
    };

    const handleDeleteQuestion = (id: string) => {
        if (confirm('Apakah Anda yakin ingin menghapus soal ini?')) {
            setQuestions((prev) => {
                const updated = prev.filter((q) => q.id !== id);
                if (activeQuestionId === id) {
                    setActiveQuestionId(updated.length > 0 ? updated[updated.length - 1].id : null);
                }
                return updated;
            });
        }
    };

    const handleMoveQuestion = (index: number, direction: 'up' | 'down') => {
        if ((direction === 'up' && index === 0) || (direction === 'down' && index === questions.length - 1)) return;

        setQuestions((prev) => {
            const newArr = [...prev];
            const targetIdx = direction === 'up' ? index - 1 : index + 1;
            const temp = newArr[index];
            newArr[index] = newArr[targetIdx];
            newArr[targetIdx] = temp;
            return newArr;
        });
    };

    const handleTypeChange = (qId: string, newType: QuestionType) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId) {
                    const now = Date.now();
                    return {
                        ...q,
                        type: newType,
                        options: (newType === 'PG' || newType === 'PG_KOMPLEKS') ? (q.options && q.options.length > 0 ? q.options : createDefaultOptions(now)) : undefined,
                        statements: newType === 'TRUE_FALSE' ? (q.statements || [
                            { id: `stmt_${now}_1`, text: 'Pernyataan 1', isTrue: true },
                            { id: `stmt_${now}_2`, text: 'Pernyataan 2', isTrue: false },
                        ]) : undefined,
                        shortAnswerKeys: newType === 'ISIAN_SINGKAT' ? (q.shortAnswerKeys || ['']) : undefined,
                        answerKey: newType === 'ESSAY' ? (q.answerKey || '') : undefined,
                    };
                }
                return q;
            })
        );
    };

    const handleUpdateQuestion = (id: string, fields: Partial<Question>) => {
        setQuestions((prev) =>
            prev.map((q) => (q.id === id ? { ...q, ...fields } : q))
        );
    };

    const insertFormulaToQuestion = (qId: string, formulaText: string) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId) {
                    return {
                        ...q,
                        questionText: (q.questionText || '') + ' ' + formulaText + ' ',
                    };
                }
                return q;
            })
        );
    };

    const insertSymbolToOption = (qId: string, optIdx: number, symbolText: string) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.options) {
                    const updatedOpts = [...q.options];
                    const currentText = updatedOpts[optIdx].text || '';
                    updatedOpts[optIdx] = {
                        ...updatedOpts[optIdx],
                        text: currentText + (currentText ? ' ' : '') + symbolText,
                    };
                    return { ...q, options: updatedOpts };
                }
                return q;
            })
        );
    };

    const handleToggleOptionCorrect = (qId: string, optIndex: number, type: QuestionType) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.options) {
                    const updatedOptions = q.options.map((opt, idx) => {
                        if (type === 'PG') {
                            return { ...opt, isCorrect: idx === optIndex };
                        } else {
                            return idx === optIndex ? { ...opt, isCorrect: !opt.isCorrect } : opt;
                        }
                    });
                    return { ...q, options: updatedOptions };
                }
                return q;
            })
        );
    };

    const handleAddOption = (qId: string) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.options) {
                    const now = Date.now();
                    const label = String.fromCharCode(65 + q.options.length);
                    const newOpt: Option = {
                        id: `opt_${now}_${q.options.length}`,
                        text: `Opsi ${label}`,
                        isCorrect: false,
                        image: '',
                    };
                    return { ...q, options: [...q.options, newOpt] };
                }
                return q;
            })
        );
    };

    const handleDeleteOption = (qId: string, optIndex: number) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.options && q.options.length > 2) {
                    return { ...q, options: q.options.filter((_, idx) => idx !== optIndex) };
                }
                return q;
            })
        );
    };

    const handleRemoveOptionImage = (qId: string, optIndex: number) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.options) {
                    const updatedOpts = [...q.options];
                    updatedOpts[optIndex] = { ...updatedOpts[optIndex], image: '' };
                    return { ...q, options: updatedOpts };
                }
                return q;
            })
        );
    };

    const handleAddStatement = (qId: string) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId) {
                    const now = Date.now();
                    const currentStmts = q.statements || [];
                    const newStmt: Statement = {
                        id: `stmt_${now}_${currentStmts.length}`,
                        text: `Pernyataan ${currentStmts.length + 1}`,
                        isTrue: true,
                    };
                    return { ...q, statements: [...currentStmts, newStmt] };
                }
                return q;
            })
        );
    };

    const handleUpdateStatementStatus = (qId: string, stmtIndex: number, isTrue: boolean) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.statements) {
                    const updated = [...q.statements];
                    updated[stmtIndex].isTrue = isTrue;
                    return { ...q, statements: updated };
                }
                return q;
            })
        );
    };

    const handleDeleteStatement = (qId: string, stmtIndex: number) => {
        setQuestions((prev) =>
            prev.map((q) => {
                if (q.id === qId && q.statements && q.statements.length > 1) {
                    return { ...q, statements: q.statements.filter((_, idx) => idx !== stmtIndex) };
                }
                return q;
            })
        );
    };

    const executeFormat = (command: string, value: string = '') => {
        document.execCommand(command, false, value);
    };

    const triggerImageUpload = (qId: string, optIdx?: number) => {
        activeImageUploadTarget.current = { qId, optIdx };
        fileInputRef.current?.click();
    };

    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        const target = activeImageUploadTarget.current;

        if (file && target) {
            const reader = new FileReader();
            reader.onloadend = () => {
                const imageBase64 = reader.result as string;

                if (target.optIdx !== undefined) {
                    setQuestions((prev) =>
                        prev.map((q) => {
                            if (q.id === target.qId && q.options) {
                                const updatedOpts = [...q.options];
                                updatedOpts[target.optIdx!] = {
                                    ...updatedOpts[target.optIdx!],
                                    image: imageBase64,
                                };
                                return { ...q, options: updatedOpts };
                            }
                            return q;
                        })
                    );
                } else {
                    handleUpdateQuestion(target.qId, { image: imageBase64 });
                }
            };
            reader.readAsDataURL(file);
        }
        e.target.value = '';
    };

    if (!isLoaded) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] gap-2">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                <span className="text-xs text-slate-500 font-medium">Memuat data soal...</span>
            </div>
        );
    }

    return (
        <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6 pb-24">
            <input type="file" ref={fileInputRef} accept="image/*" className="hidden" onChange={handleImageFileChange} />

            <div className="sticky top-4 z-30 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/95 backdrop-blur-md p-5 rounded-2xl border border-slate-200 shadow-xs">
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/bank-soal">
                        <Button variant="ghost" size="icon" className="rounded-xl border border-slate-200 hover:bg-slate-50">
                            <ArrowLeft className="h-5 w-5 text-slate-600" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold text-slate-900">{bankInfo.title}</h1>
                        <p className="text-sm text-slate-500">
                            {bankInfo.subject} • Kelas {bankInfo.gradeClass} • Total <span className="font-semibold text-slate-700">{totalQuestions} Soal</span> • Akumulasi <span className="font-semibold text-blue-600">{totalPoints} Poin</span>
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {saveSuccess && (
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Tersimpan!
                        </span>
                    )}

                    <Button
                        onClick={handleSaveAllQuestions}
                        disabled={isSaving}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl px-5 py-2 gap-2 text-sm shadow-xs cursor-pointer"
                    >
                        {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan Perubahan
                    </Button>
                </div>
            </div>

            {questions.length > 0 && (
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                        <div className="flex items-center gap-2">
                            <LayoutGrid className="h-4 w-4 text-blue-600" /> Navigasi Nomor Soal:
                        </div>
                        <span className="text-[11px] text-slate-400 font-normal">Klik nomor untuk menuju/mengedit soal</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {questions.map((q, idx) => (
                            <button
                                key={q.id}
                                onClick={() => setActiveQuestionId(q.id)}
                                className={`w-8 h-8 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeQuestionId === q.id
                                    ? 'bg-blue-600 text-white shadow-xs scale-105 ring-2 ring-blue-300'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                {idx + 1}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="fixed bottom-6 right-6 z-40 bg-white/90 backdrop-blur-md border border-slate-200 shadow-xl rounded-2xl p-2 flex flex-col gap-2">
                <button onClick={() => handleAddNewQuestion('PG')} className="w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-xs cursor-pointer" title="Tambah Soal Baru">
                    <Plus className="h-5 w-5" />
                </button>
            </div>

            {questions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
                        <BookOpen className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-800 text-sm">Belum Ada Soal</h3>
                        <p className="text-xs text-slate-400 mt-1">Klik tombol di bawah untuk membuat soal baru.</p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                        <Button onClick={() => handleAddNewQuestion('PG')} size="sm" className="bg-blue-600 text-white rounded-xl text-xs font-semibold px-4 h-8 gap-1.5 cursor-pointer">
                            <Plus className="h-4 w-4" /> Tambah Soal
                        </Button>
                    </div>
                </div>
            ) : (
                <div className="space-y-5">
                    {questions.map((q, index) => {
                        const isActive = activeQuestionId === q.id;

                        return (
                            <div
                                key={q.id}
                                onClick={() => !isActive && setActiveQuestionId(q.id)}
                                className={`bg-white rounded-2xl relative border transition-all ${isActive ? 'border-blue-500 shadow-md ring-4 ring-blue-50/60' : 'border-slate-200 hover:border-slate-300 cursor-pointer'
                                    }`}
                            >
                                {isActive && <div className="absolute top-0 left-0 right-0 h-1.5 bg-blue-600 rounded-t-2xl" />}

                                {isActive ? (
                                    <div className="p-6 space-y-5">
                                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                                            <div className="flex items-center gap-2">
                                                <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center">
                                                    {index + 1}
                                                </span>
                                                <span className="text-xs font-semibold text-slate-500">Edit Soal</span>

                                                <div className="flex items-center gap-0.5 ml-2 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
                                                    <button
                                                        type="button"
                                                        disabled={index === 0}
                                                        onClick={() => handleMoveQuestion(index, 'up')}
                                                        className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                                        title="Naikkan Urutan"
                                                    >
                                                        <ArrowUp className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={index === questions.length - 1}
                                                        onClick={() => handleMoveQuestion(index, 'down')}
                                                        className="p-1 text-slate-500 hover:text-slate-800 disabled:opacity-30 cursor-pointer"
                                                        title="Turunkan Urutan"
                                                    >
                                                        <ArrowDown className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2.5">
                                                <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                                                    <span className="text-slate-500 font-medium">Tipe:</span>
                                                    <select
                                                        value={q.type}
                                                        onChange={(e) => handleTypeChange(q.id, e.target.value as QuestionType)}
                                                        className="font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                                                    >
                                                        <option value="PG">Pilihan Ganda</option>
                                                        <option value="PG_KOMPLEKS">Pilihan Ganda Kompleks</option>
                                                        <option value="ISIAN_SINGKAT">Isian Singkat</option>
                                                        <option value="TRUE_FALSE">Benar / Salah</option>
                                                        <option value="ESSAY">Essay</option>
                                                    </select>
                                                </div>

                                                <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                                                    <Gauge className="h-3.5 w-3.5 text-slate-500" />
                                                    <select
                                                        value={q.difficulty || 'SEDANG'}
                                                        onChange={(e) => handleUpdateQuestion(q.id, { difficulty: e.target.value as DifficultyLevel })}
                                                        className="font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                                                    >
                                                        <option value="MUDAH">Mudah</option>
                                                        <option value="SEDANG">Sedang</option>
                                                        <option value="SULIT">Sulit</option>
                                                    </select>
                                                </div>

                                                <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                                                    <span className="text-slate-500 font-medium">Poin:</span>
                                                    <input
                                                        type="number"
                                                        min="1"
                                                        value={q.points}
                                                        onChange={(e) => handleUpdateQuestion(q.id, { points: Number(e.target.value) })}
                                                        className="w-12 text-center font-bold bg-transparent focus:outline-none"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-1.5 bg-amber-50/40 p-4 rounded-xl border border-amber-200/80">
                                            <div className="flex items-center gap-2 text-amber-800 text-xs font-bold">
                                                <BookOpen className="h-4 w-4 text-amber-600" /> Referensi Bacaan / Teks Cerita (Opsional)
                                            </div>

                                            <div
                                                contentEditable
                                                suppressContentEditableWarning
                                                data-placeholder="Masukkan bacaan, artikel, atau kutipan cerita jika soal membutuhkan wacana..."
                                                onBlur={(e) => handleUpdateQuestion(q.id, { readingText: e.currentTarget.innerHTML })}
                                                dangerouslySetInnerHTML={{ __html: q.readingText || '' }}
                                                className="w-full min-h-[70px] p-3 text-xs bg-white border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-800 empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 empty:before:pointer-events-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
                                            />
                                        </div>

                                        <div className="space-y-0 rounded-xl border border-slate-200 overflow-hidden">
                                            <div className="flex flex-wrap items-center gap-1 bg-slate-50 px-3 py-2 border-b border-slate-200">
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('bold'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Cetak Tebal"><Bold className="h-4 w-4 text-slate-700" /></button>
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('italic'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Cetak Miring"><Italic className="h-4 w-4 text-slate-700" /></button>
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('underline'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Garis Bawah"><UnderlineIcon className="h-4 w-4 text-slate-700" /></button>
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('strikeThrough'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Coret"><Strikethrough className="h-4 w-4 text-slate-700" /></button>

                                                <div className="w-px h-4 bg-slate-300 mx-1" />

                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('insertUnorderedList'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Daftar Bullet"><List className="h-4 w-4 text-slate-700" /></button>
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('insertOrderedList'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Daftar Penomoran"><ListOrdered className="h-4 w-4 text-slate-700" /></button>

                                                <div className="w-px h-4 bg-slate-300 mx-1" />

                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('justifyLeft'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Rata Kiri"><AlignLeft className="h-4 w-4 text-slate-700" /></button>
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('justifyCenter'); }} className="p-1.5 hover:bg-slate-200 rounded cursor-pointer" title="Rata Tengah"><AlignCenter className="h-4 w-4 text-slate-700" /></button>
                                                <button type="button" onMouseDown={(e) => { e.preventDefault(); executeFormat('removeFormat'); }} className="p-1.5 hover:bg-rose-100 text-rose-600 rounded cursor-pointer" title="Hapus Format Teks"><RemoveFormatting className="h-4 w-4" /></button>

                                                <div className="w-px h-4 bg-slate-300 mx-1" />

                                                <div className="relative">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowFormulaMenu(showFormulaMenu === q.id ? null : q.id)}
                                                        className="flex items-center gap-1.5 bg-purple-50 hover:bg-purple-100 px-2.5 py-1 rounded-lg border border-purple-200 text-xs font-bold text-purple-800 cursor-pointer transition-colors"
                                                    >
                                                        <Sigma className="h-3.5 w-3.5 text-purple-700" />
                                                        <span>Sisip Rumus / Simbol</span>
                                                        <ChevronDown className="h-3 w-3" />
                                                    </button>

                                                    {showFormulaMenu === q.id && (
                                                        <div className="absolute top-full left-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 space-y-3">
                                                            <div>
                                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Dasar & Subscript</span>
                                                                <div className="flex flex-wrap gap-1">
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\frac{a}{b}$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-slate-100 hover:bg-purple-100 text-slate-800 rounded text-xs font-mono">a/b</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\sqrt{x}$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-slate-100 hover:bg-purple-100 text-slate-800 rounded text-xs font-mono">√x</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$x^2$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-slate-100 hover:bg-purple-100 text-slate-800 rounded text-xs font-mono">x²</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$x_n$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-slate-100 hover:bg-purple-100 text-slate-800 rounded text-xs font-mono">xₙ</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\pm$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-slate-100 hover:bg-purple-100 text-slate-800 rounded text-xs font-mono">±</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$180^\\circ$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-slate-100 hover:bg-purple-100 text-slate-800 rounded text-xs font-mono">° (Derajat)</button>
                                                                </div>
                                                            </div>

                                                            <div>
                                                                <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1 mb-1">
                                                                    <FlaskConical className="h-3 w-3" /> Farmasi & Kimia
                                                                </span>
                                                                <div className="flex flex-wrap gap-1">
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\text{H}_2\\text{O}$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded text-xs font-mono">H₂O</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\mu\\text{g}$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded text-xs font-mono">μg</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$^\\circ\\text{C}$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded text-xs font-mono">°C</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\rightarrow$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded text-xs font-mono">→</button>
                                                                    <button type="button" onClick={() => { insertFormulaToQuestion(q.id, '$\\text{Ca}^{2+}$'); setShowFormulaMenu(null); }} className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded text-xs font-mono">Ca²⁺</button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="w-px h-4 bg-slate-300 mx-1" />

                                                <button type="button" onClick={() => triggerImageUpload(q.id)} className="p-1.5 hover:bg-blue-100 text-blue-600 rounded flex items-center gap-1 text-xs font-semibold cursor-pointer">
                                                    <ImageIcon className="h-4 w-4" /> Gambar Soal
                                                </button>
                                            </div>

                                            <div
                                                contentEditable
                                                suppressContentEditableWarning
                                                data-placeholder="Tuliskan pertanyaan di sini..."
                                                onBlur={(e) => handleUpdateQuestion(q.id, { questionText: e.currentTarget.innerHTML })}
                                                dangerouslySetInnerHTML={{ __html: q.questionText || '' }}
                                                className="w-full min-h-[90px] p-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800 empty:before:content-[attr(data-placeholder)] empty:before:text-slate-400 empty:before:pointer-events-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                                            />
                                        </div>

                                        <div className="p-3 bg-purple-50/50 border border-purple-200 rounded-xl space-y-1">
                                            <span className="text-[11px] font-bold text-purple-700 uppercase tracking-wider flex items-center gap-1">
                                                <Sigma className="h-3.5 w-3.5" /> Live Preview Teks & Rumus Soal
                                            </span>
                                            <div
                                                className="text-sm text-slate-800 leading-relaxed font-medium [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                                                dangerouslySetInnerHTML={{ __html: renderLatexInHtml(q.questionText || 'Belum ada teks...') }}
                                            />
                                        </div>

                                        {q.image && (
                                            <div className="relative inline-block border border-slate-200 rounded-xl overflow-hidden max-w-sm">
                                                <img src={q.image} alt="Gambar Soal" className="max-h-48 object-cover rounded-xl" />
                                                <button type="button" onClick={() => handleUpdateQuestion(q.id, { image: '' })} className="absolute top-2 right-2 bg-rose-600 text-white p-1 rounded-full shadow-md cursor-pointer">
                                                    <X className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        )}

                                        {(q.type === 'PG' || q.type === 'PG_KOMPLEKS') && (
                                            <div className="space-y-3 pt-2">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                        {q.type === 'PG' ? <ListChecks className="h-4 w-4 text-blue-600" /> : <CheckSquare className="h-4 w-4 text-purple-600" />}
                                                        {q.type === 'PG' ? 'Pilihan Jawaban (Pilih 1 Kunci Jawaban Benar)' : 'Pilihan Jawaban (Centang Semua Jawaban Benar)'}
                                                    </label>
                                                    <Button type="button" onClick={() => handleAddOption(q.id)} variant="outline" size="sm" className="h-7 text-xs rounded-lg cursor-pointer">
                                                        <Plus className="h-3.5 w-3.5 mr-1" /> Tambah Opsi
                                                    </Button>
                                                </div>

                                                <div className="space-y-3">
                                                    {q.options?.map((opt, optIdx) => {
                                                        const label = String.fromCharCode(65 + optIdx);
                                                        const hasLatex = opt.text.includes('$');

                                                        return (
                                                            <div key={opt.id} className="space-y-2 bg-slate-50/80 p-3 rounded-xl border border-slate-200">
                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleToggleOptionCorrect(q.id, optIdx, q.type)}
                                                                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 transition-colors cursor-pointer ${opt.isCorrect ? 'bg-emerald-600 text-white shadow-xs' : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                                                                            }`}
                                                                        title={opt.isCorrect ? 'Kunci Jawaban' : 'Tandai sebagai Jawaban Benar'}
                                                                    >
                                                                        {opt.isCorrect ? <Check className="h-4 w-4" /> : label}
                                                                    </button>

                                                                    <input
                                                                        type="text"
                                                                        value={opt.text}
                                                                        onChange={(e) => {
                                                                            const newOpts = [...q.options!];
                                                                            newOpts[optIdx].text = e.target.value;
                                                                            handleUpdateQuestion(q.id, { options: newOpts });
                                                                        }}
                                                                        placeholder={`Teks Opsi ${label}...`}
                                                                        className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                                                                    />

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => triggerImageUpload(q.id, optIdx)}
                                                                        className={`p-1.5 rounded-lg border transition-all cursor-pointer ${opt.image ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-100'
                                                                            }`}
                                                                        title="Upload Gambar Opsi"
                                                                    >
                                                                        <ImageIcon className="h-4 w-4" />
                                                                    </button>

                                                                    {q.options && q.options.length > 2 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleDeleteOption(q.id, optIdx)}
                                                                            className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                                                            title="Hapus Opsi"
                                                                        >
                                                                            <Trash2 className="h-4 w-4" />
                                                                        </button>
                                                                    )}
                                                                </div>

                                                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pl-9 text-[11px]">
                                                                    <div className="flex flex-wrap items-center gap-1">
                                                                        <span className="text-slate-400 font-medium mr-1">Sisip cepat:</span>
                                                                        <button type="button" onClick={() => insertSymbolToOption(q.id, optIdx, '$x_2$')} className="px-1.5 py-0.5 bg-white border border-slate-200 hover:bg-purple-50 rounded font-mono text-slate-700 cursor-pointer">x₂</button>
                                                                        <button type="button" onClick={() => insertSymbolToOption(q.id, optIdx, '$x^2$')} className="px-1.5 py-0.5 bg-white border border-slate-200 hover:bg-purple-50 rounded font-mono text-slate-700 cursor-pointer">x²</button>
                                                                        <button type="button" onClick={() => insertSymbolToOption(q.id, optIdx, '$\\mu\\text{g}$')} className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 rounded font-mono text-emerald-800 cursor-pointer">μg</button>
                                                                        <button type="button" onClick={() => insertSymbolToOption(q.id, optIdx, '$^\\circ\\text{C}$')} className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 rounded font-mono text-emerald-800 cursor-pointer">°C</button>
                                                                    </div>

                                                                    {hasLatex && (
                                                                        <div className="flex items-center gap-1.5 text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-md font-medium">
                                                                            <Sigma className="h-3 w-3" />
                                                                            <span dangerouslySetInnerHTML={{ __html: renderLatexInHtml(opt.text) }} />
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {opt.image && (
                                                                    <div className="flex items-center gap-3 pl-9 pt-1">
                                                                        <div className="relative inline-block border border-slate-200 rounded-lg overflow-hidden bg-white p-1">
                                                                            <img src={opt.image} alt={`Gambar Opsi ${label}`} className="h-20 max-w-xs object-contain rounded-md" />
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleRemoveOptionImage(q.id, optIdx)}
                                                                                className="absolute top-1 right-1 bg-rose-600 text-white p-0.5 rounded-full shadow-xs cursor-pointer"
                                                                            >
                                                                                <X className="h-3 w-3" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        {q.type === 'ISIAN_SINGKAT' && (
                                            <div className="space-y-2 pt-2">
                                                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                    <KeyRound className="h-4 w-4 text-emerald-600" /> Kunci Jawaban Singkat (Pisahkan dengan koma jika alternatif lebih dari satu)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={q.shortAnswerKeys?.join(', ') || ''}
                                                    onChange={(e) => handleUpdateQuestion(q.id, { shortAnswerKeys: e.target.value.split(',').map(s => s.trim()) })}
                                                    placeholder="Contoh: 12, 12 cm, lima"
                                                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                                                />
                                            </div>
                                        )}

                                        {q.type === 'TRUE_FALSE' && (
                                            <div className="space-y-3 pt-2">
                                                <div className="flex items-center justify-between">
                                                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                        <ToggleLeft className="h-4 w-4 text-amber-600" /> Daftar Pernyataan & Kunci
                                                    </label>
                                                    <Button type="button" onClick={() => handleAddStatement(q.id)} variant="outline" size="sm" className="h-7 text-xs rounded-lg cursor-pointer">
                                                        <Plus className="h-3.5 w-3.5 mr-1" /> Tambah Pernyataan
                                                    </Button>
                                                </div>

                                                <div className="space-y-2.5">
                                                    {q.statements?.map((stmt, stmtIdx) => (
                                                        <div key={stmt.id} className="flex items-center gap-2.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                                                            <span className="text-xs font-bold text-slate-500 w-5 text-center">{stmtIdx + 1}.</span>
                                                            <input
                                                                type="text"
                                                                value={stmt.text}
                                                                onChange={(e) => {
                                                                    const updated = [...q.statements!];
                                                                    updated[stmtIdx].text = e.target.value;
                                                                    handleUpdateQuestion(q.id, { statements: updated });
                                                                }}
                                                                placeholder="Tuliskan pernyataan..."
                                                                className="flex-1 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                            />
                                                            <div className="flex items-center bg-slate-200 p-0.5 rounded-lg text-xs font-semibold shrink-0">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleUpdateStatementStatus(q.id, stmtIdx, true)}
                                                                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${stmt.isTrue ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600'}`}
                                                                >
                                                                    Benar
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleUpdateStatementStatus(q.id, stmtIdx, false)}
                                                                    className={`px-3 py-1 rounded-md transition-all cursor-pointer ${!stmt.isTrue ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600'}`}
                                                                >
                                                                    Salah
                                                                </button>
                                                            </div>
                                                            {q.statements && q.statements.length > 1 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteStatement(q.id, stmtIdx)}
                                                                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {q.type === 'ESSAY' && (
                                            <div className="space-y-1.5 pt-2">
                                                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                    <FileText className="h-4 w-4 text-indigo-600" /> Kunci Jawaban / Rubrik Penilaian
                                                </label>
                                                <textarea
                                                    rows={3}
                                                    value={q.answerKey || ''}
                                                    onChange={(e) => handleUpdateQuestion(q.id, { answerKey: e.target.value })}
                                                    placeholder="Tuliskan jawaban acuan..."
                                                    className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                        )}

                                        <div className="space-y-1.5 pt-2 bg-blue-50/40 p-4 rounded-2xl border border-blue-200/70">
                                            <label className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                                                <HelpCircle className="h-4 w-4 text-blue-600" /> Pembahasan Soal / Catatan Solusi
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={q.explanation || ''}
                                                onChange={(e) => handleUpdateQuestion(q.id, { explanation: e.target.value })}
                                                placeholder="Tuliskan pembahasan langkah demi langkah..."
                                                className="w-full p-3 text-xs bg-white border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-800"
                                            />
                                        </div>

                                        <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                                            <Button type="button" onClick={() => handleDuplicateQuestion(q)} variant="ghost" size="sm" className="text-xs gap-1 cursor-pointer">
                                                <Copy className="h-3.5 w-3.5" /> Duplikasi
                                            </Button>
                                            <Button type="button" onClick={() => handleDeleteQuestion(q.id)} variant="ghost" size="sm" className="text-rose-600 hover:bg-rose-50 text-xs gap-1 cursor-pointer">
                                                <Trash2 className="h-3.5 w-3.5" /> Hapus
                                            </Button>
                                            <Button type="button" onClick={() => setActiveQuestionId(null)} className="bg-slate-900 hover:bg-slate-800 text-white text-xs rounded-xl px-4 cursor-pointer">
                                                Selesai Edit
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="p-6 space-y-3">
                                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                                            <div className="flex items-center gap-2">
                                                <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 font-bold text-xs flex items-center justify-center">
                                                    {index + 1}
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-700 uppercase">
                                                    {q.type.replace('_', ' ')}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    {q.points} Poin
                                                </span>
                                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${q.difficulty === 'MUDAH' ? 'bg-sky-50 text-sky-700' : q.difficulty === 'SULIT' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                                                    }`}>
                                                    {q.difficulty || 'SEDANG'}
                                                </span>
                                            </div>
                                            <span className="text-xs text-slate-400">Klik untuk mengedit</span>
                                        </div>

                                        {q.readingText && (
                                            <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-200/80 text-xs text-slate-700 space-y-1">
                                                <div className="font-bold text-amber-800 flex items-center gap-1.5">
                                                    <BookOpen className="h-3.5 w-3.5 text-amber-600" /> Bacaan / Wacana:
                                                </div>
                                                <div dangerouslySetInnerHTML={{ __html: renderLatexInHtml(q.readingText) }} className="italic leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5" />
                                            </div>
                                        )}

                                        <div
                                            className="text-slate-800 text-sm font-medium leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5"
                                            dangerouslySetInnerHTML={{ __html: renderLatexInHtml(q.questionText || 'Pertanyaan kosong...') }}
                                        />

                                        {q.image && <img src={q.image} alt="Gambar Soal" className="max-h-48 rounded-xl border border-slate-200 object-contain" />}

                                        {(q.type === 'PG' || q.type === 'PG_KOMPLEKS') && q.options && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
                                                {q.options.map((opt, optIdx) => (
                                                    <div
                                                        key={opt.id}
                                                        className={`flex flex-col gap-2 p-3 rounded-xl border text-xs ${opt.isCorrect
                                                            ? 'bg-emerald-50/70 border-emerald-300 font-semibold text-emerald-900'
                                                            : 'bg-slate-50 border-slate-200 text-slate-600'
                                                            }`}
                                                    >
                                                        <div className="flex items-center gap-2.5">
                                                            <span
                                                                className={`w-5 h-5 rounded-md font-bold text-[10px] flex items-center justify-center shrink-0 ${opt.isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                                                                    }`}
                                                            >
                                                                {String.fromCharCode(65 + optIdx)}
                                                            </span>
                                                            <span
                                                                className="truncate flex-1"
                                                                dangerouslySetInnerHTML={{ __html: renderLatexInHtml(opt.text) }}
                                                            />
                                                        </div>

                                                        {opt.image && (
                                                            <img
                                                                src={opt.image}
                                                                alt={`Gambar Opsi ${String.fromCharCode(65 + optIdx)}`}
                                                                className="max-h-28 object-contain rounded-lg border border-slate-200 bg-white p-1"
                                                            />
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}