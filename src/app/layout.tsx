import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

// Memuat Font Plus Jakarta Sans secara global
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CitraOS - CBT Exam System',
  description: 'Sistem ujian sekolah terintegrasi dengan proteksi keamanan tinggi, timer akurat, dan rekap penilaian otomatis.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={`${plusJakartaSans.className} antialiased bg-slate-50/50 text-slate-900 min-h-screen`}>
        {children}
      </body>
    </html>
  );
}