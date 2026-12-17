import type { Metadata } from 'next';
import { Caveat_Brush, Inter } from 'next/font/google';
import './globals.css';
import Shell from '@/components/Shell';
import SeaSound from '@/components/SeaSound';

const brush = Caveat_Brush({
  subsets: ['latin', 'latin-ext'],
  weight: '400',
  variable: '--font-brush',
});

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'IELTSroutine — 30 Kunlik Safar',
  description: 'Daily Grammar, Vocabulary, and Cinema routine inspired by The Boat.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={`${brush.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-[#e9e4d8] font-sans text-[#151716] antialiased selection:bg-[#a63a2b] selection:text-[#e9e4d8]">
        <Shell>{children}</Shell>
        <SeaSound />
      </body>
    </html>
  );
}