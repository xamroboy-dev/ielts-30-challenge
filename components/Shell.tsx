'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Film, Home, Languages, Pause, Play, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import confetti from 'canvas-confetti';

const DayContext = createContext({ day: 1, setDay: (_: number) => {} });
export const useDay = () => useContext(DayContext);

const links = [
  { href: '/', label: 'Bugun', Icon: Home },
  { href: '/grammar', label: 'Grammatika', Icon: BookOpen },
  { href: '/vocabulary', label: 'Lug‘at', Icon: Languages },
  { href: '/cinema', label: 'Kino', Icon: Film },
];
const BLOCK = 50 * 60;

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [day, setDayState] = useState(0);
  const [left, setLeft] = useState(BLOCK);
  const [endAt, setEndAt] = useState<number | null>(null);

  useEffect(() => {
    const saved = Number(localStorage.getItem('day'));
    setDayState(saved >= 1 && saved <= 30 ? saved : 1);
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
      <div className="flex min-h-screen">
        <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col gap-6 border-r border-white/10 p-4">
          <div className="flex items-center justify-between">
            <button onClick={() => setDay(day - 1)} aria-label="Oldingi kun" className="p-2"><ChevronLeft size={18} /></button>
            <span className="text-xl font-bold">{day || '…'}-kun</span>
            <button onClick={() => setDay(day + 1)} aria-label="Keyingi kun" className="p-2"><ChevronRight size={18} /></button>
          </div>
          <nav className="space-y-1">
            {links.map(({ href, label, Icon }) => (
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${path === href ? 'bg-emerald-400 font-semibold text-emerald-950' : 'text-slate-300 hover:bg-white/5'}`}>
                <Icon size={18} /> {label}
              </Link>
            ))}
          </nav>
          <div className="mt-auto rounded-xl bg-white/5 p-3 text-center">
            <div className="text-3xl font-bold tabular-nums">
              {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
            </div>
            <div className="mt-2 flex justify-center gap-4">
              <button aria-label={endAt ? 'Pauza' : 'Boshlash'} onClick={() => setEndAt(endAt ? null : Date.now() + left * 1000)}>
                {endAt ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <button aria-label="Qayta boshlash" onClick={() => { setEndAt(null); setLeft(BLOCK); }}><RotateCcw size={18} /></button>
            </div>
          </div>
        </aside>
        {/* key={day}: kun almashganda sahifa toza holatdan yuklanadi */}
        <main key={day} className="min-w-0 flex-1 p-8">
          <div className="mx-auto max-w-5xl">{day > 0 && children}</div>
        </main>
      </div>
    </DayContext.Provider>
  );
}