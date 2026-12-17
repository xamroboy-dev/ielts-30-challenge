"use client";
import { useCallback, useEffect, useState } from "react";
import Splash from "@/components/Splash";
import { supabase } from "@/lib/supabase";

const START_KEY = "ielts-start-date";
const DONE_KEY = "ielts-done-days"; // { "1": "2026-12-20", ... }
const UNLOCKED_KEY = "iqror_unlocked_max_day";
const DAY_KEY = "ielts-current-day";

const iso = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// tekshiruv va qayta boshlash bir vaqtda ishlamasligi uchun
let busy = false;

type Id = string | number;
type Stat = { id: Id; review_count: number; correct_streak: number; wrong_count: number };
type Snapshot = {
  start_date: string;
  done: Record<string, string>;
  grammar: Id[];
  words: Id[];
  episodes: Id[];
  stats?: Stat[];
};
type Archive = { id: number; created_at: string; data: Snapshot };

const PRACTICED = "review_count.gt.0,correct_streak.gt.0,wrong_count.gt.0";

function check({ error }: { error: { message: string } | null }) {
  if (error) throw new Error(error.message);
}

// bajarilgan qatorlarning hammasi (1000 tadan bo'lib o'qiladi)
async function pick(table: string, column: string, flag: string) {
  const out: Id[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await supabase.from(table).select(column).eq(flag, true).order(column).range(from, from + 999);
    check(res);
    const rows = (res.data ?? []) as unknown as Record<string, Id>[];
    out.push(...rows.map((r) => r[column]));
    if (rows.length < 1000) return out;
  }
}

// so'zlarning takrorlash hisoblagichlari
async function pickStats() {
  const out: Stat[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await supabase
      .from("vocabulary_words")
      .select("id, review_count, correct_streak, wrong_count")
      .or(PRACTICED)
      .order("id")
      .range(from, from + 999);
    check(res);
    const rows = (res.data ?? []) as Stat[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

async function mark(table: string, column: string, flag: string, ids: Id[]) {
  for (let i = 0; i < ids.length; i += 100) {
    check(await supabase.from(table).update({ [flag]: true }).in(column, ids.slice(i, i + 100)));
  }
}

async function restoreStats(stats: Stat[]) {
  // qiymati bir xil so'zlar bitta so'rovda yangilanadi
  const groups = new Map<string, Id[]>();
  for (const s of stats) {
    const key = `${s.review_count ?? 0},${s.correct_streak ?? 0},${s.wrong_count ?? 0}`;
    groups.set(key, [...(groups.get(key) ?? []), s.id]);
  }
  for (const [key, ids] of groups) {
    const [review_count, correct_streak, wrong_count] = key.split(",").map(Number);
    for (let i = 0; i < ids.length; i += 100) {
      check(
        await supabase
          .from("vocabulary_words")
          .update({ review_count, correct_streak, wrong_count })
          .in("id", ids.slice(i, i + 100))
      );
    }
  }
}

// joriy safarni arxivlab, yangisini yoki eskisini yoqadi
async function switchJourney(startDate: string, restore: Snapshot | null) {
  while (busy) await new Promise((r) => setTimeout(r, 100));
  busy = true;
  try {
    const row = await supabase.from("journey").select("start_date, done").eq("id", 1).maybeSingle();
    check(row);
    const current: Snapshot = {
      start_date: row.data?.start_date ?? iso(),
      done: row.data?.done ?? {},
      grammar: await pick("grammar_units", "id", "is_completed"),
      words: await pick("vocabulary_words", "id", "learned"),
      episodes: await pick("challenge_days", "day_number", "episode_watched"),
      stats: await pickStats(),
    };
    const hasProgress =
      current.grammar.length ||
      current.words.length ||
      current.episodes.length ||
      current.stats?.length ||
      Object.keys(current.done).length;
    // arxivga yozilmasa, hech narsa o'chirilmaydi
    if (hasProgress) check(await supabase.from("journey_archive").insert({ data: current }));

    check(await supabase.from("grammar_units").update({ is_completed: false }).eq("is_completed", true));
    check(
      await supabase
        .from("vocabulary_words")
        .update({ learned: false, review_count: 0, correct_streak: 0, wrong_count: 0 })
        .or(`learned.eq.true,${PRACTICED}`)
    );
    check(await supabase.from("challenge_days").update({ episode_watched: false }).eq("episode_watched", true));

    if (restore) {
      await mark("grammar_units", "id", "is_completed", restore.grammar);
      await mark("vocabulary_words", "id", "learned", restore.words);
      await mark("challenge_days", "day_number", "episode_watched", restore.episodes);
      await restoreStats(restore.stats ?? []);
    }
    const done = restore?.done ?? {};
    check(await supabase.from("journey").upsert({ id: 1, start_date: startDate, done }));

    let next = 1;
    while (next < 30 && done[next]) next++;
    next = Math.max(1, Math.min(next, between(startDate, iso()) + 1));
    localStorage.setItem(DAY_KEY, String(next));
    localStorage.setItem(UNLOCKED_KEY, String(next));
    window.location.reload();
  } catch (e) {
    busy = false;
    console.error("journey:", e);
    alert("Amal bajarilmadi. Qayta urinib ko‘ring.");
  }
}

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

  const sync = useCallback(async () => {
    if (busy) return;
    busy = true;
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
      busy = false;
    }
  }, []);

  const setStartDate = useCallback((value: string) => {
    if (value) switchJourney(value, null);
  }, []);

  useEffect(() => {
    sync();
    const id = setInterval(sync, 8000);
    return () => clearInterval(id);
  }, [sync, path]);

  // faqat dasturlash paytida: Shift + S sahnani ko'rsatadi
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const preview = (e: KeyboardEvent) => {
      if (e.shiftKey && e.code === "KeyS" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) setFinished(1);
    };
    window.addEventListener("keydown", preview);
    return () => window.removeEventListener("keydown", preview);
  }, []);

  const daysLeft = startDate ? Math.max(0, between(iso(), startDate)) : 0;

  return { startDate, setStartDate, daysLeft, unlocked, streak, finished, closeFinish: () => setFinished(null) };
}

