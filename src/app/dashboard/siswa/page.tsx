'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
    Users,
    UserPlus,
    Upload,
    FileSpreadsheet,
    Printer,
    Search,
    Trash2,
    Edit3,
    CheckCircle2,
    XCircle,
    Download,
    Filter,
    X,
    UserCheck,
    Loader2,
    Camera,
    GraduationCap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

export interface Student {
    id: string;
    nisn: string;
    name: string;
    classId?: string;
    classGroup: string;
    gender: 'L' | 'P';
    phoneNumber?: string;
    avatarUrl?: string;
    status: 'AKTIF' | 'NONAKTIF';
}

export interface ClassItem {
    id: string;
    name: string;
    grade_level?: string;
    major?: string;
}

// Helper untuk memuat pustaka XLSX (SheetJS) secara aman di browser
const getXLSX = async () => {
    try {
        return await import('xlsx');
    } catch {
        if (typeof window !== 'undefined' && (window as any).XLSX) {
            return (window as any).XLSX;
        }
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
            script.onload = () => resolve((window as any).XLSX);
            script.onerror = () => reject(new Error('Gagal memuat pustaka pembaca Excel.'));
            document.head.appendChild(script);
        });
    }
};

// Inisialisasi Supabase Client
const supabase = createClient();

export default function StudentManagementPage() {
    // --- STATES ---
    const [classList, setClassList] = useState<ClassItem[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isSaving, setIsSaving] = useState<boolean>(false);

    const [searchQuery, setSearchQuery] = useState('');
    const [selectedClass, setSelectedClass] = useState('ALL');
    const [selectedStatus, setSelectedStatus] = useState('ALL');

    // Modals
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<Student | null>(null);

    // Form Single Student
    const [formData, setFormData] = useState({
        nisn: '',
        name: '',
        classId: '',
        classGroup: '',
        gender: 'L' as 'L' | 'P',
        phoneNumber: '',
    });

    // Avatar State
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string>('');

    const fileInputRef = useRef<HTMLInputElement>(null);

    // 1. FETCH DATA SISWA & KELAS DARI SUPABASE
    const loadData = async () => {
        setIsLoading(true);
        try {
            // Fetch Classes
            const { data: classesData, error: classErr } = await supabase
                .from('classes')
                .select('*')
                .order('name', { ascending: true });

            if (classErr) {
                console.error('Error fetching classes:', classErr.message);
            } else if (classesData) {
                setClassList(classesData);
            }

            // Fetch Student Profiles
            const { data: profilesData, error: profErr } = await supabase
                .from('profiles')
                .select('*, classes!left(id, name)')
                .eq('role', 'SISWA')
                .order('full_name', { ascending: true });

            if (profErr) {
                console.error('Error fetching profiles:', profErr.message, profErr.details);
                alert(`Gagal mengambil data siswa: ${profErr.message}`);
                return;
            }

            if (profilesData) {
                const mapped: Student[] = profilesData.map((p: any) => ({
                    id: p.id,
                    nisn: p.nisn_nip || '-',
                    name: p.full_name || p.name || 'Tanpa Nama',
                    classId: p.class_id || '',
                    classGroup: p.classes?.name || 'Tanpa Kelas',
                    gender: p.gender === 'P' ? 'P' : 'L',
                    phoneNumber: p.phone_number || p.phone || '',
                    avatarUrl: p.avatar_url || '',
                    status: p.is_active === false ? 'NONAKTIF' : 'AKTIF',
                }));
                setStudents(mapped);
            }
        } catch (err: any) {
            console.error('Gagal memuat data dari Supabase:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    // Cleanup URL preview avatar saat komponen unmount/berubah
    useEffect(() => {
        return () => {
            if (avatarPreview && avatarPreview.startsWith('blob:')) {
                URL.revokeObjectURL(avatarPreview);
            }
        };
    }, [avatarPreview]);

    // Handle Upload Gambar Avatar ke Supabase Storage
    const uploadAvatarToSupabase = async (file: File, nisn: string): Promise<string | null> => {
        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${nisn}_${Date.now()}.${fileExt}`;
            const filePath = `students/${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('avatars')
                .upload(filePath, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
            return data.publicUrl;
        } catch (err: any) {
            console.error('Gagal upload avatar:', err.message);
            alert(`Peringatan Upload Foto: ${err.message}. Pastikan bucket 'avatars' telah diset Public di Supabase.`);
            return null;
        }
    };

    // Preview File Foto
    const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setAvatarFile(file);
            setAvatarPreview(URL.createObjectURL(file));
        }
    };

    // Reset Form Modal
    const openAddModal = () => {
        setEditingStudent(null);
        setAvatarFile(null);
        setAvatarPreview('');
        const defaultClass = classList[0];
        setFormData({
            nisn: '',
            name: '',
            classId: defaultClass?.id || '',
            classGroup: defaultClass?.name || '',
            gender: 'L',
            phoneNumber: '',
        });
        setIsAddModalOpen(true);
    };

    const openEditModal = (student: Student) => {
        setEditingStudent(student);
        setAvatarFile(null);
        setAvatarPreview(student.avatarUrl || '');
        setFormData({
            nisn: student.nisn,
            name: student.name,
            classId: student.classId || '',
            classGroup: student.classGroup,
            gender: student.gender,
            phoneNumber: student.phoneNumber || '',
        });
        setIsAddModalOpen(true);
    };

    // 2. SIMPAN / UPDATE SISWA KE SUPABASE
    const handleSaveStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.nisn || !formData.name) {
            alert('Mohon lengkapi NIS/NISN dan Nama Lengkap!');
            return;
        }

        setIsSaving(true);
        try {
            let finalAvatarUrl = editingStudent?.avatarUrl || null;

            if (avatarFile) {
                const uploadedUrl = await uploadAvatarToSupabase(avatarFile, formData.nisn);
                if (uploadedUrl) {
                    finalAvatarUrl = uploadedUrl;
                }
            }

            const selectedClsObj = classList.find(c => c.id === formData.classId || c.name === formData.classGroup);
            const autoUsername = formData.nisn.replace(/\s+/g, '').toLowerCase();

            const payload = {
                full_name: formData.name,
                nisn_nip: formData.nisn,
                class_id: selectedClsObj?.id || null,
                gender: formData.gender,
                username: autoUsername,
                phone_number: formData.phoneNumber || null,
                avatar_url: finalAvatarUrl,
                updated_at: new Date().toISOString()
            };

            if (editingStudent) {
                const { error } = await supabase
                    .from('profiles')
                    .update(payload)
                    .eq('id', editingStudent.id);

                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('profiles')
                    .insert({
                        ...payload,
                        role: 'SISWA',
                        is_active: true
                    });

                if (error) throw error;
            }

            await loadData();
            setIsAddModalOpen(false);
        } catch (err: any) {
            alert(`Gagal menyimpan data: ${err.message || err}`);
        } finally {
            setIsSaving(false);
        }
    };

    // 3. TOGGLE STATUS AKTIF / NONAKTIF
    const handleToggleStatus = async (student: Student) => {
        const newStatus = student.status !== 'AKTIF';
        try {
            const { error } = await supabase
                .from('profiles')
                .update({ is_active: newStatus })
                .eq('id', student.id);

            if (error) throw error;
            setStudents(prev => prev.map(s => s.id === student.id ? { ...s, status: newStatus ? 'AKTIF' : 'NONAKTIF' } : s));
        } catch (err: any) {
            alert(`Gagal mengubah status: ${err.message}`);
        }
    };

    // 4. DELETE SISWA
    const handleDeleteStudent = async (id: string) => {
        if (!confirm('Apakah Anda yakin ingin menghapus data siswa ini?')) return;
        try {
            const { error } = await supabase.from('profiles').delete().eq('id', id);
            if (error) throw error;
            setStudents(prev => prev.filter(s => s.id !== id));
        } catch (err: any) {
            alert(`Gagal menghapus siswa: ${err.message}`);
        }
    };

    // 5. DOWNLOAD TEMPLATE EXCEL (Menggunakan XLSX Native dengan Lebar Kolom Presisi)
    const handleDownloadTemplate = async () => {
        try {
            const XLSX = await getXLSX();

            // Struktur data Excel persis seperti template asli
            const wsData = [
                ['DATA PESERTA UJIAN SEKOLAH (CBT)', '', '', '', '', ''],
                ['TAHUN PELAJARAN 2025 / 2026', '', '', '', '', ''],
                ['', '', '', '', '', ''],
                ['No', 'Nama Siswa', 'L/P', 'NISN / NIS', 'Kelas', 'No. Telepon / WA'],
                ['1', 'Ahmad Fauzi', 'L', '0051234001', 'X DKV 1', '081234567890']
            ];

            const ws = XLSX.utils.aoa_to_sheet(wsData);

            // Merge Judul (A1:F1 dan A2:F2)
            ws['!merges'] = [
                { s: { r: 0, c: 0 }, e: { r: 0, c: 5 } },
                { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }
            ];

            // Mengunci Lebar Kolom agar tidak berubah-ubah
            ws['!cols'] = [
                { wch: 6 },   // No (width: 40px)
                { wch: 32 },  // Nama Siswa (width: 220px)
                { wch: 8 },   // L/P (width: 60px)
                { wch: 20 },  // NISN / NIS (width: 140px)
                { wch: 16 },  // Kelas (width: 120px)
                { wch: 20 }   // No. Telepon / WA (width: 140px)
            ];

            // Set Format Teks untuk NISN & Telepon agar 0 di depan tidak hilang
            if (ws['D5']) ws['D5'].z = '@';
            if (ws['F5']) ws['F5'].z = '@';

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');

            // Download file asli .xlsx
            XLSX.writeFile(wb, 'template_import_siswa_cbt.xlsx');
        } catch (err: any) {
            console.error('Gagal membuat template XLSX:', err);
            alert('Gagal mengunduh template Excel. Silakan coba lagi.');
        }
    };

    // 6. UPLOAD & PARSE FILE EXCEL ATAU CSV (Mendukung Semua Format Excel)
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            setIsSaving(true);
            const XLSX = await getXLSX();
            const dataBuffer = await file.arrayBuffer();

            // Membaca file binary Excel (.xlsx, .xls, .csv, dll)
            const workbook = XLSX.read(dataBuffer, { type: 'array', raw: false });
            if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
                throw new Error('File excel tidak memiliki worksheet valid.');
            }

            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];

            // Konversi sheet ke array 2D
            const rawRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][];

            if (!rawRows || rawRows.length === 0) {
                alert('File kosong atau tidak dapat dibaca.');
                setIsSaving(false);
                return;
            }

            // Deteksi baris Header secara fleksibel
            let headerRowIndex = -1;
            let colMap = { name: -1, nisn: -1, gender: -1, className: -1, phone: -1 };

            for (let i = 0; i < rawRows.length; i++) {
                const row = rawRows[i].map((cell: any) => String(cell ?? '').trim().toLowerCase());

                const hasNama = row.some((cell: string) => cell.includes('nama'));
                const hasNisn = row.some((cell: string) => cell.includes('nisn') || cell.includes('nis'));

                if (hasNama || hasNisn) {
                    headerRowIndex = i;
                    row.forEach((cell: string, colIdx: number) => {
                        if (cell.includes('nama')) colMap.name = colIdx;
                        else if (cell.includes('nisn') || cell.includes('nis')) colMap.nisn = colIdx;
                        else if (cell.includes('l/p') || cell.includes('jk') || cell.includes('kelamin') || cell.includes('gender')) colMap.gender = colIdx;
                        else if (cell.includes('kelas') || cell.includes('rombel')) colMap.className = colIdx;
                        else if (cell.includes('telepon') || cell.includes('wa') || cell.includes('hp') || cell.includes('phone')) colMap.phone = colIdx;
                    });
                    break;
                }
            }

            // Fallback indeks posisi kolom default jika header tidak terdeteksi
            if (colMap.name === -1) colMap.name = 1;
            if (colMap.gender === -1) colMap.gender = 2;
            if (colMap.nisn === -1) colMap.nisn = 3;
            if (colMap.className === -1) colMap.className = 4;
            if (colMap.phone === -1) colMap.phone = 5;

            const startIndex = headerRowIndex >= 0 ? headerRowIndex + 1 : 0;
            const rowsToInsert = [];

            for (let i = startIndex; i < rawRows.length; i++) {
                const row = rawRows[i];
                if (!row || !Array.isArray(row)) continue;

                const nameVal = String(row[colMap.name] ?? '').trim();
                const nisnVal = String(row[colMap.nisn] ?? '').trim().replace(/^'/, '');
                const genderVal = String(row[colMap.gender] ?? '').trim().toUpperCase();
                const classVal = String(row[colMap.className] ?? '').trim();
                const phoneVal = String(row[colMap.phone] ?? '').trim().replace(/^'/, '');

                // Validasi data: nama dan nisn harus terisi
                if (!nameVal || !nisnVal) continue;
                if (nameVal.toLowerCase() === 'nama siswa' || nameVal.toLowerCase() === 'nama') continue;
                if (nisnVal.toLowerCase().includes('nisn') || nisnVal.toLowerCase().includes('nis')) continue;

                const matchedClass = classList.find(c =>
                    c.name.toLowerCase().trim() === classVal.toLowerCase() ||
                    (c.major && `${c.name} ${c.major}`.toLowerCase().trim() === classVal.toLowerCase())
                );

                rowsToInsert.push({
                    full_name: nameVal,
                    nisn_nip: nisnVal,
                    role: 'SISWA',
                    class_id: matchedClass?.id || null,
                    gender: genderVal === 'P' ? 'P' : 'L',
                    username: nisnVal.replace(/\s+/g, '').toLowerCase(),
                    phone_number: phoneVal || null,
                    avatar_url: null,
                    is_active: true
                });
            }

            if (rowsToInsert.length > 0) {
                const { error } = await supabase.from('profiles').insert(rowsToInsert);
                if (error) {
                    alert(`Gagal import data: ${error.message}`);
                } else {
                    alert(`Berhasil meng-import ${rowsToInsert.length} data siswa!`);
                    setIsImportModalOpen(false);
                    loadData();
                }
            } else {
                alert('Tidak ada data siswa valid yang ditemukan di file. Pastikan kolom Nama dan NISN terisi dengan benar.');
            }
        } catch (err: any) {
            console.error('Error uploading/parsing excel:', err);
            alert(`Gagal memproses file Excel: ${err.message || err}`);
        } finally {
            setIsSaving(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    // Filter Logic
    const filteredStudents = useMemo(() => {
        return students.filter((s) => {
            const matchSearch =
                s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                s.nisn.includes(searchQuery) ||
                (s.phoneNumber && s.phoneNumber.includes(searchQuery));
            const matchClass = selectedClass === 'ALL' || s.classGroup === selectedClass;
            const matchStatus = selectedStatus === 'ALL' || s.status === selectedStatus;
            return matchSearch && matchClass && matchStatus;
        });
    }, [students, searchQuery, selectedClass, selectedStatus]);

    const activeCount = useMemo(() => students.filter((s) => s.status === 'AKTIF').length, [students]);

    return (
        <div className="p-3 sm:p-5 md:p-8 max-w-7xl mx-auto space-y-4 sm:space-y-6 pb-24">

            {/* CSS KHUSUS CETAK KARTU UJIAN */}
            <style>{`
                @media print {
                    body * {
                        visibility: hidden !important;
                    }
                    #printable-cards, #printable-cards * {
                        visibility: visible !important;
                    }
                    #printable-cards {
                        position: absolute !important;
                        left: 0 !important;
                        top: 0 !important;
                        width: 100% !important;
                        display: grid !important;
                        grid-template-columns: repeat(2, 1fr) !important;
                        gap: 12px !important;
                        padding: 10px !important;
                        box-sizing: border-box !important;
                    }
                    .card-item {
                        break-inside: avoid !important;
                        page-break-inside: avoid !important;
                    }
                }
            `}</style>

            {/* HEADER */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs">
                <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Manajemen Data Siswa</h1>
                    <p className="text-xs md:text-sm text-slate-500 mt-1">
                        Kelola data peserta ujian, kelas, foto profil, dan cetak kartu peserta ujian.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
                    <Button
                        onClick={() => setIsImportModalOpen(true)}
                        variant="outline"
                        className="w-full sm:w-auto text-xs font-semibold rounded-xl px-4 py-2 flex items-center justify-center gap-2 border-slate-200 hover:bg-slate-50 cursor-pointer"
                    >
                        <Upload className="h-4 w-4 text-slate-600" /> Import Excel
                    </Button>

                    <Button
                        onClick={() => window.print()}
                        variant="outline"
                        className="w-full sm:w-auto text-xs font-semibold rounded-xl px-4 py-2 flex items-center justify-center gap-2 border-slate-200 hover:bg-slate-50 cursor-pointer"
                    >
                        <Printer className="h-4 w-4 text-slate-600" /> Cetak Kartu Ujian
                    </Button>

                    <Button
                        onClick={openAddModal}
                        className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl px-4 py-2 flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                    >
                        <UserPlus className="h-4 w-4" /> Tambah Siswa
                    </Button>
                </div>
            </div>

            {/* METRICS */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <Users className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                    <div>
                        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Total Peserta</p>
                        <h3 className="text-xl sm:text-2xl font-bold text-slate-900">{students.length}</h3>
                    </div>
                </div>

                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <UserCheck className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                    <div>
                        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Siswa Aktif</p>
                        <h3 className="text-xl sm:text-2xl font-bold text-emerald-600">{activeCount}</h3>
                    </div>
                </div>

                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                        <XCircle className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                    <div>
                        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Nonaktif</p>
                        <h3 className="text-xl sm:text-2xl font-bold text-rose-600">{students.length - activeCount}</h3>
                    </div>
                </div>

                <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-3 sm:gap-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                        <GraduationCap className="h-5 w-5 sm:h-6 sm:w-6" />
                    </div>
                    <div>
                        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">Total Rombel</p>
                        <h3 className="text-xl sm:text-2xl font-bold text-purple-600">{classList.length} Kelas</h3>
                    </div>
                </div>
            </div>

            {/* MAIN DATA AREA */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs space-y-4 p-4 sm:p-5">
                {/* SEARCH & FILTERS */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="relative w-full sm:w-80">
                        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari nama, NISN / NIS..."
                            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs w-full sm:w-auto">
                            <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span className="text-slate-500 font-medium shrink-0">Kelas:</span>
                            <select
                                value={selectedClass}
                                onChange={(e) => setSelectedClass(e.target.value)}
                                className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer w-full"
                            >
                                <option value="ALL">Semua Kelas ({classList.length} Rombel)</option>
                                {classList.map((cls) => (
                                    <option key={cls.id} value={cls.name}>
                                        {cls.name} {cls.major ? `(${cls.major})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs w-full sm:w-auto">
                            <span className="text-slate-500 font-medium shrink-0">Status:</span>
                            <select
                                value={selectedStatus}
                                onChange={(e) => setSelectedStatus(e.target.value)}
                                className="bg-transparent font-semibold text-slate-700 focus:outline-none cursor-pointer w-full"
                            >
                                <option value="ALL">Semua Status</option>
                                <option value="AKTIF">Aktif</option>
                                <option value="NONAKTIF">Nonaktif</option>
                            </select>
                        </div>
                    </div>
                </div>

                {/* 1. TAMPILAN KARTU UNTUK MOBILE (Layar HP < 768px) */}
                <div className="block md:hidden space-y-3">
                    {isLoading ? (
                        <div className="text-center py-10 text-slate-400">
                            <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
                            Memuat data siswa...
                        </div>
                    ) : filteredStudents.length === 0 ? (
                        <div className="text-center py-8 text-slate-400 font-medium text-xs">
                            Data siswa tidak ditemukan.
                        </div>
                    ) : (
                        filteredStudents.map((student) => (
                            <div key={`mobile-${student.id}`} className="bg-slate-50/50 p-3.5 rounded-xl border border-slate-200 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        {student.avatarUrl ? (
                                            <img
                                                src={student.avatarUrl}
                                                alt={student.name}
                                                className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                                            />
                                        ) : (
                                            <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200 shrink-0">
                                                {student.name ? student.name.charAt(0).toUpperCase() : 'S'}
                                            </div>
                                        )}
                                        <div>
                                            <h4 className="font-bold text-slate-900 text-xs">{student.name}</h4>
                                            <p className="text-[11px] text-slate-500 font-mono">NIS/NISN: {student.nisn}</p>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => handleToggleStatus(student)}
                                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all shrink-0 ${student.status === 'AKTIF'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                                            }`}
                                    >
                                        {student.status === 'AKTIF' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                                        {student.status}
                                    </button>
                                </div>

                                <div className="grid grid-cols-2 gap-2 text-xs bg-white p-2.5 rounded-lg border border-slate-200/80">
                                    <div>
                                        <span className="text-slate-400 block text-[10px] font-medium">Kelas / JK</span>
                                        <span className="font-bold text-slate-700">{student.classGroup} ({student.gender})</span>
                                    </div>
                                    <div>
                                        <span className="text-slate-400 block text-[10px] font-medium">No. WA</span>
                                        <span className="font-mono text-slate-700">{student.phoneNumber || '-'}</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-1.5 pt-1">
                                    <button
                                        onClick={() => openEditModal(student)}
                                        className="px-2.5 py-1 text-[11px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg flex items-center gap-1 cursor-pointer"
                                    >
                                        <Edit3 className="h-3 w-3" /> Edit
                                    </button>
                                    <button
                                        onClick={() => handleDeleteStudent(student.id)}
                                        className="px-2.5 py-1 text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center gap-1 cursor-pointer"
                                    >
                                        <Trash2 className="h-3 w-3" /> Hapus
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* 2. TAMPILAN TABEL UNTUK DESKTOP (Layar > 768px) */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                        <thead>
                            <tr className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                                <th className="p-3">NO</th>
                                <th className="p-3">NAMA SISWA</th>
                                <th className="p-3">NIS / NISN</th>
                                <th className="p-3">KELAS</th>
                                <th className="p-3 text-center">JK</th>
                                <th className="p-3">NO. TELEPON / WA</th>
                                <th className="p-3 text-center">STATUS</th>
                                <th className="p-3 text-right">AKSI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-12 text-slate-400">
                                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
                                        Memuat data siswa dari Supabase...
                                    </td>
                                </tr>
                            ) : filteredStudents.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="text-center py-8 text-slate-400 font-medium">
                                        Data siswa tidak ditemukan.
                                    </td>
                                </tr>
                            ) : (
                                filteredStudents.map((student, index) => (
                                    <tr key={student.id} className="hover:bg-slate-50/80 transition-colors text-slate-700">
                                        <td className="p-3 font-semibold text-slate-400">{index + 1}</td>

                                        {/* AVATAR + NAMA */}
                                        <td className="p-3">
                                            <div className="flex items-center gap-2.5">
                                                {student.avatarUrl ? (
                                                    <img
                                                        src={student.avatarUrl}
                                                        alt={student.name}
                                                        className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200 shrink-0">
                                                        {student.name ? student.name.charAt(0).toUpperCase() : 'S'}
                                                    </div>
                                                )}
                                                <span className="font-bold text-slate-900">{student.name}</span>
                                            </div>
                                        </td>

                                        <td className="p-3 font-mono font-medium text-slate-600">{student.nisn}</td>
                                        <td className="p-3 font-medium">{student.classGroup}</td>
                                        <td className="p-3 text-center font-bold">
                                            <span className={`px-2 py-0.5 rounded-md text-[10px] ${student.gender === 'L' ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-700'}`}>
                                                {student.gender}
                                            </span>
                                        </td>
                                        <td className="p-3 font-mono text-slate-600">{student.phoneNumber || '-'}</td>
                                        <td className="p-3 text-center">
                                            <button
                                                onClick={() => handleToggleStatus(student)}
                                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition-all ${student.status === 'AKTIF'
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                                    : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                                                    }`}
                                            >
                                                {student.status === 'AKTIF' ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                                                {student.status}
                                            </button>
                                        </td>
                                        <td className="p-3 text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <button
                                                    onClick={() => openEditModal(student)}
                                                    className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                                    title="Edit Data"
                                                >
                                                    <Edit3 className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteStudent(student.id)}
                                                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                                    title="Hapus Siswa"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* AREA KHUSUS CETAK KARTU PESERTA UJIAN (TANPA FOTO - RINGKAS & RAPI) */}
            <div id="printable-cards" className="hidden">
                {filteredStudents.map((s) => (
                    <div
                        key={`print-${s.id}`}
                        className="card-item border-2 border-slate-900 p-3.5 rounded-xl font-sans text-slate-900 bg-white flex flex-col justify-between h-[5.2cm] box-border"
                    >
                        <div>
                            {/* HEADER KARTU */}
                            <div className="flex items-center justify-between border-b-2 border-slate-900 pb-1.5 mb-2.5">
                                <div>
                                    <h4 className="font-extrabold text-[11px] tracking-tight uppercase text-slate-900 leading-none">
                                        KARTU PESERTA UJIAN CBT
                                    </h4>
                                    <p className="text-[8.5px] font-semibold text-slate-500 mt-0.5">
                                        CitraOS - CBT Exam System
                                    </p>
                                </div>
                                <span className="text-[10px] font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-300 shrink-0 text-slate-800">
                                    {s.classGroup}
                                </span>
                            </div>

                            {/* DETAIL UTAMA SISWA (NAMA, NISN, KELAS) */}
                            <div className="space-y-1.5 text-[11px] mt-1">
                                <div className="grid grid-cols-[70px_auto_1fr] gap-x-1.5 items-center">
                                    <span className="font-semibold text-slate-600">Nama Siswa</span>
                                    <span className="text-slate-400">:</span>
                                    <span className="font-bold text-slate-900 truncate">{s.name}</span>
                                </div>

                                <div className="grid grid-cols-[70px_auto_1fr] gap-x-1.5 items-center">
                                    <span className="font-semibold text-slate-600">NIS / NISN</span>
                                    <span className="text-slate-400">:</span>
                                    <span className="font-mono font-bold text-blue-900 truncate">{s.nisn}</span>
                                </div>

                                <div className="grid grid-cols-[70px_auto_1fr] gap-x-1.5 items-center">
                                    <span className="font-semibold text-slate-600">Kelas</span>
                                    <span className="text-slate-400">:</span>
                                    <span className="font-semibold text-slate-800 truncate">{s.classGroup}</span>
                                </div>
                            </div>
                        </div>

                        {/* FOOTER PETUNJUK KERJA */}
                        <div className="border-t border-slate-200 pt-1.5 mt-2">
                            <p className="text-[8.5px] text-slate-500 italic leading-tight">
                                *Masuk ke portal ujian (/exam) menggunakan NIS, Nama, dan Kelas. Token ujian diberikan langsung oleh pengawas.
                            </p>
                        </div>
                    </div>
                ))}
            </div>

            {/* MODAL INPUT / EDIT SISWA */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-150">

                        {/* HEADER */}
                        <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/80 shrink-0">
                            <h3 className="font-bold text-slate-900 text-sm">
                                {editingStudent ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
                            </h3>
                            <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* FORM BODY + FOOTER */}
                        <form onSubmit={handleSaveStudent} className="flex flex-col flex-1 overflow-hidden">

                            {/* AREA ISIAN FORM */}
                            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">

                                {/* INPUT FOTO PROFIL */}
                                <div>
                                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                                        Foto Profil / Pasfoto <span className="text-slate-400 font-normal">(Opsional)</span>
                                    </label>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                                            {avatarPreview ? (
                                                <img src={avatarPreview} alt="Preview" className="w-full h-full object-cover" />
                                            ) : (
                                                <Camera className="h-4 w-4 text-slate-400" />
                                            )}
                                        </div>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleAvatarFileChange}
                                            className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer w-full"
                                        />
                                    </div>
                                </div>

                                {/* BARIS 1: NIS & NO WA */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700 block mb-1">NIS / NISN</label>
                                        <input
                                            type="text"
                                            value={formData.nisn}
                                            onChange={(e) => setFormData({ ...formData, nisn: e.target.value })}
                                            placeholder="Contoh: 0051234099"
                                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="text-xs font-semibold text-slate-700 block mb-1">
                                            No. WhatsApp <span className="text-slate-400 font-normal">(Opsional)</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.phoneNumber}
                                            onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                                            placeholder="081234567890"
                                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                                        />
                                    </div>
                                </div>

                                {/* NAMA LENGKAP */}
                                <div>
                                    <label className="text-xs font-semibold text-slate-700 block mb-1">Nama Lengkap Siswa</label>
                                    <input
                                        type="text"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="Nama sesuai ijazah / daftar hadir..."
                                        className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        required
                                    />
                                </div>

                                {/* BARIS 2: KELAS & JK */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-xs font-semibold text-slate-700 block mb-1">Kelas</label>
                                        <select
                                            value={formData.classId}
                                            onChange={(e) => {
                                                const selCls = classList.find(c => c.id === e.target.value);
                                                setFormData({
                                                    ...formData,
                                                    classId: e.target.value,
                                                    classGroup: selCls?.name || ''
                                                });
                                            }}
                                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none cursor-pointer"
                                        >
                                            {classList.length === 0 ? (
                                                <option value="">Memuat kelas...</option>
                                            ) : (
                                                classList.map((cls) => (
                                                    <option key={cls.id} value={cls.id}>
                                                        {cls.name} {cls.major ? `(${cls.major})` : ''}
                                                    </option>
                                                ))
                                            )}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-xs font-semibold text-slate-700 block mb-1">Jenis Kelamin</label>
                                        <select
                                            value={formData.gender}
                                            onChange={(e) => setFormData({ ...formData, gender: e.target.value as 'L' | 'P' })}
                                            className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none cursor-pointer"
                                        >
                                            <option value="L">Laki-Laki (L)</option>
                                            <option value="P">Perempuan (P)</option>
                                        </select>
                                    </div>
                                </div>
                            </div>

                            {/* FOOTER */}
                            <div className="p-3.5 px-5 border-t border-slate-100 bg-slate-50/80 backdrop-blur-xs flex items-center justify-end gap-2 shrink-0">
                                <Button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    variant="ghost"
                                    className="text-xs font-semibold rounded-xl cursor-pointer"
                                >
                                    Batal
                                </Button>
                                <Button disabled={isSaving} type="submit" className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl px-5 cursor-pointer">
                                    {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Simpan Data'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL IMPORT EXCEL / CSV */}
            {isImportModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-150">
                        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50">
                            <h3 className="font-bold text-slate-900 text-xs sm:text-sm flex items-center gap-2">
                                <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Import Data Siswa dari Excel
                            </h3>
                            <button onClick={() => setIsImportModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5">
                            <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2">
                                <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                                    <Download className="h-3.5 w-3.5" /> Unduh Template Excel
                                </h4>
                                <p className="text-[11px] text-emerald-800 leading-relaxed">
                                    Unduh template Excel resmi untuk mengunggah data siswa (Nama, L/P, NISN/NIS, Kelas, dan No. WA).
                                </p>
                                <button
                                    type="button"
                                    onClick={handleDownloadTemplate}
                                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 underline pt-1 cursor-pointer hover:text-emerald-900"
                                >
                                    Download Template Excel (.XLSX)
                                </button>
                            </div>

                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50/30 p-6 sm:p-8 rounded-2xl text-center cursor-pointer transition-colors space-y-2"
                            >
                                <Upload className="h-8 w-8 text-slate-400 mx-auto" />
                                <div className="text-xs font-semibold text-slate-700">
                                    Klik di sini untuk memilih file <span className="text-blue-600">.xlsx / .xls / .csv</span>
                                </div>
                                <p className="text-[10px] text-slate-400">Pilih file template yang telah diisi data siswa</p>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileUpload}
                                    accept=".xlsx,.xls,.csv,.xlsm,.xlsb"
                                    className="hidden"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <Button
                                    type="button"
                                    onClick={() => setIsImportModalOpen(false)}
                                    variant="ghost"
                                    className="text-xs font-semibold rounded-xl cursor-pointer"
                                >
                                    Batal
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}