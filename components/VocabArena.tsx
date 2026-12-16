'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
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
} from 'lucide-react';
import { supabase, VocabWord } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

type Props = {
  words: VocabWord[];
  dayNumber: number;
  onWordsUpdated: () => void;
};

type Mode = 'cards' | 'typing' | 'dictation' | 'cloze' | 'all_review' | 'review';
type FilterKind = 'all' | 'new' | 'done' | 'hard' | 'due';

type WordExtraMeta = {
  mnemonic?: string;
  srLevel?: number;
  nextReview?: number;
  lastReview?: number | null;
};

const LEARN_STREAK = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const SR_INTERVALS = [0, 1, 3, 7, 14, 30];
const META_STORAGE_KEY = 'iqror_30d_vocab_meta_v1';

const PREFERRED_VOICES = [
  'Microsoft Ava Online (Natural)',
  'Microsoft Aria Online (Natural)',
  'Microsoft Jenny Online (Natural)',
  'Microsoft Guy Online (Natural)',
  'Google US English',
  'Samantha',
  'Daniel',
  'Google UK English Female',
  'Google UK English Male',
];

function loadMetaMap(): Record<string, WordExtraMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WordExtraMeta>) : {};
  } catch {
    return {};
  }
}

function saveMetaMap(map: Record<string, WordExtraMeta>) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // storage cheklansa ham davom etadi
  }
}

function pickBestVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  for (const name of PREFERRED_VOICES) {
    const found = voices.find((v) => v.name === name);
    if (found) return found;
  }
  const natural = voices.find((v) => /natural|neural/i.test(v.name) && v.lang.startsWith('en'));
  if (natural) return natural;
  return voices.find((v) => v.lang.startsWith('en-US') || v.lang.startsWith('en-GB')) || null;
}

