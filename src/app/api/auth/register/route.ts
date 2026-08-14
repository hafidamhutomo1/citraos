import { NextResponse } from 'next/server';

export async function POST(req: Request) {
    try {
        const { pin } = await req.json();

        // PIN diambil dari .env.local (SCHOOL_PIN)
        const VALID_PIN = process.env.SCHOOL_PIN || 'CITRA2026';

        if (!pin || pin.trim().toUpperCase() !== VALID_PIN.toUpperCase()) {
            return NextResponse.json(
                { success: false, message: 'Kode PIN Sekolah tidak valid. Silakan hubungi Admin Sekolah.' },
                { status: 400 }
            );
        }

        return NextResponse.json({ success: true, message: 'PIN Valid' });
    } catch (error) {
        return NextResponse.json(
            { success: false, message: 'Terjadi kesalahan pada verifikasi server.' },
            { status: 500 }
        );
    }
}