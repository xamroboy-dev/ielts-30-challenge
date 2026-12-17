"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Headphones,
  HelpCircle,
  Keyboard,
  Layers,
  Lightbulb,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Volume2,
} from "lucide-react";
import { supabase, VocabWord } from "@/lib/supabase";
import { useDay } from "@/components/Shell";


type Props = {
  words: VocabWord[];
  dayNumber: number;
  onWordsUpdated: () => void;
};

type Mode = "cards" | "typing" | "dictation" | "cloze" | "all_review" | "review";
type FilterKind = "all" | "new" | "done" | "hard" | "due";

type WordExtraMeta = {
  mnemonic?: string;
  srLevel?: number;
  nextReview?: number;
  lastReview?: number | null;
};

const LEARN_STREAK = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const SR_INTERVALS = [0, 1, 3, 7, 14, 30];
const META_STORAGE_KEY = "iqror_30d_vocab_meta_v1";

const PREFERRED_VOICES = [
  "Microsoft Ava Online (Natural)",
  "Microsoft Aria Online (Natural)",
  "Microsoft Jenny Online (Natural)",
  "Microsoft Guy Online (Natural)",
  "Google US English",
  "Samantha",
  "Daniel",
  "Google UK English Female",
  "Google UK English Male",
];

function loadMetaMap(): Record<string, WordExtraMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WordExtraMeta>) : {};
  } catch {
    return {};
  }
}

function saveMetaMap(map: Record<string, WordExtraMeta>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // storage cheklansa ham davom etadi
  }
}

function pickBestVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  for (const name of PREFERRED_VOICES) {
    const found = voices.find((v) => v.name === name);
    if (found) return found;
  }
  const natural = voices.find((v) => /natural|neural/i.test(v.name) && v.lang.startsWith("en"));
  if (natural) return natural;
  return voices.find((v) => v.lang.startsWith("en-US") || v.lang.startsWith("en-GB")) || null;
}

function speakEnglish(text: string, onDone?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
    onDone?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = "en-US";
    utt.rate = 0.8;
    utt.pitch = 1.03;
    const voice = pickBestVoice();
    if (voice) utt.voice = voice;
    utt.onend = () => onDone?.();
    utt.onerror = () => onDone?.();
    window.speechSynthesis.speak(utt);
  } catch {
    onDone?.();
  }
}

function normalizeText(str: string): string {
  return String(str || "")
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .trim()
    .replace(/\s+/g, " ");
}

function isSingleTypo(a: string, b: string): boolean {
  if (a === b) return false;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (la === lb) {
    const diffs: number[] = [];
    for (let i = 0; i < la; i++) {
      if (a[i] !== b[i]) diffs.push(i);
    }
    if (diffs.length === 1) return true;
    if (
      diffs.length === 2 &&
      diffs[1] === diffs[0] + 1 &&
      a[diffs[0]] === b[diffs[1]] &&
      a[diffs[1]] === b[diffs[0]]
    ) {
      return true;
    }
    return false;
  }
  const s = la < lb ? a : b;
  const l = la < lb ? b : a;
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

function getClozeParts(
  w: VocabWord | undefined
): { before: string; after: string; answer: string } | null {
  if (!w || !w.example || !w.word) return null;
  const escaped = w.word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escaped) return null;
  const re = new RegExp(`\\b${escaped}(?:s|es|ed|d|ing|ly|er|est)?\\b`, "i");
  const match = re.exec(w.example);
  if (!match) return null;
  return {
    before: w.example.slice(0, match.index),
    after: w.example.slice(match.index + match[0].length),
    answer: match[0],
  };
}

