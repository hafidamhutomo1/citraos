'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Clock, FileQuestion, PlayCircle, KeyRound, AlertCircle, Loader2 } from 'lucide-react';

// 1. Tambahkan Interface Type Safety
export interface Exam {
    id: string;
    title: string;
    subject: string;
    duration_minutes: number;
    // Hapus field 'token' dari client-side props agar tidak bocor di DevTools
}

interface StudentCbtClientProps {
    exams: Exam[];
}

export function StudentCbtClient({ exams }: StudentCbtClientProps) {
    const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
    const [tokenInput, setTokenInput] = useState('');
    const [tokenError, setTokenError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();

    const handleVerifyToken = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedExam) return;

        setIsLoading(true);
        setTokenError(null);

        try {
            // TODO: Ganti dengan Server Action atau Fetch API Route milikmu
            // Contoh: const res = await verifyExamToken(selectedExam.id, tokenInput);

            const response = await fetch('/api/cbt/verify-token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    examId: selectedExam.id,
                    token: tokenInput.trim().toUpperCase(),
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Token salah!');
            }

            // Jika sukses, redirect ke halaman pengerjaan
            router.push(`/dashboard/cbt/exam/${selectedExam.id}`);
        } catch (err: any) {
            setTokenError(err.message || 'Token salah! Silakan tanyakan kepada pengawas.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* MODAL TOKEN */}
            {selectedExam && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <Card className="w-full max-w-md shadow-2xl border-primary/20">
                        <CardHeader className="text-center">
                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-2">
                                <KeyRound className="h-6 w-6" />
                            </div>
                            <CardTitle className="text-xl font-bold">Masukkan Token Ujian</CardTitle>
                            <CardDescription>
                                Ujian: <span className="font-semibold text-foreground">{selectedExam.title}</span>
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleVerifyToken} className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        Token 6-Digit dari Pengawas
                                    </label>
                                    <Input
                                        type="text"
                                        maxLength={6}
                                        placeholder="Contoh: CEB789"
                                        value={tokenInput}
                                        disabled={isLoading}
                                        onChange={(e) => {
                                            setTokenInput(e.target.value.toUpperCase());
                                            setTokenError(null);
                                        }}
                                        className="text-center font-mono text-lg font-bold uppercase tracking-widest"
                                        autoFocus
                                    />
                                    {tokenError && (
                                        <p className="text-xs text-destructive flex items-center gap-1 font-medium mt-1">
                                            <AlertCircle className="h-3.5 w-3.5" /> {tokenError}
                                        </p>
                                    )}
                                </div>

                                <div className="flex gap-2 pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-1/2"
                                        disabled={isLoading}
                                        onClick={() => setSelectedExam(null)}
                                    >
                                        Batal
                                    </Button>
                                    <Button type="submit" className="w-1/2 bg-primary" disabled={isLoading || tokenInput.length < 6}>
                                        {isLoading ? (
                                            <span className="flex items-center gap-2">
                                                <Loader2 className="h-4 w-4 animate-spin" /> Memverifikasi...
                                            </span>
                                        ) : (
                                            'Mulai Ujian'
                                        )}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* JADWAL UJIAN AKTIF */}
            <div className="grid gap-4 md:grid-cols-2">
                {exams && exams.length > 0 ? (
                    exams.map((exam) => (
                        <Card key={exam.id} className="border-l-4 border-l-primary shadow-sm hover:shadow-md transition-shadow">
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between">
                                    <Badge variant="outline" className="text-xs">
                                        {exam.subject}
                                    </Badge>
                                    <Badge className="bg-emerald-600">Aktif</Badge>
                                </div>
                                <CardTitle className="text-lg font-bold mt-2">{exam.title}</CardTitle>
                                <CardDescription className="flex items-center gap-4 text-xs mt-1">
                                    <span className="flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5" /> {exam.duration_minutes} Menit
                                    </span>
                                    <span className="flex items-center gap-1 font-mono font-semibold text-primary">
                                        🔒 Membutuhkan Token
                                    </span>
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="pt-2">
                                <Button
                                    onClick={() => {
                                        setSelectedExam(exam);
                                        setTokenInput('');
                                        setTokenError(null);
                                    }}
                                    className="w-full gap-2 bg-primary"
                                >
                                    <PlayCircle className="h-4 w-4" /> Masukkan Token & Kerjakan
                                </Button>
                            </CardContent>
                        </Card>
                    ))
                ) : (
                    <Card className="col-span-full p-8 text-center border-dashed">
                        <CardContent className="space-y-2">
                            <FileQuestion className="mx-auto h-10 w-10 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">Belum ada ujian yang dijadwalkan.</p>
                        </CardContent>
                    </Card>
                )}
            </div>
        </div>
    );
}