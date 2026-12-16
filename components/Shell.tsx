'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Pause, Play, RotateCcw, ChevronLeft, ChevronRight, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import confetti from 'canvas-confetti';

type ToastType = 'success' | 'error' | 'info';
type ToastItem = { id: number; message: string; type: ToastType };

type DayContextValue = {
  day: number;
  setDay: (n: number) => void;
  notify: (message: string, type?: ToastType) => void;
};

const DayContext = createContext<DayContextValue>({
  day: 1,
  setDay: () => {},
  notify: () => {},
});

export const useDay = () => useContext(DayContext);

const links = [
  { href: '/', label: 'Bugun' },
  { href: '/grammar', label: 'Grammatika' },
  { href: '/vocabulary', label: 'Lug‘at' },
  { href: '/reading', label: 'Reading' },
  { href: '/cinema', label: 'Kino' },
];

const BLOCK_SECONDS = 50 * 60;

export function Wave({ bottom = false }: { bottom?: boolean }) {
  return (
    <div
      aria-hidden
      className="h-3.5 w-full"
      style={{
        background: `radial-gradient(circle at 12px ${bottom ? '100%' : '0'}, #ffffff 11.5px, transparent 12.5px) repeat-x`,
        backgroundSize: '24px 14px',
      }}
    />
  );
}

// "Ding" ovozi (tashqi audio faylsiz, Web Audio API orqali)
function playDing() {
  try {
    const win = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioCtx = win.AudioContext || win.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1318.5, 1760];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.24 / (idx + 1), now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 1.45);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 2000);
  } catch {
    // Ovoz bloklangan bo'lsa ham ilova ishlayveradi
  }
}

