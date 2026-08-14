'use client';

import React, { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { KeyRound, Building, Save, ShieldAlert, Loader2, CheckCircle2 } from 'lucide-react';

export default function SettingsPage() {
    const supabase = createClient();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [schoolPin, setSchoolPin] = useState('');
    const [schoolName, setSchoolName] = useState('');
    const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Load data pengaturan saat halaman dimuat
    useEffect(() => {
        async function fetchSettings() {
            try {
                setLoading(true);

                const { data, error } = await supabase
                    .from('app_settings')
                    .select('key, value');

                if (error) throw error;

                if (data) {
                    const pinSetting = data.find((item) => item.key === 'school_pin');
                    const nameSetting = data.find((item) => item.key === 'school_name');

                    if (pinSetting) setSchoolPin(pinSetting.value);
                    if (nameSetting) setSchoolName(nameSetting.value);
                }
            } catch (err: any) {
                console.error('Gagal memuat pengaturan:', err);
                setStatusMessage({
                    type: 'error',
                    text: 'Gagal mengambil data pengaturan dari database.'
                });
            } finally {
                setLoading(false);
            }
        }

        fetchSettings();
    }, [supabase]);

    // Simpan data pengaturan baru
    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setStatusMessage(null);

        if (!schoolPin.trim()) {
            setStatusMessage({ type: 'error', text: 'Kode PIN Sekolah tidak boleh kosong.' });
            setSaving(false);
            return;
        }

        try {
            const updates = [
                { key: 'school_pin', value: schoolPin.trim(), updated_at: new Date().toISOString() },
                { key: 'school_name', value: schoolName.trim(), updated_at: new Date().toISOString() },
            ];

            const { error } = await supabase
                .from('app_settings')
                .upsert(updates, { onConflict: 'key' });

            if (error) throw error;

            setStatusMessage({
                type: 'success',
                text: 'Pengaturan sekolah dan PIN pendaftaran berhasil diperbarui!'
            });
        } catch (err: any) {
            console.error('Gagal menyimpan pengaturan:', err);
            setStatusMessage({
                type: 'error',
                text: err.message || 'Gagal menyimpan perubahan.'
            });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-6 text-slate-800">
            {/* HEADER */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
                <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <KeyRound className="h-5 w-5 text-blue-600" />
                    Pengaturan Sekolah & Akses System
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                    Kelola PIN keamanan registrasi Guru baru dan identitas instansi sekolah Anda.
                </p>
            </div>

            {/* STATUS NOTIFIKASI */}
            {statusMessage && (
                <div
                    className={`p-4 rounded-xl border text-xs font-medium flex items-center gap-2 ${statusMessage.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                >
                    {statusMessage.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                        <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                    )}
                    {statusMessage.text}
                </div>
            )}

            {/* FORM PENGATURAN */}
            <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
                <div className="space-y-4">
                    {/* PIN REGISTRASI GURU */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                            <KeyRound className="h-4 w-4 text-slate-500" />
                            Kode PIN Pendaftaran Guru
                        </label>
                        <p className="text-[11px] text-slate-500">
                            PIN ini harus dimasukkan oleh Guru baru saat melakukan registrasi akun di sistem CBT.
                        </p>
                        <input
                            type="text"
                            value={schoolPin}
                            onChange={(e) => setSchoolPin(e.target.value)}
                            placeholder="Contoh: CITRA2026"
                            className="w-full max-w-md px-3.5 py-2.5 text-xs font-mono font-bold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 uppercase"
                            required
                        />
                    </div>

                    <hr className="border-slate-100 my-4" />

                    {/* NAMA SEKOLAH */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                            <Building className="h-4 w-4 text-slate-500" />
                            Nama Sekolah / Instansi
                        </label>
                        <p className="text-[11px] text-slate-500">
                            Nama yang akan dicetak pada header kartu ujian dan lembar rekap nilai.
                        </p>
                        <input
                            type="text"
                            value={schoolName}
                            onChange={(e) => setSchoolName(e.target.value)}
                            placeholder="Contoh: SMA Negeri 1 Jakarta"
                            className="w-full max-w-md px-3.5 py-2.5 text-xs font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                        />
                    </div>
                </div>

                {/* TOMBOL SIMPAN */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                        {saving ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" /> Menyimpan...
                            </>
                        ) : (
                            <>
                                <Save className="h-4 w-4" /> Simpan Pengaturan
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
    );
}