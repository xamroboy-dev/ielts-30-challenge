'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PT_Sans } from 'next/font/google';
import { Pause, Play, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import confetti from 'canvas-confetti';

const font = PT_Sans({ subsets: ['latin', 'latin-ext'], weight: ['400', '700'] });
const DayContext = createContext({ day: 1, setDay: (_: number) => {} });
export const useDay = () => useContext(DayContext);

const links = [
  { href: '/', label: 'Bugun' },
  { href: '/grammar', label: 'Grammatika' },
  { href: '/vocabulary', label: 'Lug‘at' },
  { href: '/cinema', label: 'Kino' },
];
const BLOCK = 50 * 60;

export function Wave({ bottom = false }: { bottom?: boolean }) {
  return (
    <div aria-hidden className="h-3 w-full" style={{
      background: `radial-gradient(circle at 12px ${bottom ? '100%' : '0'}, #fff 11px, transparent 12px) repeat-x`,
      backgroundSize: '24px 12px',
    }} />
  );
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [day, setDayState] = useState(1);
  const [left, setLeft] = useState(BLOCK);
  const [endAt, setEndAt] = useState<number | null>(null);

  useEffect(() => {
    const saved = Number(localStorage.getItem('day'));
    if (saved >= 1 && saved <= 30) setDayState(saved);
  }, []);

  useEffect(() => {
    if (!endAt) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      if (s === 0) {
        setEndAt(null);
        setLeft(BLOCK);
        confetti();
      } else setLeft(s);
    }, 500);
    return () => clearInterval(id);
  }, [endAt]);

  const setDay = (n: number) => {
    const d = Math.min(30, Math.max(1, n));
    localStorage.setItem('day', String(d));
    setDayState(d);
  };

  return (
    <DayContext.Provider value={{ day, setDay }}>
      <div className={`${font.className} min-h-screen bg-white text-slate-800`}>
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 pt-5">
          <Link href="/" className="pb-4 text-2xl font-bold uppercase leading-none">
            <span className="text-red-600">30 kun</span><br />English
          </Link>
          <nav className="flex gap-7">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={`border-b-4 pb-5 font-bold uppercase ${path === l.href ? 'border-red-600' : 'border-transparent hover:text-red-600'}`}>
                {l.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-5 pb-4 font-bold">
            <div className="flex items-center">
              <button onClick={() => setDay(day - 1)} aria-label="Oldingi kun"><ChevronLeft className="text-red-600" /></button>
              <span className="w-16 text-center uppercase">{day}-kun</span>
              <button onClick={() => setDay(day + 1)} aria-label="Keyingi kun"><ChevronRight className="text-red-600" /></button>
            </div>
            <div className="flex items-center gap-2 text-xl tabular-nums">
              {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
              <button aria-label={endAt ? 'Pauza' : 'Boshlash'} onClick={() => setEndAt(endAt ? null : Date.now() + left * 1000)}>
                {endAt ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <button aria-label="Qayta boshlash" onClick={() => { setEndAt(null); setLeft(BLOCK); }}><RotateCcw size={18} /></button>
            </div>
          </div>
        </header>
        <main key={day}>
          {path === '/' ? children : (
            <div className="bg-[#071634] text-white">
              <Wave />
              <div className="mx-auto max-w-5xl px-6 py-10">{children}</div>
              <Wave bottom />
            </div>
          )}
        </main>
      </div>
    </DayContext.Provider>
  );
}