const SPLASH_STARS = Array.from({ length: 48 }, (_, idx) => {
  const seedA = (idx * 37 + 13) % 100;
  const seedB = (idx * 53 + 29) % 100;
  const isGold = idx % 8 === 0;
  const size = isGold ? 3.5 : idx % 3 === 0 ? 2.5 : 1.6;
  return {
    id: idx,
    size,
    left: `${(seedA * 1.97) % 100}%`,
    top: `${(seedB * 1.83) % 88}%`,
    dur: `${2.4 + (idx % 5) * 0.8}s`,
    delay: `${(idx % 7) * 0.35}s`,
    op: isGold ? 0.95 : 0.72,
    isGold,
  };
});

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [day, setDayState] = useState(1);
  const [left, setLeft] = useState(BLOCK_SECONDS);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [intro, setIntro] = useState<'show' | 'leaving' | 'gone'>('show');
  const [scrolled, setScrolled] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 2800);
  }, []);

  useEffect(() => {
    const saved = Number(localStorage.getItem('day'));
    if (saved >= 1 && saved <= 30) {
      setDayState(saved);
    }
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = intro === 'gone' ? '' : 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [intro]);

  useEffect(() => {
    if (!endAt) return;
    const id = setInterval(() => {
      const secs = Math.max(0, Math.round((endAt - Date.now()) / 1000));
      if (secs === 0) {
        setEndAt(null);
        setLeft(BLOCK_SECONDS);
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 } });
        notify('50 daqiqalik fokus blok yakunlandi!', 'success');
      } else {
        setLeft(secs);
      }
    }, 500);
    return () => clearInterval(id);
  }, [endAt, notify]);

  const setDay = useCallback((n: number) => {
    const clamped = Math.min(30, Math.max(1, n));
    localStorage.setItem('day', String(clamped));
    setDayState(clamped);
  }, []);

  const handleStart = () => {
    if (intro !== 'show') return;
    playDing();
    setIntro('leaving');
    setTimeout(() => {
      setIntro('gone');
    }, 650);
  };

  const contextValue = useMemo(() => ({ day, setDay, notify }), [day, setDay, notify]);

  return (
    <DayContext.Provider value={contextValue}>
      {intro !== 'gone' && (
        <div
          role="dialog"
          aria-label="30 KUN ENGLISH kirish ekrani"
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden text-white ${
            intro === 'leaving' ? 'intro-out' : ''
          }`}
          style={{
            background: 'radial-gradient(ellipse at 50% 25%, #173b7d 0%, #071634 55%, #020816 100%)',
          }}
        >
          {/* Yulduzlar qatlami */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
            {SPLASH_STARS.map((st) => (
              <span
                key={st.id}
                className={`splash-star ${st.isGold ? 'gold' : ''}`}
                style={{
                  width: `${st.size}px`,
                  height: `${st.size}px`,
                  left: st.left,
                  top: st.top,
                  ['--star-dur' as string]: st.dur,
                  ['--star-delay' as string]: st.delay,
                  ['--star-op' as string]: st.op,
                }}
              />
            ))}
          </div>

          {/* Yumshoq nur aylanalari */}
          <div
            aria-hidden
            className="splash-orb pointer-events-none -left-24 -top-24 h-96 w-96 bg-red-600/20"
            style={{ ['--orb-dur' as string]: '10s' }}
          />
          <div
            aria-hidden
            className="splash-orb pointer-events-none -bottom-28 -right-20 h-[26rem] w-[26rem] bg-sky-400/15"
            style={{ ['--orb-dur' as string]: '12s' }}
          />

          <div className="intro-in relative z-10 flex flex-col items-center px-6 text-center">
            <div className="floaty mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/15 bg-white/10 text-5xl shadow-2xl backdrop-blur-md">
              🎯
            </div>
            <span className="mb-3 rounded-full border border-white/15 bg-white/10 px-4 py-1 text-xs font-bold uppercase tracking-[0.28em] text-red-300 backdrop-blur-sm">
              30 kunlik intizom
            </span>
            <h1 className="text-5xl font-bold uppercase leading-none tracking-tight drop-shadow-[0_8px_28px_rgba(0,0,0,0.65)] sm:text-7xl">
              <span className="text-red-500">30 kun</span>
              <br />
              English
            </h1>
            <p className="mt-6 rounded-full border border-white/15 bg-slate-950/50 px-6 py-2 text-lg font-bold uppercase tracking-[0.28em] text-white/90 shadow-inner">
              {day}-kun
            </p>
            <button
              type="button"
              autoFocus
              onClick={handleStart}
              className="pulse-ring mt-10 cursor-pointer rounded-full bg-red-600 px-12 py-4 text-xl font-bold uppercase tracking-wider text-white shadow-2xl shadow-red-950/60 transition duration-200 hover:-translate-y-0.5 hover:scale-105 hover:bg-red-500 active:scale-95"
            >
              Boshlash
            </button>
          </div>

          <div className="absolute bottom-0 left-0 w-full">
            <Wave bottom />
          </div>
        </div>
      )}

      <div className="min-h-screen bg-white text-slate-800">
        <header
          className={`sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-md transition-shadow duration-300 ${
            scrolled ? 'shadow-lg shadow-slate-900/10' : ''
          }`}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 pt-5">
            <Link
              href="/"
              className="pb-4 text-2xl font-bold uppercase leading-none tracking-tight transition hover:opacity-85"
            >
              <span className="text-red-600">30 kun</span>
              <br />
              English
            </Link>

            <nav aria-label="Asosiy menyu" className="flex gap-7 overflow-x-auto">
              {links.map((l) => {
                const active = path === l.href;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    className={`whitespace-nowrap border-b-4 pb-5 text-sm font-bold uppercase tracking-wide transition-colors duration-200 sm:text-base ${
                      active
                        ? 'border-red-600 text-slate-900'
                        : 'border-transparent text-slate-600 hover:border-red-200 hover:text-red-600'
                    }`}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-5 pb-4 font-bold">
              <div className="flex items-center rounded-full border border-slate-200/80 bg-slate-100 px-1.5 py-1 shadow-inner">
                <button
                  type="button"
                  className="cursor-pointer rounded-full p-1 transition hover:bg-white hover:shadow"
                  onClick={() => setDay(day - 1)}
                  aria-label="Oldingi kun"
                >
                  <ChevronLeft className="h-5 w-5 text-red-600" />
                </button>
                <span className="w-16 text-center text-sm uppercase text-slate-800">{day}-kun</span>
                <button
                  type="button"
                  className="cursor-pointer rounded-full p-1 transition hover:bg-white hover:shadow"
                  onClick={() => setDay(day + 1)}
                  aria-label="Keyingi kun"
                >
                  <ChevronRight className="h-5 w-5 text-red-600" />
                </button>
              </div>

              <div className="flex items-center gap-2 text-xl tabular-nums text-slate-800">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-900">
                  {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="cursor-pointer rounded-full p-1.5 text-slate-700 transition hover:bg-red-50 hover:text-red-600"
                  aria-label={endAt ? 'Pauza' : 'Boshlash'}
                  onClick={() => setEndAt(endAt ? null : Date.now() + left * 1000)}
                >
                  {endAt ? <Pause size={18} /> : <Play size={18} />}
                </button>
                <button
                  type="button"
                  className="cursor-pointer rounded-full p-1.5 text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Qayta boshlash"
                  onClick={() => {
                    setEndAt(null);
                    setLeft(BLOCK_SECONDS);
                  }}
                >
                  <RotateCcw size={18} />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main key={`${path}-${day}`} className="page-in">
          {path === '/' ? (
            children
          ) : (
            <div
              className="text-white"
              style={{
                background: 'linear-gradient(180deg, #071634 0%, #051026 60%, #020817 100%)',
              }}
            >
              <Wave />
              <div className="mx-auto max-w-5xl px-6 py-10">{children}</div>
              <Wave bottom />
            </div>
          )}
        </main>
      </div>

      {/* Toast xabarnomalar */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-6 left-1/2 z-[120] flex -translate-x-1/2 flex-col items-center gap-2 px-4"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className="toast-item flex items-center gap-2.5 rounded-full border border-white/15 bg-slate-950/95 px-5 py-2.5 text-sm font-semibold text-white shadow-2xl backdrop-blur-md"
            >
              {t.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
              {t.type === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />}
              {t.type === 'info' && <Info className="h-4 w-4 shrink-0 text-sky-400" />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </DayContext.Provider>
  );
}
