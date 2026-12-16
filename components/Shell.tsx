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
  { href: '/reading', label: 'Reading' },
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

// "Ding" ovozi (fayl kerak emas, brauzerning o'zi yasaydi)
function ding() {
  try {
    const w = window as Window & { webkitAudioContext?: typeof AudioContext };
    const AC = w.AudioContext || w.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const t = ctx.currentTime;
    [880, 1318.5, 1760].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.28 / (i + 1), t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.6);
    });
    setTimeout(() => ctx.close(), 2200);
  } catch {
    /* ovoz chiqmasa ham sayt ishlayveradi */
  }
}

const css = `
@keyframes introIn { from { opacity: 0; transform: translateY(24px) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes introOut { to { opacity: 0; transform: scale(1.08); filter: blur(6px); } }
@keyframes pageIn { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
@keyframes pulseRing { 0% { box-shadow: 0 0 0 0 rgba(220,38,38,.55); } 100% { box-shadow: 0 0 0 22px rgba(220,38,38,0); } }
@keyframes floaty { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
.intro-in { animation: introIn .8s cubic-bezier(.2,.8,.2,1) both; }
.intro-out { animation: introOut .7s ease-in forwards; }
.page-in { animation: pageIn .45s cubic-bezier(.2,.8,.2,1) both; }
.pulse-ring { animation: pulseRing 1.8s ease-out infinite; }
.floaty { animation: floaty 3.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .intro-in, .intro-out, .page-in, .pulse-ring, .floaty { animation-duration: .01s; animation-iteration-count: 1; }
}
`;

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [day, setDayState] = useState(1);
  const [left, setLeft] = useState(BLOCK);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [intro, setIntro] = useState<'show' | 'leaving' | 'gone'>('show');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const saved = Number(localStorage.getItem('day'));
    if (saved >= 1 && saved <= 30) setDayState(saved);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = intro === 'gone' ? '' : 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [intro]);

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

  const start = () => {
    if (intro !== 'show') return;
    ding();
    setIntro('leaving');
    setTimeout(() => setIntro('gone'), 700);
  };

  return (
    <DayContext.Provider value={{ day, setDay }}>
      <style>{css}</style>

      {intro !== 'gone' && (
        <div
          className={`${font.className} fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden text-white ${intro === 'leaving' ? 'intro-out' : ''}`}
          style={{ background: 'radial-gradient(ellipse at 50% 30%, #12306b 0%, #071634 55%, #020816 100%)' }}
        >
          <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-red-600/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -right-20 h-[28rem] w-[28rem] rounded-full bg-blue-500/20 blur-3xl" />
          <div className="intro-in relative flex flex-col items-center px-6 text-center">
            <div className="floaty mb-6 text-6xl">🎯</div>
            <h1 className="text-5xl font-bold uppercase leading-none tracking-tight sm:text-7xl">
              <span className="text-red-500">30 kun</span>
              <br />
              English
            </h1>
            <p className="mt-6 text-lg uppercase tracking-[0.3em] text-white/70">{day}-kun</p>
            <button
              autoFocus
              onClick={start}
              className="pulse-ring mt-10 rounded-full bg-red-600 px-12 py-4 text-xl font-bold uppercase tracking-wide shadow-xl shadow-red-900/40 transition hover:scale-105 hover:bg-red-500 active:scale-95"
            >
              Boshlash
            </button>
          </div>
          <div className="absolute bottom-0 left-0 w-full"><Wave bottom /></div>
        </div>
      )}

      <div className={`${font.className} min-h-screen bg-white text-slate-800`}>
        <header className={`sticky top-0 z-40 bg-white/95 backdrop-blur transition-shadow duration-300 ${scrolled ? 'shadow-lg shadow-slate-900/10' : ''}`}>
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 pt-5">
            <Link href="/" className="pb-4 text-2xl font-bold uppercase leading-none transition hover:opacity-80">
              <span className="text-red-600">30 kun</span><br />English
            </Link>
            <nav className="flex gap-7 overflow-x-auto">
              {links.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`whitespace-nowrap border-b-4 pb-5 font-bold uppercase transition-colors duration-200 ${path === l.href ? 'border-red-600 text-slate-900' : 'border-transparent text-slate-600 hover:border-red-200 hover:text-red-600'}`}
                >
                  {l.label}
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-5 pb-4 font-bold">
              <div className="flex items-center rounded-full bg-slate-100 px-1 py-1">
                <button className="rounded-full p-1 transition hover:bg-white hover:shadow" onClick={() => setDay(day - 1)} aria-label="Oldingi kun"><ChevronLeft className="text-red-600" /></button>
                <span className="w-16 text-center uppercase">{day}-kun</span>
                <button className="rounded-full p-1 transition hover:bg-white hover:shadow" onClick={() => setDay(day + 1)} aria-label="Keyingi kun"><ChevronRight className="text-red-600" /></button>
              </div>
              <div className="flex items-center gap-2 text-xl tabular-nums">
                {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
                <button className="rounded-full p-1.5 transition hover:bg-slate-100" aria-label={endAt ? 'Pauza' : 'Boshlash'} onClick={() => setEndAt(endAt ? null : Date.now() + left * 1000)}>
                  {endAt ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button className="rounded-full p-1.5 transition hover:bg-slate-100" aria-label="Qayta boshlash" onClick={() => { setEndAt(null); setLeft(BLOCK); }}><RotateCcw size={18} /></button>
              </div>
            </div>
          </div>
        </header>
        <main key={`${path}-${day}`} className="page-in">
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