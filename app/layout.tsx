import type { Metadata } from 'next';
import Shell from '@/components/Shell';
import './globals.css';

export const metadata: Metadata = { title: '30 KUN ENGLISH' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz">
      <body className="bg-white text-slate-800">
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}