import type { Metadata } from 'next';
import { Onest } from 'next/font/google';
import Shell from '@/components/Shell';
import './globals.css';

const font = Onest({ subsets: ['latin', 'latin-ext'] });
export const metadata: Metadata = { title: '30 kunlik ingliz tili' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body>
        <div className={`${font.className} min-h-screen bg-[#0e1715] text-slate-100`}>
          <Shell>{children}</Shell>
        </div>
      </body>
    </html>
  );
}