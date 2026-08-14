'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import {
    BookOpen,
    Plus,
    FileSpreadsheet,
    Upload,
    Download,
    Trash2,
    Search,
    HelpCircle,
    FileText,
    Layers,
    X,
    Loader2,
    Lock,
    ChevronDown
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface QuestionBank {
    id: string;
    title: string;
    subject: string;
    grade_level: string;
    created_at: string;
    questions?: { count: number }[];
    total_questions_count?: number;
}

interface SubjectItem {
    id: string;
    name: string;
    code?: string;
}

interface ClassItem {
    id: string;
    name: string;
    grade_level?: string | number;
    major?: string;
}

export default function BankSoalPage() {
    const supabase = createClient();
    const [banks, setBanks] = useState<QuestionBank[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    const [isOperator, setIsOperator] = useState(false);
    const [userSubject, setUserSubject] = useState<string>('');

    const [subjectsList, setSubjectsList] = useState<SubjectItem[]>([]);
    const [gradeList, setGradeList] = useState<string[]>(['Kelas X', 'Kelas XI', 'Kelas XII']);

    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [selectedBankId, setSelectedBankId] = useState<string | null>(null);

    const [newTitle, setNewTitle] = useState('');
    const [newSubject, setNewSubject] = useState('');
    const [newGrade, setNewGrade] = useState('Kelas X');

    const [excelFile, setExcelFile] = useState<File | null>(null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        const fetchUserProfile = async () => {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { data: profile } = await supabase
                        .from('profiles')
                        .select('role, mapel_id')
                        .eq('id', user.id)
                        .maybeSingle();

                    const rawRole = (profile?.role || 'GURU').toUpperCase();
                    const isOp = rawRole === 'OPERATOR' || user.email === 'citraos@sekolah.sch.id';

                    setIsOperator(isOp);

                    if (profile?.mapel_id) {
                        const { data: subjectData } = await supabase
                            .from('subjects')
                            .select('name')
                            .eq('id', profile.mapel_id)
                            .maybeSingle();

                        if (subjectData?.name) {
                            setUserSubject(subjectData.name);
                        }
                    }
                }
            } catch (err) {
                console.error('Gagal mengambil profil user:', err);
            }
        };

        fetchUserProfile();
    }, [supabase]);

    useEffect(() => {
        fetch('/api/master')
            .then((res) => res.json())
            .then((data) => {
                if (data.subjects && Array.isArray(data.subjects) && data.subjects.length > 0) {
                    setSubjectsList(data.subjects);
                    if (!userSubject) {
                        setNewSubject(data.subjects[0].name);
                    }
                }

                if (data.classes && Array.isArray(data.classes) && data.classes.length > 0) {
                    const extractedGrades = Array.from(
                        new Set(
                            data.classes.map((cls: ClassItem) => {
                                const levelRaw = cls.grade_level ?? (cls.name ? cls.name.split(' ')[0] : '');
                                const levelStr = String(levelRaw).trim();
                                if (!levelStr) return '';
                                return levelStr.startsWith('Kelas') ? levelStr : `Kelas ${levelStr}`;
                            })
                        )
                    ).filter(Boolean) as string[];

                    if (extractedGrades.length > 0) {
                        setGradeList(extractedGrades);
                        setNewGrade(extractedGrades[0]);
                    }
                }
            })
            .catch((err) => console.error('Gagal memuat master data:', err));
    }, [userSubject]);

    const fetchBanks = useCallback(async () => {
        setLoading(true);

        let query = supabase
            .from('question_banks')
            .select('*, questions(count)', { count: 'exact' });

        if (!isOperator && userSubject) {
            query = query.eq('subject', userSubject);
        }

        const { data, error } = await query.order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching banks:', error.message);
        } else if (data) {
            const formattedData = data.map((bank: any) => {
                const totalCount = bank.questions?.[0]?.count ?? 0;

                return {
                    ...bank,
                    total_questions_count: totalCount
                };
            });

            setBanks(formattedData as QuestionBank[]);
        }
        setLoading(false);
    }, [supabase, isOperator, userSubject]);

    useEffect(() => {
        fetchBanks();
    }, [fetchBanks]);

    const handleOpenCreateModal = () => {
        setNewTitle('');
        if (!isOperator && userSubject) {
            setNewSubject(userSubject);
        } else if (subjectsList.length > 0) {
            setNewSubject(subjectsList[0].name);
        }

        if (gradeList.length > 0) setNewGrade(gradeList[0]);
        setIsCreateModalOpen(true);
    };

    const handleCreateBank = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTitle.trim()) return;

        const targetSubject = (!isOperator && userSubject) ? userSubject : newSubject.trim();

        const { error } = await supabase.from('question_banks').insert([
            {
                title: newTitle.trim(),
                subject: targetSubject,
                grade_level: newGrade.trim(),
            },
        ]);

        if (!error) {
            setNewTitle('');
            setIsCreateModalOpen(false);
            fetchBanks();
        } else {
            alert('Gagal membuat bank soal: ' + error.message);
        }
    };

    const handleDownloadTemplate = () => {
        const templateData = [
            {
                'Tipe Soal (pg/essay)': 'pg',
                'Pertanyaan': 'Apa fungsi utama dari Sistem Operasi?',
                'Pilihan A': 'Menjalankan program aplikasi dan mengelola perangkat keras',
                'Pilihan B': 'Membuat dokumen presentasi saja',
                'Pilihan C': 'Menghubungkan komputer ke listrik',
                'Pilihan D': 'Mencetak dokumen secara otomatis',
                'Kunci Jawaban (A/B/C/D)': 'A',
                'Bobot Nilai': 10,
            },
            {
                'Tipe Soal (pg/essay)': 'essay',
                'Pertanyaan': 'Jelaskan perbedaan antara RAM dan ROM!',
                'Pilihan A': '',
                'Pilihan B': '',
                'Pilihan C': '',
                'Pilihan D': '',
                'Kunci Jawaban (A/B/C/D)': 'RAM bersifat volatile sedangkan ROM bersifat non-volatile',
                'Bobot Nilai': 20,
            },
        ];

        const worksheet = XLSX.utils.json_to_sheet(templateData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Template Soal');
        XLSX.writeFile(workbook, 'Template_Import_Soal_CitraOS.xlsx');
    };

    const safeString = (val: any): string => {
        if (val === null || val === undefined) return '';
        return String(val).trim();
    };

    const handleProcessImport = async () => {
        if (!excelFile || !selectedBankId) {
            alert('Pilih file Excel terlebih dahulu!');
            return;
        }

        setUploading(true);
        const reader = new FileReader();

        reader.onload = async (e) => {
            try {
                const buffer = e.target?.result as ArrayBuffer;
                if (!buffer) throw new Error('Gagal membaca data file.');

                const data = new Uint8Array(buffer);
                const workbook = XLSX.read(data, { type: 'array' });

                if (!workbook.SheetNames.length) {
                    throw new Error('Sheet Excel tidak ditemukan!');
                }

                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const jsonRows: any[] = XLSX.utils.sheet_to_json(worksheet);

                if (!jsonRows || jsonRows.length === 0) {
                    alert('File Excel kosong atau format tidak sesuai!');
                    setUploading(false);
                    return;
                }

                const questionsToInsert = jsonRows.map((row) => {
                    const rawType = safeString(row['Tipe Soal (pg/essay)']).toLowerCase();
                    const isPg = rawType === 'pg' || rawType === 'pilihan ganda';
                    const type = isPg ? 'pg' : 'essay';

                    const options = isPg
                        ? [
                            { code: 'A', text: safeString(row['Pilihan A']) },
                            { code: 'B', text: safeString(row['Pilihan B']) },
                            { code: 'C', text: safeString(row['Pilihan C']) },
                            { code: 'D', text: safeString(row['Pilihan D']) },
                        ]
                        : null;

                    const rawAnswer = safeString(row['Kunci Jawaban (A/B/C/D)']);
                    const correctAnswer = isPg ? rawAnswer.toUpperCase() : rawAnswer;
                    const parsedPoints = Number(row['Bobot Nilai']);

                    return {
                        bank_id: selectedBankId,
                        type: type,
                        question_text: safeString(row['Pertanyaan']),
                        options: options,
                        correct_answer: correctAnswer,
                        points: isNaN(parsedPoints) || parsedPoints <= 0 ? 10 : parsedPoints,
                    };
                });

                const { error } = await supabase
                    .from('questions')
                    .insert(questionsToInsert);

                if (error) throw error;

                alert(`Berhasil mengimpor ${questionsToInsert.length} butir soal!`);
                handleCloseImportModal();
                fetchBanks();
            } catch (err: any) {
                alert('Gagal mengimpor file: ' + (err.message || 'Format salah'));
            } finally {
                setUploading(false);
            }
        };

        reader.onerror = () => {
            alert('Gagal membaca file dari sistem.');
            setUploading(false);
        };

        reader.readAsArrayBuffer(excelFile);
    };

    const handleDeleteBank = async (id: string) => {
        if (!confirm('Apakah Anda yakin ingin menghapus bank soal ini beserta seluruh butir soal di dalamnya?')) return;

        const { error } = await supabase.from('question_banks').delete().eq('id', id);

        if (error) {
            alert('Gagal menghapus bank soal: ' + error.message);
        } else {
            fetchBanks();
        }
    };

    const handleCloseImportModal = () => {
        setIsImportModalOpen(false);
        setExcelFile(null);
        setSelectedBankId(null);
    };

    const filteredBanks = banks.filter(
        (b) =>
            b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            b.subject.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-6 pb-12 font-sans text-slate-800">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-2xs">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                        Bank Soal CBT
                        {!isOperator && userSubject && (
                            <span className="text-xs bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full font-semibold">
                                Mapel: {userSubject}
                            </span>
                        )}
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Kelola repositori soal Pilihan Ganda & Esai yang siap digunakan pada Paket Ujian Multi-Rombel.
                    </p>
                </div>

                <div className="flex items-center gap-2.5">
                    <Button
                        onClick={handleDownloadTemplate}
                        variant="outline"
                        className="text-xs font-semibold bg-white border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl h-9 px-3.5 shadow-2xs gap-2 cursor-pointer"
                    >
                        <Download className="h-3.5 w-3.5 text-emerald-600" />
                        Template Excel
                    </Button>

                    <Button
                        onClick={handleOpenCreateModal}
                        className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-9 px-4 shadow-2xs gap-2 cursor-pointer"
                    >
                        <Plus className="h-4 w-4" /> Bank Soal Baru
                    </Button>
                </div>
            </div>

            {/* Filter & Search */}
            <div className="flex items-center justify-between gap-3">
                <div className="relative w-full sm:w-80">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Cari judul bank soal atau mapel..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200/90 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                    />
                </div>
            </div>

            {/* List Bank Soal */}
            {loading ? (
                <div className="flex justify-center items-center py-12 text-xs text-slate-400 gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                    <span>Memuat daftar bank soal...</span>
                </div>
            ) : filteredBanks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
                        <BookOpen className="h-6 w-6" />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-800 text-sm">Belum Ada Bank Soal</h3>
                        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                            {!isOperator && userSubject
                                ? `Belum ada bank soal untuk mata pelajaran ${userSubject}.`
                                : 'Buat folder bank soal baru lalu masukkan butir soal secara manual atau impor melalui Excel.'}
                        </p>
                    </div>
                    <Button
                        onClick={handleOpenCreateModal}
                        size="sm"
                        className="bg-blue-600 text-white rounded-xl text-xs font-semibold px-4 h-8 cursor-pointer"
                    >
                        Buat Sekarang
                    </Button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredBanks.map((bank) => (
                        <div
                            key={bank.id}
                            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between space-y-4 hover:border-blue-300"
                        >
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold text-[11px] border border-blue-100">
                                        {bank.subject}
                                    </span>
                                    <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                                        {bank.grade_level}
                                    </span>
                                </div>

                                <div>
                                    <h3 className="font-bold text-slate-900 text-base leading-snug line-clamp-2" title={bank.title}>
                                        {bank.title}
                                    </h3>
                                    <p className="text-xs text-slate-400 mt-2 flex items-center gap-1.5">
                                        <Layers className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                        <span>
                                            Total: <strong className="text-slate-700 font-bold">{bank.total_questions_count ?? 0} Soal</strong>
                                        </span>
                                    </p>
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                <Link href={`/dashboard/bank-soal/${bank.id}`}>
                                    <Button
                                        size="sm"
                                        className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-8 px-3 gap-1.5 shadow-2xs cursor-pointer"
                                    >
                                        <FileText className="h-3.5 w-3.5" /> Kelola Soal
                                    </Button>
                                </Link>

                                <div className="flex items-center gap-1.5">
                                    <Button
                                        onClick={() => {
                                            setSelectedBankId(bank.id);
                                            setIsImportModalOpen(true);
                                        }}
                                        variant="outline"
                                        size="sm"
                                        className="text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200/60 hover:bg-emerald-600 hover:text-white rounded-xl h-8 px-2.5 gap-1.5 transition-all cursor-pointer"
                                    >
                                        <Upload className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">Import</span>
                                    </Button>

                                    <Button
                                        onClick={() => handleDeleteBank(bank.id)}
                                        variant="ghost"
                                        size="sm"
                                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 h-8 w-8 p-0 rounded-xl cursor-pointer"
                                        title="Hapus Bank Soal"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* MODAL 1: BUAT BANK SOAL BARU */}
            {isCreateModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="font-bold text-slate-900 text-base">Buat Bank Soal Baru</h3>
                            <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateBank} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Judul Bank Soal
                                </label>
                                <input
                                    type="text"
                                    placeholder="Contoh: Bank Soal Desain Grafis PAS"
                                    value={newTitle}
                                    onChange={(e) => setNewTitle(e.target.value)}
                                    required
                                    className="w-full px-3.5 py-2 bg-slate-50/80 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                                        Mata Pelajaran
                                        {!isOperator && userSubject && <Lock className="h-3 w-3 text-slate-400" />}
                                    </label>
                                    {!isOperator && userSubject ? (
                                        <input
                                            type="text"
                                            disabled
                                            value={userSubject}
                                            className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-600 font-semibold cursor-not-allowed"
                                        />
                                    ) : (
                                        <div className="relative">
                                            <select
                                                value={newSubject}
                                                onChange={(e) => setNewSubject(e.target.value)}
                                                required
                                                className="w-full px-3 py-2 pr-7 bg-slate-50/80 border border-slate-200 rounded-xl text-xs text-slate-800 cursor-pointer appearance-none font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                            >
                                                {subjectsList.length === 0 ? (
                                                    <option value="">Memuat mapel...</option>
                                                ) : (
                                                    subjectsList.map((subj) => (
                                                        <option key={subj.id} value={subj.name}>
                                                            {subj.name}
                                                        </option>
                                                    ))
                                                )}
                                            </select>
                                            <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Tingkat Kelas
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={newGrade}
                                            onChange={(e) => setNewGrade(e.target.value)}
                                            required
                                            className="w-full px-3 py-2 pr-7 bg-slate-50/80 border border-slate-200 rounded-xl text-xs text-slate-800 cursor-pointer appearance-none font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                        >
                                            {gradeList.map((grade) => (
                                                <option key={grade} value={grade}>
                                                    {grade}
                                                </option>
                                            ))}
                                        </select>
                                        <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    </div>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setIsCreateModalOpen(false)}
                                    className="text-xs font-medium text-slate-600 rounded-xl h-9 cursor-pointer"
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    className="text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl h-9 px-4 cursor-pointer"
                                >
                                    Simpan Bank Soal
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL 2: IMPORT SOAL VIA EXCEL */}
            {isImportModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
                                <h3 className="font-bold text-slate-900 text-base">Import Soal via Excel</h3>
                            </div>
                            <button onClick={handleCloseImportModal} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer">
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 text-[11px] text-amber-800 space-y-1">
                                <p className="font-semibold flex items-center gap-1">
                                    <HelpCircle className="h-3.5 w-3.5 shrink-0" /> Ketentuan Format File:
                                </p>
                                <p>Gunakan template resmi untuk mencegah kegagalan pembacaan baris soal.</p>
                            </div>

                            <div className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-6 text-center bg-slate-50/50 hover:bg-emerald-50/20 transition-all cursor-pointer relative">
                                <input
                                    type="file"
                                    accept=".xlsx, .xls"
                                    onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                                <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                                {excelFile ? (
                                    <p className="text-xs font-bold text-emerald-600 truncate">{excelFile.name}</p>
                                ) : (
                                    <>
                                        <p className="text-xs font-bold text-slate-700">Klik untuk memilih file Excel (.xlsx)</p>
                                        <p className="text-[10px] text-slate-400 mt-1">Maksimal ukuran file 5MB</p>
                                    </>
                                )}
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2">
                                <Button type="button" variant="ghost" onClick={handleCloseImportModal} className="text-xs font-medium text-slate-600 rounded-xl h-9 cursor-pointer">
                                    Batal
                                </Button>
                                <Button
                                    onClick={handleProcessImport}
                                    disabled={!excelFile || uploading}
                                    className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-9 px-4 gap-2 cursor-pointer"
                                >
                                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Proses Import'}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}