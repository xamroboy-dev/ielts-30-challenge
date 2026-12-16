'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Headphones,
  HelpCircle,
  Keyboard,
  Layers,
  Plus,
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

type Mode = 'cards' | 'typing' | 'dictation';
type FilterKind = 'all' | 'new' | 'done' | 'hard';

const STREAK_TARGET = 3;

function playWordAudio(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ovoz tizimi mavjud bo'lmasa ham davom etadi
  }
}

export default function VocabArena({ words, dayNumber, onWordsUpdated }: Props) {
  const { notify } = useDay();

  const [mode, setMode] = useState<Mode>('cards');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [search, setSearch] = useState('');
  const [hideTranslations, setHideTranslations] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // Test / diktant holati
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [hint, setHint] = useState(false);
  const [sessionRight, setSessionRight] = useState(0);
  const [sessionAsked, setSessionAsked] = useState(0);

  // Ommaviy so'z qo'shish
  const [adding, setAdding] = useState(false);
  const [bulk, setBulk] = useState('');
  const [savingBulk, setSavingBulk] = useState(false);
  const [error, setError] = useState('');

  const sorted = useMemo(() => {
    return [...words].sort(
      (a, b) =>
        Number(a.learned) - Number(b.learned) ||
        (a.category || '').localeCompare(b.category || '', undefined, { numeric: true }) ||
        a.word.localeCompare(b.word)
    );
  }, [words]);

  const learnedCount = useMemo(() => words.filter((w) => w.learned).length, [words]);
  const hardCount = useMemo(() => words.filter((w) => (w.wrong_count || 0) > 0).length, [words]);

  const queue = useMemo(() => {
    const unlearned = sorted.filter((w) => !w.learned);
    if (unlearned.length > 0) return unlearned;
    // Barcha so'zlar yodlangan bo'lsa, takrorlash uchun barcha so'zlarni navbatga qo'yamiz
    return sorted;
  }, [sorted]);

  const active = queue.length > 0 ? queue[index % queue.length] : undefined;

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sorted.filter((w) => {
      if (filter === 'new' && w.learned) return false;
      if (filter === 'done' && !w.learned) return false;
      if (filter === 'hard' && (w.wrong_count || 0) === 0) return false;
      if (!q) return true;
      return `${w.word} ${w.translation} ${w.example ?? ''}`.toLowerCase().includes(q);
    });
  }, [sorted, filter, search]);

  useEffect(() => {
    if ((mode === 'dictation' || mode === 'typing') && active && result === 'idle') {
      if (mode === 'dictation') {
        playWordAudio(active.word);
      }
    }
  }, [mode, active?.id, result]);

  const handleSpeak = (id: string, text: string) => {
    setSpeakingId(id);
    playWordAudio(text);
    window.setTimeout(() => {
      setSpeakingId((cur) => (cur === id ? null : cur));
    }, 1200);
  };

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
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
    onWordsUpdated();
    return true;
  };

  const handleToggleLearned = async (w: VocabWord) => {
    const nextLearned = !w.learned;
    const ok = await saveWordPatch(w, {
      learned: nextLearned,
      learned_at: nextLearned ? new Date().toISOString() : null,
      correct_streak: nextLearned ? STREAK_TARGET : 0,
    });
    if (ok) {
      if (nextLearned) {
        confetti({ particleCount: 40, spread: 55, origin: { y: 0.7 } });
        notify(`"${w.word}" yodlandi deb belgilandi`, 'success');
      } else {
        notify(`"${w.word}" qolgan so‘zlarga qaytarildi`, 'info');
      }
    }
  };

  const goNextQuestion = useCallback((step = 1) => {
    setIndex((prev) => prev + step);
    setInput('');
    setResult('idle');
    setHint(false);
  }, []);

  const checkAnswer = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!active) return;

      if (result !== 'idle') {
        goNextQuestion(result === 'correct' && !active.learned ? 0 : 1);
        return;
      }

      const typed = input.trim().toLowerCase();
      if (!typed) {
        notify('Avval inglizcha so‘zni yozing', 'info');
        return;
      }

      const expected = active.word.trim().toLowerCase();
      setSessionAsked((c) => c + 1);

      if (typed !== expected) {
        setResult('wrong');
        playWordAudio(active.word);
        notify(`Noto‘g‘ri. To‘g‘ri javob: ${active.word}`, 'error');
        await saveWordPatch(active, {
          correct_streak: 0,
          wrong_count: (active.wrong_count || 0) + 1,
        });
        return;
      }

      setResult('correct');
      setSessionRight((c) => c + 1);
      playWordAudio(active.word);

      const nextStreak = (active.correct_streak || 0) + (hint ? 0 : 1);
      const justLearned = !active.learned && nextStreak >= STREAK_TARGET;

      if (justLearned) {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.65 } });
        notify(`Zo‘r! "${active.word}" ${STREAK_TARGET}/3 ketma-ketlik bilan yodlandi!`, 'success');
      } else {
        notify(
          hint
            ? 'To‘g‘ri (maslahat bilan — ketma-ketlik saqlandi)'
            : `To‘g‘ri! Ketma-ketlik: ${Math.min(STREAK_TARGET, nextStreak)}/${STREAK_TARGET}`,
          'success'
        );
      }

      window.setTimeout(async () => {
        const ok = await saveWordPatch(active, {
          correct_streak: nextStreak,
          review_count: (active.review_count || 0) + 1,
          ...(justLearned ? { learned: true, learned_at: new Date().toISOString() } : {}),
        });
        if (ok) {
          goNextQuestion(justLearned ? 0 : 1);
        } else {
          setResult('idle');
        }
      }, 650);
    },
    [active, result, input, hint, goNextQuestion, notify]
  );

  // Javob tekshirilgandan keyin Enter bosilganda keyingi savolga o'tish
  useEffect(() => {
    if (mode === 'cards' || result === 'idle') return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        checkAnswer();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, result, checkAnswer]);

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
  };

  const progressPct = words.length > 0 ? Math.round((learnedCount / words.length) * 100) : 0;
  const maskedExample =
    active?.example && active.word
      ? active.example.replace(
          new RegExp(active.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
          '______'
        )
      : '';

  return (
    <section className="space-y-7">
      {/* Yuqori statistika kartasi */}
      <div className="rich-card rounded-2xl border border-white/15 bg-white/5 p-6 text-center backdrop-blur-md">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
          <BookOpen className="h-3.5 w-3.5" /> Kunlik 40 ta lug‘at · 3/3 ketma-ketlik
        </span>
        <h1 className="mt-3 text-3xl font-bold uppercase tracking-tight text-white sm:text-4xl">
          {dayNumber}-kun lug‘ati
        </h1>
        <p className="mt-2 text-lg text-white/85">
          <b className="text-amber-300">{learnedCount}</b> / {words.length} so‘z yodlandi ({progressPct}%)
          {hardCount > 0 && (
            <>
              {' '}
              · <b className="text-rose-300">{hardCount}</b> ta xato qilingan
            </>
          )}
        </p>

        <div className="mx-auto mt-4 max-w-xl">
          <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-red-600 via-amber-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Rejim tanlash tugmalari */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMode('cards');
              goNextQuestion(0);
            }}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold uppercase tracking-wide transition ${
              mode === 'cards'
                ? 'bg-red-600 text-white shadow-lg shadow-red-950/50'
                : 'border border-white/15 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span>Kartochkalar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('typing');
              setSessionRight(0);
              setSessionAsked(0);
              goNextQuestion(0);
            }}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold uppercase tracking-wide transition ${
              mode === 'typing'
                ? 'bg-red-600 text-white shadow-lg shadow-red-950/50'
                : 'border border-white/15 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            <span>Yozish testi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('dictation');
              setSessionRight(0);
              setSessionAsked(0);
              goNextQuestion(0);
            }}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold uppercase tracking-wide transition ${
              mode === 'dictation'
                ? 'bg-red-600 text-white shadow-lg shadow-red-950/50'
                : 'border border-white/15 bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
            }`}
          >
            <Headphones className="h-4 w-4" />
            <span>Diktant</span>
          </button>

          <button
            type="button"
            onClick={() => setAdding((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold uppercase tracking-wide transition ${
              adding
                ? 'bg-emerald-600 text-white shadow-lg'
                : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            <Plus className="h-4 w-4" />
            <span>So‘z qo‘shish</span>
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-center text-sm font-semibold text-rose-300">
          {error}
        </p>
      )}

      {/* Ommaviy so'z qo'shish formasi */}
      {adding && (
        <div className="rich-card rounded-2xl border-l-8 border-emerald-500 bg-white p-6 text-slate-800">
          <h2 className="text-lg font-bold text-slate-900">
            {dayNumber}-kun uchun so‘zlarni ommaviy qo‘shish
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Har qatorga <b>so‘z - tarjima</b> (ixtiyoriy: <b>- misol gap</b>) ko‘rinishida yozing.
          </p>
          <textarea
            rows={6}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            placeholder={'inevitable - muqarrar - Change is inevitable.\nresilient - chidamli'}
            className="mt-3 w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 p-3.5 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
          />
          <div className="mt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="cursor-pointer rounded-full border border-slate-200 bg-slate-100 px-5 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={savingBulk}
              onClick={handleBulkAdd}
              className="cursor-pointer rounded-full bg-emerald-600 px-6 py-2 text-sm font-bold text-white shadow transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {savingBulk ? 'Saqlanmoqda...' : 'Bazaga qo‘shish'}
            </button>
          </div>
        </div>
      )}

      {/* Kartochkalar rejimi */}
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
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
                    filter === key
                      ? 'bg-red-600 text-white shadow'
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
                onClick={() => setHideTranslations((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                {hideTranslations ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{hideTranslations ? 'Tarjimani ochish' : 'Tarjimani yashirish'}</span>
              </button>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="So‘z qidirish..."
                  className="rounded-full border border-white/20 bg-white py-1.5 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-red-500 focus:outline-none"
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
                const isSpeaking = speakingId === w.id;
                const streak = Math.min(STREAK_TARGET, w.correct_streak || 0);

                return (
                  <div
                    key={w.id}
                    onClick={() => toggleFlip(w.id)}
                    className={`rich-card group cursor-pointer rounded-2xl border-b-4 p-5 transition ${
                      isFlipped
                        ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 to-white text-slate-900'
                        : w.learned
                          ? 'border-emerald-500 bg-white text-slate-900'
                          : 'border-red-600 bg-white text-slate-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          {w.category || `${dayNumber}-kun`}
                        </span>
                        <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
                          {isFlipped ? w.translation : w.word}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          aria-label="Talaffuzni eshitish"
                          onClick={() => handleSpeak(w.id, w.word)}
                          className={`cursor-pointer rounded-full p-2 transition ${
                            isSpeaking
                              ? 'bg-emerald-500 text-white ring-4 ring-emerald-400/30'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          aria-label={w.learned ? 'Yodlanmagan deb belgilash' : 'Yodlandi deb belgilash'}
                          onClick={() => handleToggleLearned(w)}
                          className={`cursor-pointer rounded-full p-2 transition ${
                            w.learned
                              ? 'bg-emerald-600 text-white shadow'
                              : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {!isFlipped ? (
                      <p
                        className={`mt-2 text-lg font-bold text-red-600 transition ${
                          hideTranslations ? 'select-none blur-sm group-hover:blur-none' : ''
                        }`}
                      >
                        {w.translation}
                      </p>
                    ) : (
                      <p className="mt-2 text-sm font-semibold text-slate-600">
                        Inglizcha: <span className="font-extrabold text-slate-900">{w.word}</span>
                      </p>
                    )}

                    {w.example && (
                      <p className="mt-3 rounded-xl bg-slate-50 p-2.5 text-xs italic leading-relaxed text-slate-600">
                        “{w.example}”
                      </p>
                    )}

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-400">
                      <span>
                        Ketma-ket: <b className="text-slate-700">{streak}/{STREAK_TARGET}</b>
                        {(w.wrong_count || 0) > 0 && (
                          <span className="ml-2 text-rose-600">· Xato: {w.wrong_count}</span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <RotateCw className="h-3 w-3" />
                        {isFlipped ? 'Old tomon' : 'Aylantirish'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Yozish testi va Diktant rejimi */}
      {mode !== 'cards' && (
        <div className="mx-auto max-w-xl">
          {!active ? (
            <div className="rounded-2xl border border-white/15 bg-white/5 p-10 text-center text-white/75">
              {dayNumber}-kun uchun so‘zlar topilmadi. Avval so‘z qo‘shing.
            </div>
          ) : (
            <form
              onSubmit={checkAnswer}
              className="rich-card space-y-5 rounded-3xl border border-slate-200 bg-white p-7 text-center text-slate-900 sm:p-8"
            >
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                <span>
                  {mode === 'dictation' ? 'Diktant rejimi' : 'Yozish testi'} · {(index % queue.length) + 1}/{queue.length}
                </span>
                <span>
                  Sessiya: {sessionRight}/{sessionAsked} · Ketma-ket: {Math.min(STREAK_TARGET, active.correct_streak || 0)}/{STREAK_TARGET}
                </span>
              </div>

              {mode === 'dictation' && (
                <button
                  type="button"
                  aria-label="So‘zni eshitish"
                  onClick={() => handleSpeak(active.id, active.word)}
                  className="mx-auto inline-flex cursor-pointer items-center gap-2 rounded-full bg-red-600 px-6 py-4 text-white shadow-lg shadow-red-600/30 transition hover:scale-105 hover:bg-red-500"
                >
                  <Volume2 className="h-7 w-7" />
                  <span className="text-sm font-bold uppercase tracking-wider">Qayta eshitish</span>
                </button>
              )}

              {mode === 'typing' && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                    Tarjimasi
                  </p>
                  <p className="mt-1 text-3xl font-extrabold text-red-600">{active.translation}</p>
                </div>
              )}

              {mode === 'typing' && maskedExample && (
                <p className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm italic text-slate-600">
                  “{maskedExample}”
                </p>
              )}

              {hint && (
                <p className="rounded-xl bg-amber-50 px-4 py-2 text-sm font-bold text-amber-900">
                  Maslahat: <span className="font-mono">{active.word[0]}</span>… ({active.word.length} belgi)
                </p>
              )}

              <input
                type="text"
                autoFocus
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (result !== 'idle') setResult('idle');
                }}
                placeholder="Inglizcha so‘zni yozing..."
                className={`w-full rounded-2xl border-4 px-4 py-4 text-center text-2xl font-extrabold tracking-wide text-slate-900 transition focus:outline-none ${
                  result === 'correct'
                    ? 'border-emerald-500 bg-emerald-50/40'
                    : result === 'wrong'
                      ? 'border-rose-600 bg-rose-50/40'
                      : 'border-slate-200 bg-slate-50/60 focus:border-red-600 focus:bg-white'
                }`}
              />

              {result === 'wrong' && (
                <p className="text-sm font-semibold text-rose-600">
                  To‘g‘ri javob: <b className="text-base text-slate-900">{active.word}</b> ({active.translation})
                </p>
              )}

              {result === 'correct' && (
                <p className="text-sm font-bold text-emerald-600">
                  To‘g‘ri! ({active.word} — {active.translation})
                </p>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setHint(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-700 transition hover:bg-slate-200"
                >
                  <HelpCircle className="h-4 w-4" />
                  <span>Yordam</span>
                </button>

                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-red-600 px-8 py-3 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-red-600/25 transition hover:bg-red-500 active:scale-95"
                >
                  {result === 'idle' ? 'Tekshirish' : 'Keyingisi →'}
                </button>

                <button
                  type="button"
                  onClick={() => goNextQuestion(1)}
                  className="cursor-pointer rounded-full bg-slate-100 px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-700 transition hover:bg-slate-200"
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
