"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Home,
  BookOpen,
  Languages,
  Clapperboard,
  Flame,
  ChevronLeft,
  ChevronRight,
  Lock,
  Info,
} from "lucide-react";
import Splash from "@/components/Splash";
import { useJourney, DayFinish } from "@/components/Journey";
import Storm from "@/components/Storm";
import BrandEmblem from "@/components/BrandEmblem";

const TOTAL_DAYS = 30;
const STORAGE_KEY = "ielts-current-day";
const UNLOCKED_DAY_KEY = "iqror_unlocked_max_day";

type NotifyInput =
  | string
  | { message?: string; text?: string; title?: string; type?: string; tone?: string };

type DayCtx = {
  day: number;
  setDay: (d: number) => void;
  maxDay: number;
  unlockedMaxDay: number;
  locked: boolean;
  startDate: string;
  setStartDate: (v: string) => void;
  daysLeft: number;
  notify: (input: NotifyInput, ...rest: unknown[]) => void;
};

const DayContext = createContext<DayCtx>({
  day: 1,
  setDay: () => {},
  maxDay: 1,
  unlockedMaxDay: 1,
  locked: false,
  startDate: "",
  setStartDate: () => {},
  daysLeft: 0,
  notify: () => {},
});

export function useDay() {
  return useContext(DayContext);
}