function shuffleList<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function VocabArena({ words, dayNumber, onWordsUpdated }: Props) {
  const { notify } = useDay();

  const [nowTs, setNowTs] = useState<number>(0);
  const [metaMap, setMetaMap] = useState<Record<string, WordExtraMeta>>(() => loadMetaMap());
  const [passedLearnedWords, setPassedLearnedWords] = useState<VocabWord[]>([]);
  const [mode, setMode] = useState<Mode>("cards");
  const [filter, setFilter] = useState<FilterKind>("all");
  const [search, setSearch] = useState("");
  const [revealFrontTranslation, setRevealFrontTranslation] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [allReviewOrder, setAllReviewOrder] = useState<VocabWord[]>([]);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: "idle" | "correct" | "near" | "wrong";
    message: string;
    nextDays?: number;
  }>({ kind: "idle", message: "" });
  const [hint, setHint] = useState(false);
  const [sessionRight, setSessionRight] = useState(0);
  const [sessionAsked, setSessionAsked] = useState(0);

  const [adding, setAdding] = useState(false);
  const [bulk, setBulk] = useState("");
  const [savingBulk, setSavingBulk] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setNowTs(Date.now());
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const loadPassedLearnedWords = useCallback(async () => {
    const res = await supabase
      .from("vocabulary_words")
      .select("*")
      .lte("day_number", dayNumber)
      .eq("learned", true)
      .order("day_number", { ascending: true });
    if (!res.error && res.data) {
      setPassedLearnedWords(res.data as VocabWord[]);
    }
  }, [dayNumber]);

  useEffect(() => {
    loadPassedLearnedWords();
  }, [loadPassedLearnedWords, words]);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }, []);

  const updateMeta = useCallback((wordId: string, patch: WordExtraMeta) => {
    setMetaMap((prev) => {
      const next = {
        ...prev,
        [wordId]: { ...(prev[wordId] ?? {}), ...patch },
      };
      saveMetaMap(next);
      return next;
    });
  }, []);

  const getSrLevel = useCallback(
    (w: VocabWord) => {
      const m = metaMap[w.id];
      if (typeof m?.srLevel === "number") return m.srLevel;
      return w.learned ? 1 : 0;
    },
    [metaMap]
  );

  const getNextReview = useCallback(
    (w: VocabWord) => {
      const m = metaMap[w.id];
      if (typeof m?.nextReview === "number") return m.nextReview;
      return w.learned ? 0 : nowTs;
    },
    [metaMap, nowTs]
  );

  const dueWords = useMemo(
    () => words.filter((w) => w.learned && getNextReview(w) <= nowTs),
    [words, getNextReview, nowTs]
  );

  const learnedCount = useMemo(() => words.filter((w) => w.learned).length, [words]);
  const hardCount = useMemo(() => words.filter((w) => (w.wrong_count || 0) > 0).length, [words]);

  const learnedPassedPool = useMemo(() => {
    if (passedLearnedWords.length > 0) return passedLearnedWords;
    return words.filter((w) => w.learned && w.day_number <= dayNumber);
  }, [passedLearnedWords, words, dayNumber]);

  const sorted = useMemo(() => {
    return [...words].sort(
      (a, b) =>
        Number(a.learned) - Number(b.learned) ||
        (a.category || "").localeCompare(b.category || "", undefined, { numeric: true }) ||
        a.word.localeCompare(b.word)
    );
  }, [words]);

  const queue = useMemo(() => {
    if (mode === "all_review") {
      if (allReviewOrder.length > 0) return allReviewOrder;
      return shuffleList(learnedPassedPool);
    }
    if (mode === "review") {
      if (dueWords.length > 0) return dueWords;
      const learnedList = sorted.filter((w) => w.learned);
      return learnedList.length > 0 ? learnedList : sorted;
    }
    if (mode === "cloze") {
      const withExample = sorted.filter((w) => !!getClozeParts(w));
      const unlearnedEx = withExample.filter((w) => !w.learned);
      if (unlearnedEx.length > 0) return unlearnedEx;
      if (withExample.length > 0) return withExample;
    }
    const unlearned = sorted.filter((w) => !w.learned);
    return unlearned.length > 0 ? unlearned : sorted;
  }, [mode, allReviewOrder, learnedPassedPool, dueWords, sorted]);

  const active = queue.length > 0 ? queue[index % queue.length] : undefined;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((w) => {
      if (filter === "new" && w.learned) return false;
      if (filter === "done" && !w.learned) return false;
      if (filter === "hard" && (w.wrong_count || 0) === 0) return false;
      if (filter === "due" && (!w.learned || getNextReview(w) > nowTs)) return false;
      if (!q) return true;
      const mnemo = metaMap[w.id]?.mnemonic ?? "";
      return `${w.word} ${w.translation} ${w.example ?? ""} ${mnemo}`.toLowerCase().includes(q);
    });
  }, [sorted, filter, search, getNextReview, nowTs, metaMap]);

  const triggerSpeak = useCallback((key: string, text: string) => {
    setSpeakingKey(key);
    speakEnglish(text, () => {
      setSpeakingKey((cur) => (cur === key ? null : cur));
    });
  }, []);

  useEffect(() => {
    if (mode === "dictation" && active && feedback.kind === "idle") {
      const timer = window.setTimeout(() => {
        triggerSpeak(`dict-${active.id}`, active.word);
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [mode, active?.id, feedback.kind, triggerSpeak]);

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleEditMnemonic = (w: VocabWord) => {
    const current = metaMap[w.id]?.mnemonic ?? "";
    const ans = window.prompt(
      `"${w.word}" so‘zini eslab qolish uchun assotsiatsiya yoki hikoya yozing:`,
      current
    );
    if (ans === null) return;
    const trimmed = ans.trim().slice(0, 220);
    updateMeta(w.id, { mnemonic: trimmed });
    notify(trimmed ? "Assotsiatsiya saqlandi" : "Assotsiatsiya tozalandi");
  };

  const saveWordPatch = async (word: VocabWord, patch: Partial<VocabWord>) => {
    const { error: dbErr } = await supabase
      .from("vocabulary_words")
      .update(patch)
      .eq("id", word.id);

    if (dbErr) {
      setError("Saqlanmadi. Internetni tekshirib, qayta urinib ko‘ring.");
      notify("Saqlashda xatolik yuz berdi");
      return false;
    }

    setError("");
    return true;
  };

  const handleToggleLearned = async (w: VocabWord) => {
    const nextLearned = !w.learned;
    const ok = await saveWordPatch(w, {
      learned: nextLearned,
      learned_at: nextLearned ? new Date().toISOString() : null,
      correct_streak: nextLearned ? LEARN_STREAK : 0,
    });
    if (ok) {
      if (nextLearned) {
        updateMeta(w.id, {
          srLevel: 1,
          nextReview: Date.now() + SR_INTERVALS[1] * DAY_MS,
          lastReview: Date.now(),
        });
        confetti({ particleCount: 40, spread: 55, origin: { y: 0.7 } });
        notify(`"${w.word}" yodlandi · 1 kundan keyin takrorlashga tushadi`);
      } else {
        updateMeta(w.id, {
          srLevel: 0,
          nextReview: Date.now(),
        });
        notify(`"${w.word}" qolgan so‘zlarga qaytarildi`);
      }
      onWordsUpdated();
      loadPassedLearnedWords();
    }
  };

  const goNextQuestion = useCallback((step = 1) => {
    setIndex((prev) => prev + step);
    setInput("");
    setFeedback({ kind: "idle", message: "" });
    setHint(false);
  }, []);

  const selectMode = (nextMode: Mode) => {
    if (nextMode === "all_review") {
      const pool = shuffleList(learnedPassedPool);
      if (pool.length === 0) {
        notify(`1–${dayNumber}-kunlarda hali yodlangan so‘z yo‘q`);
        return;
      }
      setAllReviewOrder(pool);
    }

    setMode(nextMode);
    setIndex(0);
    setInput("");
    setFeedback({ kind: "idle", message: "" });
    setHint(false);
    setSessionRight(0);
    setSessionAsked(0);
  };

  const checkAnswer = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!active) return;

      if (feedback.kind !== "idle") {
        const shouldKeepIndex =
          feedback.kind === "correct" &&
          mode !== "all_review" &&
          !active.learned &&
          (active.correct_streak || 0) + (hint ? 0 : 1) >= LEARN_STREAK;
        goNextQuestion(shouldKeepIndex ? 0 : 1);
        return;
      }

      const typedNorm = normalizeText(input);
      if (!typedNorm) {
        notify("Avval inglizcha so‘zni yozing");
        return;
      }

      const clozeParts = mode === "cloze" ? getClozeParts(active) : null;
      const expectedList = [active.word, ...(clozeParts ? [clozeParts.answer] : [])].map(
        normalizeText
      );
      const isExact = expectedList.includes(typedNorm);
      const isNear =
        !isExact && expectedList.some((exp) => exp.length >= 4 && isSingleTypo(typedNorm, exp));

      setSessionAsked((c) => c + 1);

      if (isExact) {
        setSessionRight((c) => c + 1);
        triggerSpeak(`quiz-${active.id}`, active.word);

        if (mode === "all_review") {
          const curLvl = Math.max(1, getSrLevel(active));
          const nextLvl = Math.min(SR_INTERVALS.length - 1, curLvl + 1);
          updateMeta(active.id, {
            srLevel: nextLvl,
            lastReview: Date.now(),
            nextReview: Date.now() + SR_INTERVALS[nextLvl] * DAY_MS,
          });
          setFeedback({
            kind: "correct",
            message: `To‘g‘ri! (${active.day_number}-kun · ${active.word} — ${active.translation})`,
          });
          notify(`To‘g‘ri! (${active.day_number}-kun yodlangan so‘zi)`);
          await saveWordPatch(active, {
            review_count: (active.review_count || 0) + 1,
          });
          return;
        }

        if (mode === "review" && active.learned) {
          const curLvl = Math.max(1, getSrLevel(active));
          const nextLvl = Math.min(SR_INTERVALS.length - 1, curLvl + 1);
          const intervalDays = SR_INTERVALS[nextLvl];
          updateMeta(active.id, {
            srLevel: nextLvl,
            lastReview: Date.now(),
            nextReview: Date.now() + intervalDays * DAY_MS,
          });
          setFeedback({
            kind: "correct",
            message: `To‘g‘ri! Keyingi takrorlash: ${intervalDays} kundan keyin (daraja ${nextLvl}/${SR_INTERVALS.length - 1})`,
            nextDays: intervalDays,
          });
          notify(`To‘g‘ri! ${intervalDays} kundan keyin qayta so‘raladi`);
          await saveWordPatch(active, {
            review_count: (active.review_count || 0) + 1,
          });
          return;
        }

        const nextStreak = (active.correct_streak || 0) + (hint ? 0 : 1);
        const justLearned = !active.learned && nextStreak >= LEARN_STREAK;

        if (justLearned) {
          updateMeta(active.id, {
            srLevel: 1,
            lastReview: Date.now(),
            nextReview: Date.now() + SR_INTERVALS[1] * DAY_MS,
          });
          confetti({ particleCount: 75, spread: 70, origin: { y: 0.65 } });
          setFeedback({
            kind: "correct",
            message: `Zo‘r! "${active.word}" ${LEARN_STREAK}/${LEARN_STREAK} ketma-ketlik bilan yodlandi!`,
          });
          notify(`"${active.word}" yodlandi! 1 kundan keyin takrorlanadi`);
        } else {
          setFeedback({
            kind: "correct",
            message: hint
              ? `To‘g‘ri (maslahat bilan): ${active.word}`
              : `To‘g‘ri! Ketma-ketlik: ${Math.min(LEARN_STREAK, nextStreak)}/${LEARN_STREAK}`,
          });
          notify(`To‘g‘ri! (${Math.min(LEARN_STREAK, nextStreak)}/${LEARN_STREAK})`);
        }

        const ok = await saveWordPatch(active, {
          correct_streak: nextStreak,
          review_count: (active.review_count || 0) + 1,
          ...(justLearned ? { learned: true, learned_at: new Date().toISOString() } : {}),
        });
        if (ok) {
          onWordsUpdated();
          loadPassedLearnedWords();
        }
        return;
      }

      if (isNear) {
        setFeedback({
          kind: "near",
          message: `Deyarli to‘g‘ri (bitta harf farq). To‘g‘ri yozilishi: ${active.word}`,
        });
        notify("Deyarli to‘g‘ri — imloni tekshiring");
        return;
      }

      triggerSpeak(`quiz-${active.id}`, active.word);
      if ((mode === "review" || mode === "all_review") && active.learned) {
        updateMeta(active.id, {
          srLevel: 0,
          nextReview: Date.now(),
          lastReview: Date.now(),
        });
        setFeedback({
          kind: "wrong",
          message: `Noto‘g‘ri. To‘g‘ri javob: ${active.word} — so‘z qolgan so‘zlarga qaytdi`,
        });
        notify(`"${active.word}" qolgan so‘zlarga qaytarildi`);
        const ok = await saveWordPatch(active, {
          learned: false,
          learned_at: null,
          correct_streak: 0,
          wrong_count: (active.wrong_count || 0) + 1,
        });
        if (ok) {
          onWordsUpdated();
          loadPassedLearnedWords();
        }
        return;
      }

      setFeedback({
        kind: "wrong",
        message: `Noto‘g‘ri. To‘g‘ri javob: ${active.word} (${active.translation})`,
      });
      notify(`Noto‘g‘ri: ${active.word}`);
      const ok = await saveWordPatch(active, {
        correct_streak: 0,
        wrong_count: (active.wrong_count || 0) + 1,
      });
      if (ok) {
        onWordsUpdated();
      }
    },
    [
      active,
      feedback.kind,
      input,
      mode,
      hint,
      goNextQuestion,
      notify,
      getSrLevel,
      updateMeta,
      onWordsUpdated,
      loadPassedLearnedWords,
      triggerSpeak,
    ]
  );

  useEffect(() => {
    if (mode === "cards" || feedback.kind === "idle") return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        checkAnswer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, feedback.kind, checkAnswer]);

  const handleBulkAdd = async () => {
    const rows = bulk
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/\s[-–—]\s|[:|]/);
        const word = (parts[0] ?? "").trim();
        const translation = (parts[1] ?? "").trim() || "Tarjima kiritilmagan";
        const example = parts.slice(2).join(" - ").trim();
        return {
          day_number: dayNumber,
          word,
          translation,
          example,
          category: `Day ${dayNumber}`,
        };
      })
      .filter((r) => r.word.length > 0);

    if (rows.length === 0) {
      notify('Kamida bitta "so‘z - tarjima" qatori kiriting');
      return;
    }

    setSavingBulk(true);
    const { error: insErr } = await supabase.from("vocabulary_words").insert(rows);
    setSavingBulk(false);

    if (insErr) {
      setError("So‘zlar qo‘shilmadi. Qayta urinib ko‘ring.");
      notify("So‘zlarni saqlashda xatolik");
      return;
    }

    setError("");
    setBulk("");
    setAdding(false);
    notify(`${rows.length} ta yangi so‘z bazaga qo‘shildi`);
    onWordsUpdated();
    loadPassedLearnedWords();
  };

  const progressPct = words.length > 0 ? Math.round((learnedCount / words.length) * 100) : 0;
  const clozeParts = mode === "cloze" ? getClozeParts(active) : null;

  return (
    <section className="space-y-8">
      {/* The Boat uslubidagi jurnal paneli va rejimlar */}
      <div className="card p-6 sm:p-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-sm border border-[#a63a2b]/35 bg-[#a63a2b]/10 px-4 py-1 text-xs font-bold text-[#a63a2b]">
            <BookOpen className="h-3.5 w-3.5" /> Kunlik 40 ta lug‘at · 3/3 ketma-ketlik · Yodlanganlar takrori
          </span>
          <h1 className={`font-bold mt-3 text-5xl leading-none tracking-wide text-ink sm:text-6xl`}>
            {dayNumber}-kun lug‘ati
          </h1>
          <p className="mt-2.5 text-base text-muted sm:text-lg">
            <b className="text-[#a63a2b]">{learnedCount}</b> / {words.length} so‘z yodlandi (
            {progressPct}%)
            {learnedPassedPool.length > 0 && (
              <>
                {" "}
                · O‘tilgan kunlarda yodlangan:{" "}
                <b className="text-ink">{learnedPassedPool.length}</b> ta
              </>
            )}
          </p>

          <div className="mx-auto mt-4 max-w-xl">
            <div className="h-2.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-[#a63a2b] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t border-line pt-5">
          {(
            [
              ["cards", "Kartochkalar", Layers],
              ["typing", "Yozish testi", Keyboard],
              ["dictation", "Diktant", Headphones],
              ["cloze", "Bo‘sh joy", FileText],
              ["review", `SR (${dueWords.length})`, RefreshCw],
              ["all_review", `Umumiy takrorlash (${learnedPassedPool.length})`, Globe],
            ] as const
          ).map(([m, label, Icon]) => (
            <button
              key={m}
              type="button"
              onClick={() => selectMode(m)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-4 py-2 text-xs font-extrabold tracking-wide transition ${
                mode === m
                  ? "border-[#151716] bg-[#151716] text-[#e9e4d8] shadow-xs"
                  : "border-line bg-surface-2 text-ink hover:border-[#a63a2b]/50 hover:bg-surface"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-4 py-2 text-xs font-extrabold tracking-wide transition ${
              adding
                ? "border-[#a63a2b] bg-[#a63a2b] text-white"
                : "border-[#a63a2b]/35 bg-[#a63a2b]/10 text-[#a63a2b] hover:bg-[#a63a2b] hover:text-white"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>So‘z qo‘shish</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-center text-sm font-bold text-[#a63a2b]">
          {error}
        </p>
      )}

      {adding && (
        <div className="card p-6 text-ink">
          <h2 className={`font-bold text-3xl leading-none text-ink`}>
            {dayNumber}-kun uchun so‘zlarni ommaviy qo‘shish
          </h2>
          <p className="mt-1.5 text-sm text-muted">
            Har qatorga <b>so‘z - tarjima</b> (ixtiyoriy: <b>- misol gap</b>) ko‘rinishida yozing.
          </p>
          <textarea
            rows={6}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            placeholder={
              "inevitable - muqarrar - Change is inevitable.\nresilient - chidamli - She is resilient."
            }
            className="mt-3 w-full rounded-2xl border border-line bg-surface-2 p-4 text-sm text-ink placeholder:text-muted/60 focus:border-[#a63a2b] focus:bg-surface focus:outline-none"
          />
          <div className="mt-4 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="cursor-pointer rounded-sm border border-line bg-surface-2 px-5 py-2 text-sm font-bold text-muted hover:text-ink"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={savingBulk}
              onClick={handleBulkAdd}
              className="cursor-pointer rounded-sm bg-[#a63a2b] px-6 py-2 text-sm font-extrabold text-white transition hover:bg-[#8d3023] disabled:opacity-50"
            >
              {savingBulk ? "Saqlanmoqda..." : "Bazaga qo‘shish"}
            </button>
          </div>
        </div>
      )}

      {mode === "cards" && (
        <div className="space-y-6">
          <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ["all", `Barchasi (${words.length})`],
                  ["new", `Qolganlar (${words.length - learnedCount})`],
                  ["done", `Yodlangan (${learnedCount})`],
                  ["hard", `Qiyin (${hardCount})`],
                  ["due", `Takrorlash (${dueWords.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-4 py-1.5 text-xs font-extrabold tracking-wide transition ${
                    filter === key
                      ? "border-[#151716] bg-[#151716] text-[#e9e4d8]"
                      : "border-line bg-surface-2 text-muted hover:text-ink"
                  }`}
                >
                  {key === "hard" && <AlertTriangle className="h-3.5 w-3.5 text-[#a63a2b]" />}
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRevealFrontTranslation((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-line bg-surface-2 px-4 py-1.5 text-xs font-bold text-ink transition hover:border-[#a63a2b]/50"
              >
                {revealFrontTranslation ? (
                  <EyeOff className="h-3.5 w-3.5 text-[#a63a2b]" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-[#a63a2b]" />
                )}
                <span>{revealFrontTranslation ? "Oldida yashirish" : "Oldida ko‘rsatish"}</span>
              </button>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="So‘z qidirish..."
                  className="rounded-full border border-line bg-surface-2 py-1.5 pl-9 pr-4 text-sm text-ink placeholder:text-muted/60 focus:border-[#a63a2b] focus:bg-surface focus:outline-none"
                />
              </div>
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="card p-10 text-center text-muted">
              Bu filtr bo‘yicha so‘z topilmadi.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((w) => {
                const isFlipped = !!flippedIds[w.id];
                const isSpeakingWord = speakingKey === `word-${w.id}`;
                const isSpeakingEx = speakingKey === `ex-${w.id}`;
                const streak = Math.min(LEARN_STREAK, w.correct_streak || 0);
                const srLvl = getSrLevel(w);
                const mnemonic = metaMap[w.id]?.mnemonic ?? "";

                return (
                  <div
                    key={w.id}
                    onClick={() => toggleFlip(w.id)}
                    className={`card card-hover group flex min-h-[220px] cursor-pointer flex-col justify-between p-5 transition ${
                      isFlipped
                        ? "border-[#151716] bg-[#151716] text-[#e9e4d8]"
                        : w.learned
                          ? "border-[#565c5a]/60 bg-surface text-ink"
                          : "border-line bg-surface text-ink"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-block rounded-sm px-3 py-0.5 text-xs font-extrabold ${
                            isFlipped
                              ? "bg-white/15 text-[#e9e4d8]"
                              : "border border-line bg-surface-2 text-muted"
                          }`}
                        >
                          {w.category || `${dayNumber}-kun`}
                          {w.learned && srLvl > 0 ? ` · SR ${srLvl}/${SR_INTERVALS.length - 1}` : ""}
                        </span>

                        <div
                          className="flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label="So‘z talaffuzini eshitish"
                            onClick={() => triggerSpeak(`word-${w.id}`, w.word)}
                            className={`cursor-pointer rounded-full border p-2 transition ${
                              isSpeakingWord
                                ? "border-[#a63a2b] bg-[#a63a2b] text-white ring-4 ring-[#a63a2b]/25"
                                : isFlipped
                                  ? "border-white/20 bg-white/10 text-[#e9e4d8] hover:bg-white/20"
                                  : "border-line bg-surface-2 text-[#a63a2b] hover:border-[#a63a2b]"
                            }`}
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            title="Assotsiatsiya (💡)"
                            onClick={() => handleEditMnemonic(w)}
                            className={`cursor-pointer rounded-full border p-2 transition ${
                              mnemonic
                                ? "border-[#a63a2b] bg-[#a63a2b]/15 text-[#a63a2b]"
                                : isFlipped
                                  ? "border-white/20 bg-white/10 text-white/80 hover:bg-white/20"
                                  : "border-line bg-surface-2 text-muted hover:text-ink"
                            }`}
                          >
                            <Lightbulb className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            aria-label={
                              w.learned ? "Yodlanmagan deb belgilash" : "Yodlandi deb belgilash"
                            }
                            onClick={() => handleToggleLearned(w)}
                            className={`cursor-pointer rounded-full border p-2 transition ${
                              w.learned
                                ? "border-[#565c5a] bg-[#565c5a] text-white"
                                : isFlipped
                                  ? "border-white/20 bg-white/10 text-white/80 hover:bg-white/20"
                                  : "border-line bg-surface-2 text-muted hover:border-[#a63a2b] hover:text-[#a63a2b]"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {!isFlipped ? (
                        <div className="mt-5">
                          <h3
                            className={`font-bold text-4xl leading-none tracking-wide ${
                              isFlipped ? "text-white" : "text-ink"
                            }`}
                          >
                            {w.word}
                          </h3>
                          {revealFrontTranslation && (
                            <p className="mt-2 text-sm font-bold text-[#a63a2b]">
                              {w.translation}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="mt-4 space-y-2">
                          <p className="text-xs font-extrabold text-[#e9e4d8]/70">
                            {w.word}
                          </p>
                          <p className="text-xl font-extrabold text-white">{w.translation}</p>
                          {w.example && (
                            <div className="pt-1">
                              <p className="text-xs italic leading-relaxed text-[#e9e4d8]/85">
                                “{w.example}”
                              </p>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  triggerSpeak(`ex-${w.id}`, w.example!);
                                }}
                                className={`mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-3 py-1 text-xs font-bold transition ${
                                  isSpeakingEx
                                    ? "border-[#a63a2b] bg-[#a63a2b] text-white"
                                    : "border-white/20 bg-white/10 text-[#e9e4d8] hover:bg-white/20"
                                }`}
                              >
                                <Volume2 className="h-3 w-3" />
                                <span>Misolni eshitish</span>
                              </button>
                            </div>
                          )}
                          {mnemonic && (
                            <p className="rounded-xl bg-white/10 px-3 py-1.5 text-xs text-[#e9e4d8]">
                              💡 {mnemonic}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      className={`mt-4 flex items-center justify-between border-t pt-2.5 text-xs font-semibold ${
                        isFlipped
                          ? "border-white/15 text-[#e9e4d8]/75"
                          : "border-line text-muted"
                      }`}
                    >
                      <span>
                        Ketma-ketlik: {streak}/{LEARN_STREAK}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <RotateCw className="h-3 w-3" />
                        <span>{isFlipped ? "Oldiga qaytish" : "Tarjima uchun bosing"}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {mode !== "cards" && (
        <div className="card mx-auto max-w-2xl p-6 sm:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-muted">
            <span>
              Rejim:{" "}
              {mode === "typing"
                ? "Yozish testi"
                : mode === "dictation"
                  ? "Diktant"
                  : mode === "cloze"
                    ? "Bo‘sh joy"
                    : mode === "review"
                      ? "SR takrorlash"
                      : "Umumiy takrorlash"}
            </span>
            <span className="text-[#a63a2b]">
              Sessiya: {sessionRight} / {sessionAsked} to‘g‘ri
            </span>
          </div>

          {!active ? (
            <p className="py-8 text-center text-sm text-muted">
              Bu rejim uchun hozircha so‘z topilmadi.
            </p>
          ) : (
            <form onSubmit={checkAnswer} className="space-y-5">
              <div className="rounded-2xl border border-line bg-surface-2 p-5 text-center">
                <span className="inline-block rounded-sm border border-line bg-surface px-3 py-0.5 text-xs font-extrabold text-muted">
                  {active.day_number}-kun · {active.category || "Lug‘at"}
                </span>

                {mode === "dictation" ? (
                  <div className="mt-4 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => triggerSpeak(`dict-${active.id}`, active.word)}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-sm px-6 py-2.5 text-sm font-extrabold text-white transition ${
                        speakingKey === `dict-${active.id}`
                          ? "bg-[#151716] ring-4 ring-[#a63a2b]/25"
                          : "bg-[#a63a2b] hover:bg-[#8d3023]"
                      }`}
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>So‘zni qayta eshitish</span>
                    </button>
                    <p className="text-xs text-muted">
                      Eshitgan inglizcha so‘zni yozing ({active.translation})
                    </p>
                  </div>
                ) : mode === "cloze" && clozeParts ? (
                  <div className="mt-4 space-y-2">
                    <p className="text-base font-semibold leading-relaxed text-ink">
                      {clozeParts.before}
                      <span className="mx-1 inline-block min-w-[84px] rounded-md border-b-2 border-[#a63a2b] bg-surface px-2 py-0.5 font-extrabold text-[#a63a2b]">
                        _____
                      </span>
                      {clozeParts.after}
                    </p>
                    <p className="text-xs text-muted">Ma’nosi: {active.translation}</p>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1.5">
                    <h2 className="text-2xl font-extrabold text-ink">{active.translation}</h2>
                    {active.example && (
                      <p className="text-xs italic text-muted">“{active.example}”</p>
                    )}
                  </div>
                )}

                {hint && (
                  <p className="mt-3 text-xs font-bold text-[#a63a2b]">
                    Maslahat: {active.word.slice(0, 2)}... ({active.word.length} ta harf)
                  </p>
                )}
              </div>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={feedback.kind !== "idle"}
                placeholder="Inglizcha so‘zni kiriting..."
                className="w-full rounded-xl border border-line bg-surface-2 px-4 py-3 text-base font-bold text-ink placeholder:text-muted/60 focus:border-[#a63a2b] focus:bg-surface focus:outline-none"
              />

              {feedback.kind !== "idle" && (
                <div
                  className={`rounded-xl border p-3.5 text-sm font-bold ${
                    feedback.kind === "correct"
                      ? "border-[#565c5a]/40 bg-[#565c5a]/10 text-ink"
                      : feedback.kind === "near"
                        ? "border-[#9a9c95]/50 bg-surface-2 text-ink"
                        : "border-[#a63a2b]/40 bg-[#a63a2b]/10 text-[#a63a2b]"
                  }`}
                >
                  {feedback.message}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={feedback.kind !== "idle"}
                  onClick={() => setHint(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-line bg-surface-2 px-4 py-2 text-xs font-extrabold tracking-wide text-muted transition hover:text-ink disabled:opacity-45"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span>Maslahat</span>
                </button>

                <button
                  type="submit"
                  className="cursor-pointer rounded-sm bg-[#a63a2b] px-6 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#8d3023]"
                >
                  {feedback.kind === "idle" ? "Tekshirish" : "Keyingi so‘z →"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
