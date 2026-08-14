import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
    let supabaseResponse = NextResponse.next({
        request,
    });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    );
                    supabaseResponse = NextResponse.next({
                        request,
                    });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    );
                },
            },
        }
    );

    // 1. Dapatkan informasi akun yang sedang aktif
    const {
        data: { user },
    } = await supabase.auth.getUser();

    const { pathname } = request.nextUrl;

    // Tentukan pola URL
    const isAuthPage = pathname.startsWith('/login') || pathname.startsWith('/register');
    const isDashboardPage = pathname.startsWith('/dashboard');
    const isOperatorOnlyPage = pathname.startsWith('/dashboard/settings');

    // SCENARIO 1: Pengguna BELUM Login mencoba mengakses Dashboard
    if (!user && isDashboardPage) {
        const url = request.nextUrl.clone();
        url.pathname = '/register'; // Ubah ke '/login' jika halaman login kamu terpisah
        return NextResponse.redirect(url);
    }

    // JIKA PENGGUNA SUDAH LOGIN
    if (user) {
        // SCENARIO 2: Pengguna SUDAH Login mencoba membuka Halaman Login/Register
        if (isAuthPage) {
            const url = request.nextUrl.clone();
            url.pathname = '/dashboard';
            return NextResponse.redirect(url);
        }

        // Ambil data 'role' pengguna dari tabel profiles
        const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .maybeSingle();

        const userRole = profile?.role?.toUpperCase() || 'GURU';

        // SCENARIO 3: Role SISWA dilarang masuk ke Dashboard Pengajar
        if (userRole === 'SISWA' && isDashboardPage) {
            const url = request.nextUrl.clone();
            url.pathname = '/ujian'; // Atau arahkan ke halaman portal ujian siswa
            return NextResponse.redirect(url);
        }

        // SCENARIO 4: Role GURU dilarang masuk ke Halaman Khusus OPERATOR
        if (userRole === 'GURU' && isOperatorOnlyPage) {
            const url = request.nextUrl.clone();
            url.pathname = '/dashboard'; // Kembalikan ke beranda dashboard
            return NextResponse.redirect(url);
        }
    }

    return supabaseResponse;
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
};