const tabs = [
  { href: "/", label: "Today", icon: Home },
  { href: "/grammar", label: "Grammar", icon: BookOpen },
  { href: "/vocabulary", label: "Vocabulary", icon: Languages },
  { href: "/cinema", label: "Cinema", icon: Clapperboard },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));

  const [day, setDayState] = useState(1);
  const [unlockedMaxDay, setUnlockedMaxDay] = useState(1);
  const maxDay = unlockedMaxDay;

  const journey = useJourney(path);
  useEffect(() => {
    setUnlockedMaxDay(journey.unlocked);
  }, [journey.unlocked]);

  // ---------- Kirish ekrani (Splash) ----------
  const [showSplash, setShowSplash] = useState(true);
  const closeSplash = useCallback(() => {
    router.replace("/"); // har kirishda Today dan boshlanadi
    setShowSplash(false);
  }, [router]);

  // ---------- Toast xabarlari ----------
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((input: NotifyInput, ...rest: unknown[]) => {
    void rest;
    const msg =
      typeof input === "string"
        ? input
        : input.message ?? input.text ?? input.title ?? "";
    if (!msg) return;
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  // ---------- Kun va ochiq kun chegarasi holati ----------
  useEffect(() => {
    try {
      const savedMax = Number(localStorage.getItem(UNLOCKED_DAY_KEY));
      const allowedMax = savedMax >= 1 && savedMax <= TOTAL_DAYS ? savedMax : 1;
      setUnlockedMaxDay(allowedMax);

      const savedDay = Number(localStorage.getItem(STORAGE_KEY));
      if (savedDay >= 1 && savedDay <= TOTAL_DAYS) {
        setDayState(Math.min(savedDay, allowedMax));
      } else {
        setDayState(allowedMax);
      }
    } catch {
      setUnlockedMaxDay(1);
      setDayState(1);
    }
  }, []);

  const setDay = useCallback(
    (d: number) => {
      const next = Math.min(Math.max(d, 1), TOTAL_DAYS);
      if (next > unlockedMaxDay) {
        notify(`Day ${next} is locked — open up to Day ${unlockedMaxDay}`);
        return;
      }
      setDayState(next);
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {}
    },
    [unlockedMaxDay, notify]
  );

  const locked = day > maxDay;

  return (
    <DayContext.Provider value={{ day, setDay, maxDay, unlockedMaxDay, locked, notify, startDate: journey.startDate, setStartDate: journey.setStartDate, daysLeft: journey.daysLeft }}>
      <div className="min-h-screen pb-40">
        <AnimatePresence>
          {showSplash && <Splash key="splash" day={day} daysLeft={journey.daysLeft} onDone={closeSplash} />}
        </AnimatePresence>

        <header className="sticky top-0 z-40 border-b-2 border-ink bg-bg">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-3">
              <BrandEmblem size={36} />
              <div className="leading-tight">
                <div className="font-display text-base font-bold tracking-tight">
                  IELTS<span className="text-brand">routine</span>
                </div>
                <div className="text-xs text-muted max-sm:hidden">30-Day Routine</div>
              </div>
            </Link>

            <nav className="hidden gap-2 md:flex">
              {tabs.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  className={`relative px-3 py-2 text-sm font-semibold transition-colors ${
                    active(t.href) ? "text-ink" : "text-muted hover:text-ink"
                  }`}
                >
                  {active(t.href) && (
                    <motion.span
                      layoutId="nav-pill"
                      className="absolute inset-x-1 -bottom-0.5 h-1 rotate-[-1deg] bg-brand"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  {t.label}
                </Link>
              ))}
            </nav>

            <div className="flex items-center gap-2">
              <div title="Ketma-ket o‘qilgan kunlar" className="flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold">
                <Flame className="h-4 w-4 text-brand" /> {journey.streak}
              </div>
              <div className="flex items-center rounded-xl border border-line bg-surface text-sm font-semibold">
                <button
                  type="button"
                  onClick={() => setDay(day - 1)}
                  disabled={day <= 1}
                  className="px-2 py-2 text-muted hover:text-ink disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="flex items-center gap-1 px-1">
                  Day {day} {locked && <Lock className="h-3 w-3 text-muted" />}
                </span>
                <button
                  type="button"
                  onClick={() => setDay(day + 1)}
                  disabled={day >= unlockedMaxDay}
                  className="px-2 py-2 text-muted hover:text-ink disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pt-8">{children}</main>

        <nav className="fixed inset-x-3 bottom-3 z-50 flex justify-around rounded-2xl border border-line bg-surface/90 p-1.5 backdrop-blur-xl md:hidden">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-xs font-medium ${
                  active(t.href) ? "bg-brand/15 text-brand" : "text-muted"
                }`}
              >
                <Icon className="h-5 w-5" />
                {t.label}
              </Link>
            );
          })}
        </nav>

        <Storm />

        {/* sahifa ostidagi dengiz; qayiq kun sayin oldinga suzadi */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-32">
          <svg viewBox="0 0 120 100" className="absolute bottom-16 w-20" style={{ left: `${4 + (day / TOTAL_DAYS) * 82}%` }}>
            <path d="M8 68Q60 82 114 62Q100 92 62 93Q26 92 8 68Z" fill="#151716" />
            <path d="M60 72L58 8" stroke="#151716" strokeWidth="3" />
            <path d="M62 10Q100 34 96 58L63 62Z" fill="#a63a2b" />
          </svg>
          {["#9a9c95", "#565c5a", "#151716"].map((color, i) => (
            <svg key={color} viewBox="0 0 1440 100" preserveAspectRatio="none" className="sea absolute -left-[5%] w-[110%]" style={{ bottom: 0, height: 96 - i * 28, animationDelay: `${-i * 3}s` }}>
              <path d="M0 40C180 0 300 10 480 45S800 5 960 30S1280 70 1440 35V100H0Z" fill={color} />
            </svg>
          ))}
        </div>

        <AnimatePresence>
          {journey.finished && !showSplash && (
            <DayFinish
              day={journey.finished}
              canNext={journey.unlocked > journey.finished}
              onNext={() => {
                setDay(journey.finished! + 1);
                journey.closeFinish();
                router.push("/");
              }}
              onClose={journey.closeFinish}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-line bg-surface-2/95 px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur-xl md:bottom-8"
            >
              <Info className="h-4 w-4 text-brand" />
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DayContext.Provider>
  );
}
