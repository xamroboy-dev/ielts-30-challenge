"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { supabase } from "@/lib/supabase";

const START_KEY = "ielts-start-date";
const DONE_KEY = "ielts-done-days"; // { "1": "2026-12-20", ... }
const UNLOCKED_KEY = "iqror_unlocked_max_day";

const iso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// Kun tugadi: barcha grammatika, barcha so'z va serial
async function isComplete(day: number) {
  const count = (table: string) =>
    supabase.from(table).select("id", { count: "exact", head: true }).eq("day_number", day);
  const [g, gd, v, vd, c] = await Promise.all([
    count("grammar_units"),
    count("grammar_units").eq("is_completed", true),
    count("vocabulary_words"),
    count("vocabulary_words").eq("learned", true),
    supabase.from("challenge_days").select("episode_watched").eq("day_number", day).maybeSingle(),
  ]);
  return !!g.count && gd.count === g.count && !!v.count && vd.count === v.count && !!c.data?.episode_watched;
}

// Ketma-ket o'qilgan sanalar soni
function countStreak(done: Record<string, string>) {
  const dates = new Set(Object.values(done));
  const d = new Date();
  if (!dates.has(iso(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dates.has(iso(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function useJourney(path: string) {
  const [startDate, setStart] = useState("");
  const [unlocked, setUnlocked] = useState(1);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState<number | null>(null);
  const busy = useRef(false);

  const sync = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      let { data: row, error } = await supabase.from("journey").select("start_date, done").eq("id", 1).maybeSingle();
      if (error) return console.error("journey:", error.message);
      if (!row) {
        // birinchi marta: brauzerdagi eski ma'lumotni bazaga ko'chiramiz
        row = {
          start_date: localStorage.getItem(START_KEY) || iso(),
          done: JSON.parse(localStorage.getItem(DONE_KEY) || "{}"),
        };
        const res = await supabase.from("journey").insert({ id: 1, ...row });
        if (res.error) return console.error("journey:", res.error.message);
      }
      const start: string = row.start_date;
      const done: Record<string, string> = { ...row.done };
      setStart(start);

      // sana bo'yicha chegara: kuniga bittadan yangi kun
      const limit = Math.min(30, between(start, iso()) + 1);
      let n = 1;
      while (n <= 30 && done[n]) n++;
      let last = 0;
      while (n <= limit && (await isComplete(n))) {
        done[n] = iso();
        last = n;
        n++;
      }
      if (last) {
        const res = await supabase.from("journey").update({ done }).eq("id", 1);
        if (res.error) return console.error("journey:", res.error.message);
        setFinished(last);
      }
      const open = Math.max(1, Math.min(n, limit));
      localStorage.setItem(UNLOCKED_KEY, String(open));
      setUnlocked(open);
      setStreak(countStreak(done));
    } finally {
      busy.current = false;
    }
  }, []);

  const setStartDate = useCallback(
    async (value: string) => {
      if (!value) return;
      setStart(value);
      const { error } = await supabase.from("journey").update({ start_date: value }).eq("id", 1);
      if (error) console.error("journey:", error.message);
      sync();
    },
    [sync]
  );

  useEffect(() => {
    sync();
    const id = setInterval(sync, 8000);
    return () => clearInterval(id);
  }, [sync, path]);

  const daysLeft = startDate ? Math.max(0, between(iso(), startDate)) : 0;

  return { startDate, setStartDate, daysLeft, unlocked, streak, finished, closeFinish: () => setFinished(null) };
}

export function StartCard({ startDate, daysLeft, onChange }: { startDate: string; daysLeft: number; onChange: (v: string) => void }) {
  return (
    <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
      <div>
        <p className="text-lg font-bold">
          {daysLeft > 0 ? `Safar ${daysLeft} kundan keyin boshlanadi` : "Safar boshlangan sana"}
        </p>
        <p className="text-sm text-muted">Sanani o‘zingiz tanlang. Har bir yangi kun oldingisi tugagach ochiladi.</p>
      </div>
      <input
        type="date"
        aria-label="Boshlash sanasi"
        value={startDate}
        onChange={(e) => onChange(e.target.value)}
        className="border-2 border-ink bg-bg px-3 py-2 font-semibold"
      />
    </div>
  );
}

export function DayFinish({ day, canNext, onNext, onClose }: { day: number; canNext: boolean; onNext: () => void; onClose: () => void }) {
  return (
    <motion.div role="dialog" aria-modal="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#e9e4d8] px-6 text-center">
      <h2 className="text-5xl font-bold">{day}-kun tugadi</h2>
      <p className="mt-3 text-lg text-muted">
        {day >= 30 ? "Safar yakunlandi. Qirg‘oqqa yetdingiz!" : canNext ? "Keyingi kun ochildi." : "Keyingi kun ertaga ochiladi."}
      </p>
      <button type="button" autoFocus onClick={canNext ? onNext : onClose} className="btn-primary relative z-10 mt-8">
        {canNext ? `${day + 1}-kunga o‘tish` : "Davom etish"}
      </button>
      <motion.svg aria-hidden="true" viewBox="0 0 120 100" className="absolute bottom-24 left-0 w-40"
        initial={{ x: "-10rem" }} animate={{ x: "100vw", rotate: [-6, 6, -6] }}
        transition={{ x: { duration: 7, ease: "linear", repeat: Infinity }, rotate: { duration: 2.5, repeat: Infinity } }}>
        <path d="M8 68Q60 82 114 62Q100 92 62 93Q26 92 8 68Z" fill="#151716" />
        <path d="M60 72L58 8" stroke="#151716" strokeWidth="3" />
        <path d="M62 10Q100 34 96 58L63 62Z" fill="#a63a2b" />
      </motion.svg>
      <svg aria-hidden="true" viewBox="0 0 1440 100" preserveAspectRatio="none" className="sea absolute -left-[5%] bottom-0 h-32 w-[110%]">
        <path d="M0 40C180 0 300 10 480 45S800 5 960 30S1280 70 1440 35V100H0Z" fill="#151716" />
      </svg>
    </motion.div>
  );
}