function speakEnglish(text: string, onDone?: () => void) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
    onDone?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'en-US';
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
  return String(str || '')
    .toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .trim()
    .replace(/\s+/g, ' ');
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
    if (diffs.length === 2 && diffs[1] === diffs[0] + 1 && a[diffs[0]] === b[diffs[1]] && a[diffs[1]] === b[diffs[0]]) {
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

function getClozeParts(w: VocabWord | undefined): { before: string; after: string; answer: string } | null {
  if (!w || !w.example || !w.word) return null;
  const escaped = w.word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return null;
  const re = new RegExp(`\\b${escaped}(?:s|es|ed|d|ing|ly|er|est)?\\b`, 'i');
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
  const [mode, setMode] = useState<Mode>('cards');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [search, setSearch] = useState('');
  const [revealFrontTranslation, setRevealFrontTranslation] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const [index, setIndex] = useState(0);
  const [allReviewOrder, setAllReviewOrder] = useState<VocabWord[]>([]);
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<{
    kind: 'idle' | 'correct' | 'near' | 'wrong';
    message: string;
    nextDays?: number;
  }>({ kind: 'idle', message: '' });
  const [hint, setHint] = useState(false);
  const [sessionRight, setSessionRight] = useState(0);
  const [sessionAsked, setSessionAsked] = useState(0);

  const [adding, setAdding] = useState(false);
  const [bulk, setBulk] = useState('');
  const [savingBulk, setSavingBulk] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setNowTs(Date.now());
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const loadPassedLearnedWords = useCallback(async () => {
    const res = await supabase
      .from('vocabulary_words')
      .select('*')
      .lte('day_number', dayNumber)
      .eq('learned', true)
      .order('day_number', { ascending: true });
    if (!res.error && res.data) {
      setPassedLearnedWords(res.data as VocabWord[]);
    }
  }, [dayNumber]);

  useEffect(() => {
    loadPassedLearnedWords();
  }, [loadPassedLearnedWords, words]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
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
      if (typeof m?.srLevel === 'number') return m.srLevel;
      return w.learned ? 1 : 0;
    },
    [metaMap]
  );

  const getNextReview = useCallback(
    (w: VocabWord) => {
      const m = metaMap[w.id];
      if (typeof m?.nextReview === 'number') return m.nextReview;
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
        (a.category || '').localeCompare(b.category || '', undefined, { numeric: true }) ||
        a.word.localeCompare(b.word)
    );
  }, [words]);

  const queue = useMemo(() => {
    if (mode === 'all_review') {
      if (allReviewOrder.length > 0) return allReviewOrder;
      return shuffleList(learnedPassedPool);
    }
    if (mode === 'review') {
      if (dueWords.length > 0) return dueWords;
      const learnedList = sorted.filter((w) => w.learned);
      return learnedList.length > 0 ? learnedList : sorted;
    }
    if (mode === 'cloze') {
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
      if (filter === 'new' && w.learned) return false;
      if (filter === 'done' && !w.learned) return false;
      if (filter === 'hard' && (w.wrong_count || 0) === 0) return false;
      if (filter === 'due' && (!w.learned || getNextReview(w) > nowTs)) return false;
      if (!q) return true;
      const mnemo = metaMap[w.id]?.mnemonic ?? '';
      return `${w.word} ${w.translation} ${w.example ?? ''} ${mnemo}`.toLowerCase().includes(q);
    });
  }, [sorted, filter, search, getNextReview, nowTs, metaMap]);

  useEffect(() => {
    if (mode === 'dictation' && active && feedback.kind === 'idle') {
      const timer = window.setTimeout(() => {
        speakEnglish(active.word);
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [mode, active?.id, feedback.kind]);

  const triggerSpeak = (key: string, text: string) => {
    setSpeakingKey(key);
    speakEnglish(text, () => {
      setSpeakingKey((cur) => (cur === key ? null : cur));
    });
  };

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleEditMnemonic = (w: VocabWord) => {
    const current = metaMap[w.id]?.mnemonic ?? '';
    const ans = window.prompt(
      `"${w.word}" so‘zini eslab qolish uchun assotsiatsiya yoki hikoya yozing:`,
      current
    );
    if (ans === null) return;
    const trimmed = ans.trim().slice(0, 220);
    updateMeta(w.id, { mnemonic: trimmed });
    notify(trimmed ? 'Assotsiatsiya saqlandi' : 'Assotsiatsiya tozalandi', 'success');
  };

  const saveWordPatch = async (word: VocabWord, patch: Partial<VocabWord>) => {
    const { error: dbErr } = await supabase
      .from('vocabulary_words')
      .update(patch)
      .eq('id', word.id);

    if (dbErr) {
      setError('Saqlanmadi. Internetni tekshirib, qayta urinib ko‘ring.');
      notify('Saqlashda xatolik yuz berdi', 'error');
      return false;
    }

    setError('');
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
        notify(`"${w.word}" yodlandi · 1 kundan keyin takrorlashga tushadi`, 'success');
      } else {
        updateMeta(w.id, {
          srLevel: 0,
          nextReview: Date.now(),
        });
        notify(`"${w.word}" qolgan so‘zlarga qaytarildi`, 'info');
      }
      onWordsUpdated();
      loadPassedLearnedWords();
    }
  };

  const goNextQuestion = useCallback((step = 1) => {
    setIndex((prev) => prev + step);
    setInput('');
    setFeedback({ kind: 'idle', message: '' });
    setHint(false);
  }, []);

  const selectMode = (nextMode: Mode) => {
    if (nextMode === 'all_review') {
      const pool = shuffleList(learnedPassedPool);
      if (pool.length === 0) {
        notify(`1–${dayNumber}-kunlarda hali yodlangan so‘z yo‘q`, 'info');
        return;
      }
      setAllReviewOrder(pool);
    }

    setMode(nextMode);
    setIndex(0);
    setInput('');
    setFeedback({ kind: 'idle', message: '' });
    setHint(false);
    setSessionRight(0);
    setSessionAsked(0);
  };

  const checkAnswer = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!active) return;

      if (feedback.kind !== 'idle') {
        const shouldKeepIndex =
          feedback.kind === 'correct' &&
          mode !== 'all_review' &&
          !active.learned &&
          (active.correct_streak || 0) + (hint ? 0 : 1) >= LEARN_STREAK;
        goNextQuestion(shouldKeepIndex ? 0 : 1);
        return;
      }

      const typedNorm = normalizeText(input);
      if (!typedNorm) {
        notify('Avval inglizcha so‘zni yozing', 'info');
        return;
      }

      const clozeParts = mode === 'cloze' ? getClozeParts(active) : null;
      const expectedList = [active.word, ...(clozeParts ? [clozeParts.answer] : [])].map(normalizeText);
      const isExact = expectedList.includes(typedNorm);
      const isNear = !isExact && expectedList.some((exp) => exp.length >= 4 && isSingleTypo(typedNorm, exp));

      setSessionAsked((c) => c + 1);

      if (isExact) {
        setSessionRight((c) => c + 1);
        triggerSpeak(`quiz-${active.id}`, active.word);

        if (mode === 'all_review') {
          const curLvl = Math.max(1, getSrLevel(active));
          const nextLvl = Math.min(SR_INTERVALS.length - 1, curLvl + 1);
          updateMeta(active.id, {
            srLevel: nextLvl,
            lastReview: Date.now(),
            nextReview: Date.now() + SR_INTERVALS[nextLvl] * DAY_MS,
          });
          setFeedback({
            kind: 'correct',
            message: `To‘g‘ri! (${active.day_number}-kun · ${active.word} — ${active.translation})`,
          });
          notify(`To‘g‘ri! (${active.day_number}-kun yodlangan so‘zi)`, 'success');
          await saveWordPatch(active, {
            review_count: (active.review_count || 0) + 1,
          });
          return;
        }

        if (mode === 'review' && active.learned) {
          const curLvl = Math.max(1, getSrLevel(active));
          const nextLvl = Math.min(SR_INTERVALS.length - 1, curLvl + 1);
          const intervalDays = SR_INTERVALS[nextLvl];
          updateMeta(active.id, {
            srLevel: nextLvl,
            lastReview: Date.now(),
            nextReview: Date.now() + intervalDays * DAY_MS,
          });
          setFeedback({
            kind: 'correct',
            message: `To‘g‘ri! Keyingi takrorlash: ${intervalDays} kundan keyin (daraja ${nextLvl}/${SR_INTERVALS.length - 1})`,
            nextDays: intervalDays,
          });
          notify(`To‘g‘ri! ${intervalDays} kundan keyin qayta so‘raladi`, 'success');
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
            kind: 'correct',
            message: `Zo‘r! "${active.word}" ${LEARN_STREAK}/${LEARN_STREAK} ketma-ketlik bilan yodlandi!`,
          });
          notify(`"${active.word}" yodlandi! 1 kundan keyin takrorlanadi`, 'success');
        } else {
          setFeedback({
            kind: 'correct',
            message: hint
              ? `To‘g‘ri (maslahat bilan): ${active.word}`
              : `To‘g‘ri! Ketma-ketlik: ${Math.min(LEARN_STREAK, nextStreak)}/${LEARN_STREAK}`,
          });
          notify(`To‘g‘ri! (${Math.min(LEARN_STREAK, nextStreak)}/${LEARN_STREAK})`, 'success');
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
          kind: 'near',
          message: `Deyarli to‘g‘ri (bitta harf farq). To‘g‘ri yozilishi: ${active.word}`,
        });
        notify('Deyarli to‘g‘ri — imloni tekshiring', 'info');
        return;
      }

      triggerSpeak(`quiz-${active.id}`, active.word);
      if ((mode === 'review' || mode === 'all_review') && active.learned) {
        updateMeta(active.id, {
          srLevel: 0,
          nextReview: Date.now(),
          lastReview: Date.now(),
        });
        setFeedback({
          kind: 'wrong',
          message: `Noto‘g‘ri. To‘g‘ri javob: ${active.word} — so‘z qolgan so‘zlarga qaytdi`,
        });
        notify(`"${active.word}" qolgan so‘zlarga qaytarildi`, 'error');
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
        kind: 'wrong',
        message: `Noto‘g‘ri. To‘g‘ri javob: ${active.word} (${active.translation})`,
      });
      notify(`Noto‘g‘ri: ${active.word}`, 'error');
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
    ]
  );

  useEffect(() => {
    if (mode === 'cards' || feedback.kind === 'idle') return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        checkAnswer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, feedback.kind, checkAnswer]);

  const handleBulkAdd = async () => {
    const rows = bulk
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split(/\s[-–—]\s|[:|]/);
        const word = (parts[0] ?? '').trim();
        const translation = (parts[1] ?? '').trim() || 'Tarjima kiritilmagan';
        const example = parts.slice(2).join(' - ').trim();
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
      notify('Kamida bitta "so‘z - tarjima" qatori kiriting', 'info');
      return;
    }

    setSavingBulk(true);
    const { error: insErr } = await supabase.from('vocabulary_words').insert(rows);
    setSavingBulk(false);

    if (insErr) {
      setError('So‘zlar qo‘shilmadi. Qayta urinib ko‘ring.');
      notify('So‘zlarni saqlashda xatolik', 'error');
      return;
    }

    setError('');
    setBulk('');
    setAdding(false);
    notify(`${rows.length} ta yangi so‘z bazaga qo‘shildi`, 'success');
    onWordsUpdated();
    loadPassedLearnedWords();
  };

  const progressPct = words.length > 0 ? Math.round((learnedCount / words.length) * 100) : 0;
  const clozeParts = mode === 'cloze' ? getClozeParts(active) : null;

  return (
    <section className="space-y-7">
      <div className="rich-card rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0a2540]/90 to-[#0d3b2e]/90 p-6 backdrop-blur-md">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
            <BookOpen className="h-3.5 w-3.5" /> Kunlik 40 ta lug‘at · 3/3 ketma-ketlik · Yodlanganlar takrori
          </span>
          <h1 className="mt-3 text-3xl font-bold uppercase tracking-tight text-white sm:text-4xl">
            {dayNumber}-kun lug‘ati
          </h1>
          <p className="mt-2 text-lg text-white/85">
            <b className="text-amber-300">{learnedCount}</b> / {words.length} so‘z yodlandi ({progressPct}%)
            {learnedPassedPool.length > 0 && (
              <>
                {' '}
                · O‘tilgan kunlarda yodlangan: <b className="text-emerald-300">{learnedPassedPool.length}</b> ta
              </>
            )}
          </p>

          <div className="mx-auto mt-4 max-w-xl">
            <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-300 to-amber-300 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {(
            [
              ['cards', 'Kartochkalar', Layers],
              ['typing', 'Yozish testi', Keyboard],
              ['dictation', 'Diktant', Headphones],
              ['cloze', 'Bo‘sh joy', FileText],
              ['review', `SR (${dueWords.length})`, RefreshCw],
              ['all_review', `Umumiy takrorlash (${learnedPassedPool.length})`, Globe],
            ] as const
          ).map(([m, label, Icon]) => (
            <button
              key={m}
              type="button"
              onClick={() => selectMode(m)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wide transition ${
                mode === m
                  ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-950/50'
                  : 'border border-white/15 bg-white/10 text-white/85 hover:bg-white/20 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wide transition ${
              adding
                ? 'bg-amber-400 text-slate-950 shadow-lg'
                : 'border border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>So‘z qo‘shish</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-rose-300">
          {error}
        </p>
      )}

      {adding && (
        <div className="rich-card rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-[#0a2540] to-[#0d3b2e] p-6 text-white">
          <h2 className="text-lg font-bold text-emerald-300">
            {dayNumber}-kun uchun so‘zlarni ommaviy qo‘shish
          </h2>
          <p className="mt-1 text-xs text-white/65">
            Har qatorga <b>so‘z - tarjima</b> (ixtiyoriy: <b>- misol gap</b>) ko‘rinishida yozing.
          </p>
          <textarea
            rows={6}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            placeholder={'inevitable - muqarrar - Change is inevitable.\nresilient - chidamli - She is resilient.'}
            className="mt-3 w-full rounded-xl border border-white/15 bg-slate-950/60 p-3.5 text-sm text-white placeholder:text-white/35 focus:border-emerald-400 focus:outline-none"
          />
          <div className="mt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="cursor-pointer rounded-full border border-white/15 bg-white/10 px-5 py-2 text-sm font-bold text-white/80 hover:bg-white/20"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={savingBulk}
              onClick={handleBulkAdd}
              className="cursor-pointer rounded-full bg-emerald-500 px-6 py-2 text-sm font-bold text-slate-950 shadow transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingBulk ? 'Saqlanmoqda...' : 'Bazaga qo‘shish'}
            </button>
          </div>
        </div>
      )}

      {mode === 'cards' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['all', `Barchasi (${words.length})`],
                  ['new', `Qolganlar (${words.length - learnedCount})`],
                  ['done', `Yodlangan (${learnedCount})`],
                  ['hard', `Qiyin (${hardCount})`],
                  ['due', `Takrorlash (${dueWords.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                    filter === key
                      ? 'bg-emerald-500 text-slate-950 shadow'
                      : 'bg-white/10 text-white/75 hover:bg-white/20 hover:text-white'
                  }`}
                >
                  {key === 'hard' && <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />}
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRevealFrontTranslation((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                {revealFrontTranslation ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{revealFrontTranslation ? 'Oldida yashirish' : 'Oldida ko‘rsatish'}</span>
              </button>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="So‘z qidirish..."
                  className="rounded-full border border-white/15 bg-slate-950/60 py-1.5 pl-9 pr-4 text-sm text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="rounded-2xl border border-white/15 bg-white/5 p-10 text-center text-white/70">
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
                const mnemonic = metaMap[w.id]?.mnemonic ?? '';

                return (
                  <div
                    key={w.id}
                    onClick={() => toggleFlip(w.id)}
                    className={`rich-card group flex min-h-[210px] cursor-pointer flex-col justify-between rounded-2xl border p-5 transition ${
                      isFlipped
                        ? 'border-emerald-400/60 bg-gradient-to-br from-[#061c2e] via-[#072923] to-[#04111c] text-white'
                        : w.learned
                          ? 'border-emerald-400/50 bg-gradient-to-br from-[#0a2540] to-[#0d3b2e] text-white'
                          : 'border-emerald-400/25 bg-gradient-to-br from-[#0a2540] to-[#071928] text-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-block rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          {w.category || `${dayNumber}-kun`}
                          {w.learned && srLvl > 0 ? ` · SR ${srLvl}/${SR_INTERVALS.length - 1}` : ''}
                        </span>

                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            aria-label="So‘z talaffuzini eshitish"
                            onClick={() => triggerSpeak(`word-${w.id}`, w.word)}
                            className={`cursor-pointer rounded-full border border-emerald-400/35 px-2.5 py-1.5 text-emerald-300 transition ${
                              isSpeakingWord
                                ? 'bg-emerald-500 text-slate-950 ring-4 ring-emerald-400/30'
                                : 'bg-emerald-500/15 hover:bg-emerald-500/30'
                            }`}
                          >
                            <Volume2 className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            title="Assotsiatsiya (💡)"
                            onClick={() => handleEditMnemonic(w)}
                            className={`cursor-pointer rounded-full border p-2 transition ${
                              mnemonic
                                ? 'border-amber-300/50 bg-amber-400/25 text-amber-200'
                                : 'border-white/15 bg-white/10 text-white/75 hover:border-amber-300/40 hover:text-amber-200'
                            }`}
                          >
                            <Lightbulb className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            aria-label={w.learned ? 'Yodlanmagan deb belgilash' : 'Yodlandi deb belgilash'}
                            onClick={() => handleToggleLearned(w)}
                            className={`cursor-pointer rounded-full border p-2 transition ${
                              w.learned
                                ? 'border-emerald-300 bg-emerald-500 text-slate-950 shadow'
                                : 'border-white/15 bg-white/10 text-white/80 hover:border-emerald-400/40 hover:bg-emerald-500/25 hover:text-emerald-200'
                            }`}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {!isFlipped ? (
                        <div className="py-5 text-center">
                          <h3 className="text-3xl font-extrabold tracking-tight text-white">
                            {w.word}
                          </h3>
                          {revealFrontTranslation && (
                            <p className="mt-2 text-base font-bold text-emerald-300">
                              {w.translation}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="pt-3">
                          <p className="text-xs font-bold uppercase tracking-wider text-white/50">
                            {w.word}
                          </p>
                          <p className="mt-1 text-2xl font-extrabold text-emerald-300">
                            {w.translation}
                          </p>

                          {w.example && (
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerSpeak(`ex-${w.id}`, w.example || '');
                              }}
                              title="Gapni eshitish uchun bosing"
                              className={`mt-3 flex items-start justify-between gap-2 rounded-xl border border-emerald-400/25 bg-slate-950/45 p-2.5 text-xs italic leading-relaxed text-white/90 transition hover:bg-slate-950/70 ${
                                isSpeakingEx ? 'ring-2 ring-emerald-400' : ''
                              }`}
                            >
                              <span>“{w.example}”</span>
                              <Volume2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                            </div>
                          )}

                          {mnemonic && (
                            <p className="mt-2.5 rounded-xl border border-amber-300/30 bg-amber-400/15 px-3 py-2 text-xs font-medium text-amber-200">
                              💡 {mnemonic}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] font-semibold text-white/55">
                      <span>
                        Ketma-ket: <b className="text-emerald-300">{streak}/{LEARN_STREAK}</b>
                        {(w.wrong_count || 0) > 0 && (
                          <span className="ml-2 text-rose-400">· Xato: {w.wrong_count}</span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 text-white/45">
                        <RotateCw className="h-3 w-3" />
                        {isFlipped ? 'Old tomon ↩' : 'Tarjima uchun bosing ↩'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {mode !== 'cards' && (
        <div className="mx-auto max-w-xl">
          {!active ? (
            <div className="rounded-2xl border border-white/15 bg-white/5 p-10 text-center text-white/75">
              Bu rejim uchun hozircha mos so‘zlar topilmadi.
            </div>
          ) : (
            <form
              onSubmit={checkAnswer}
              className="rich-card space-y-5 rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-[#0a2540] to-[#071928] p-7 text-center text-white sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-white/55">
                <span>
                  {mode === 'all_review'
                    ? `Umumiy takrorlash (${active.day_number}-kun · yodlangan)`
                    : mode === 'dictation'
                      ? 'Diktant'
                      : mode === 'cloze'
                        ? 'Bo‘sh joy'
                        : mode === 'review'
                          ? `SR (${Math.max(1, getSrLevel(active))}/5)`
                          : 'Yozish testi'}{' '}
                  · {(index % queue.length) + 1}/{queue.length}
                </span>
                <span>
                  Sessiya: {sessionRight}/{sessionAsked} · Ketma-ket:{' '}
                  {Math.min(LEARN_STREAK, active.correct_streak || 0)}/{LEARN_STREAK}
                </span>
              </div>

              {(mode === 'dictation' || mode === 'review') && (
                <button
                  type="button"
                  aria-label="So‘zni eshitish"
                  onClick={() => triggerSpeak(`active-${active.id}`, active.word)}
                  className="mx-auto inline-flex cursor-pointer items-center gap-2 rounded-full bg-emerald-500 px-6 py-3.5 text-slate-950 shadow-lg shadow-emerald-950/50 transition hover:scale-105 hover:bg-emerald-400"
                >
                  <Volume2 className="h-6 w-6" />
                  <span className="text-xs font-bold uppercase tracking-wider">Eshitish</span>
                </button>
              )}

              {mode !== 'dictation' && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-white/45">Tarjimasi</p>
                  <p className="mt-1 text-3xl font-extrabold text-emerald-300">{active.translation}</p>
                </div>
              )}

              {clozeParts && (
                <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm italic text-white/90">
                  <span>{clozeParts.before}</span>
                  <span className="mx-1 inline-block min-w-[70px] border-b-2 border-emerald-400 font-bold not-italic text-emerald-300">
                    ______
                  </span>
                  <span>{clozeParts.after}</span>
                </div>
              )}

              {mode === 'typing' && active.example && !clozeParts && (
                <div
                  onClick={() => triggerSpeak(`hint-ex-${active.id}`, active.example || '')}
                  className="cursor-pointer rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm italic text-white/80 hover:bg-white/10"
                >
                  “{active.example}”
                </div>
              )}

              {hint && (
                <div className="space-y-1 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                  <p className="font-bold">
                    Boshlanishi: <span className="font-mono text-amber-300">{active.word[0]}</span>… ({active.word.length} belgi)
                  </p>
                  {metaMap[active.id]?.mnemonic && (
                    <p className="text-xs text-amber-200/90">💡 {metaMap[active.id]?.mnemonic}</p>
                  )}
                </div>
              )}

              <input
                type="text"
                autoFocus
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (feedback.kind !== 'idle') setFeedback({ kind: 'idle', message: '' });
                }}
                placeholder="Inglizcha so‘zni yozing..."
                className={`w-full rounded-2xl border-4 px-4 py-4 text-center text-2xl font-extrabold tracking-wide text-slate-900 transition focus:outline-none ${
                  feedback.kind === 'correct'
                    ? 'border-emerald-400 bg-emerald-50'
                    : feedback.kind === 'near'
                      ? 'border-amber-400 bg-amber-50'
                      : feedback.kind === 'wrong'
                        ? 'border-rose-500 bg-rose-50'
                        : 'border-white/20 bg-white focus:border-emerald-400'
                }`}
              />

              {feedback.kind !== 'idle' && (
                <div
                  className={`rounded-2xl px-4 py-3 text-sm font-bold ${
                    feedback.kind === 'correct'
                      ? 'bg-emerald-500/15 text-emerald-200'
                      : feedback.kind === 'near'
                        ? 'bg-amber-500/15 text-amber-200'
                        : 'bg-rose-500/15 text-rose-200'
                  }`}
                >
                  <p>{feedback.message}</p>
                  {active.example && (
                    <button
                      type="button"
                      onClick={() => triggerSpeak(`res-ex-${active.id}`, active.example || '')}
                      className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Misol gapni eshitish</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setHint(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-white/20"
                >
                  <HelpCircle className="h-4 w-4 text-amber-300" />
                  <span>Yordam</span>
                </button>

                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-emerald-500 px-8 py-3 text-sm font-bold uppercase tracking-wide text-slate-950 shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-400 active:scale-95"
                >
                  {feedback.kind === 'idle' ? 'Tekshirish' : 'Keyingisi →'}
                </button>

                <button
                  type="button"
                  onClick={() => goNextQuestion(1)}
                  className="cursor-pointer rounded-full border border-white/15 bg-white/10 px-5 py-3 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-white/20"
                >
                  O‘tkazish
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