export function StartCard({ startDate, daysLeft, onChange }: { startDate: string; daysLeft: number; onChange: (v: string) => void }) {
  // tanlangan sana ✓ bosilmaguncha saqlanmaydi
  const [draft, setDraft] = useState(startDate);
  const [list, setList] = useState<Archive[] | null>(null);
  useEffect(() => setDraft(startDate), [startDate]);

  const toggleArchive = async () => {
    if (list) return setList(null);
    const { data, error } = await supabase.from("journey_archive").select("*").order("id", { ascending: false });
    if (error) return alert("Arxiv yuklanmadi.");
    setList(data as Archive[]);
  };

  const button = "border border-ink px-2 font-bold hover:bg-ink hover:text-bg disabled:opacity-40";

  return (
    <div className="ml-auto w-fit border border-ink bg-bg px-3 py-1 text-sm">
      <div className="flex items-center gap-2">
        <span className="text-muted">{daysLeft > 0 ? `${daysLeft} kundan keyin` : "Boshlangan sana"}</span>
        <input type="date" aria-label="Boshlash sanasi" value={draft} onChange={(e) => setDraft(e.target.value)} className="bg-transparent font-semibold" />
        <button type="button" onClick={() => onChange(draft)} disabled={!draft} title="Yangi safar boshlash" aria-label="Sanani tasdiqlash" className={button}>
          ✓
        </button>
        <button type="button" onClick={toggleArchive} className={button}>
          Arxiv
        </button>
      </div>

      {list && (
        <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto border-t border-line pt-2">
          {list.length === 0 && <li className="text-muted">Arxiv bo‘sh</li>}
          {list.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3">
              <span>
                {a.data.start_date} · {Object.keys(a.data.done).length} kun · {a.data.words.length} so‘z
              </span>
              <button type="button" onClick={() => switchJourney(a.data.start_date, a.data)} className={button}>
                Davom etish
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Kun yakuni: kirishdagi sahnaning o'zi, matni boshqa
export function DayFinish({ day, canNext, onNext, onClose }: { day: number; canNext: boolean; onNext: () => void; onClose: () => void }) {
  return (
    <Splash
      day={day}
      daysLeft={0}
      autoSound={false}
      title={`${day}-kun tugadi`}
      subtitle={day >= 30 ? "Qirg‘oqqa yetdingiz!" : canNext ? `${day + 1}-kunga suzyapmiz.` : "Keyingi kun ertaga ochiladi."}
      counter="Bajarildi"
      doneText="Uchala vazifa bajarildi!"
      onDone={canNext ? onNext : onClose}
    />
  );
}