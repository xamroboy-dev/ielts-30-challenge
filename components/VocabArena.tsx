'use client';

import React, { useState, useMemo } from 'react';
import { supabase, VocabWord } from '@/lib/supabase';
import {
  Volume2,
  CheckCircle2,
  Sparkles,
  Keyboard,
  Headphones,
  LayoutGrid,
  Plus,
  RotateCcw,
  Award,
  Search,
  Eye,
  EyeOff,
  ArrowRight,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface VocabArenaProps {
  words: VocabWord[];
  dayNumber: number;
  onWordsUpdated: () => void;
}

type Mode = 'cards' | 'typing' | 'dictation';

export default function VocabArena({ words, dayNumber, onWordsUpdated }: VocabArenaProps) {
  const [mode, setMode] = useState<Mode>('cards');
  const [filter, setFilter] = useState<'all' | 'unlearned' | 'learned'>('all');
  const [search, setSearch] = useState('');
  const [hideTranslations, setHideTranslations] = useState(false);

  // Test & Dictation states
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [showHint, setShowHint] = useState(false);

  // Bulk add modal
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [savingBulk, setSavingBulk] = useState(false);

  const speak = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-GB';
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  const filteredWords = useMemo(() => {
    return words.filter((w) => {
      const matchesFilter =
        filter === 'all' ? true : filter === 'learned' ? w.learned : !w.learned;
      const matchesSearch =
        !search.trim() ||
        w.word.toLowerCase().includes(search.toLowerCase()) ||
        w.translation.toLowerCase().includes(search.toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [words, filter, search]);

  const practiceQueue = useMemo(() => {
    const unlearned = words.filter((w) => !w.learned);
    return unlearned.length > 0 ? unlearned : words;
  }, [words]);

  const activeWord = practiceQueue[currentIndex % Math.max(practiceQueue.length, 1)];

  const toggleLearnedManually = async (word: VocabWord) => {
    const nextLearned = !word.learned;
    await supabase
      .from('vocabulary_words')
      .update({
        learned: nextLearned,
        learned_at: nextLearned ? new Date().toISOString() : null,
        correct_streak: nextLearned ? 3 : 0,
      })
      .eq('id', word.id);
    if (nextLearned) confetti({ particleCount: 20, spread: 45, origin: { y: 0.7 } });
    onWordsUpdated();
  };

  const handleCheckAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWord || !userInput.trim()) return;

    const cleanInput = userInput.trim().toLowerCase();
    const cleanTarget = activeWord.word.trim().toLowerCase();

    if (cleanInput === cleanTarget) {
      setFeedback('correct');
      const nextStreak = showHint ? activeWord.correct_streak : (activeWord.correct_streak || 0) + 1;
      const isNowLearned = nextStreak >= 3 || activeWord.learned;

      await supabase
        .from('vocabulary_words')
        .update({
          correct_streak: nextStreak,
          learned: isNowLearned,
          learned_at: isNowLearned && !activeWord.learned ? new Date().toISOString() : activeWord.learned_at,
          review_count: (activeWord.review_count || 0) + 1,
        })
        .eq('id', activeWord.id);

      if (isNowLearned && !activeWord.learned) {
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.65 } });
      }

      setTimeout(() => {
        setFeedback('idle');
        setUserInput('');
        setShowHint(false);
        setCurrentIndex((prev) => prev + 1);
        onWordsUpdated();
      }, 650);
    } else {
      setFeedback('wrong');
      await supabase
        .from('vocabulary_words')
        .update({
          correct_streak: 0,
          wrong_count: (activeWord.wrong_count || 0) + 1,
        })
        .eq('id', activeWord.id);
    }
  };

  const handleBulkInsert = async () => {
    if (!bulkText.trim()) return;
    setSavingBulk(true);
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const payload = lines
      .map((line) => {
        const parts = line.split(/[-–—:|]/);
        const word = parts[0]?.trim();
        const translation = parts.slice(1).join('-').trim() || 'Tarjima kiritilmagan';
        if (!word) return null;
        return {
          day_number: dayNumber,
          word,
          translation,
          example: '',
          category: `Day ${dayNumber} Custom`,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (payload.length > 0) {
      await supabase.from('vocabulary_words').insert(payload);
    }
    setBulkText('');
    setSavingBulk(false);
    setShowBulkModal(false);
    onWordsUpdated();
  };

  const learnedCount = words.filter((w) => w.learned).length;
  const pct = words.length > 0 ? Math.round((learnedCount / words.length) * 100) : 0;

  return (
    <section className="rounded-3xl bg-slate-900/75 border border-slate-800/90 backdrop-blur-xl p-6 shadow-2xl space-y-6">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
              VOCAB ARENA · {dayNumber}-KUN
            </span>
            <span className="text-xs text-slate-400">
              {learnedCount} / {words.length} yodlandi ({pct}%)
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-white mt-1.5">
            Kunlik 40 ta IELTS Akademik So‘zlar
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              onClick={() => setMode('cards')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                mode === 'cards'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Kartochkalar
            </button>
            <button
              onClick={() => {
                setMode('typing');
                setFeedback('idle');
                setUserInput('');
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                mode === 'typing'
                  ? 'bg-amber-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" /> Yozish testi
            </button>
            <button
              onClick={() => {
                setMode('dictation');
                setFeedback('idle');
                setUserInput('');
                if (activeWord) speak(activeWord.word);
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                mode === 'dictation'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" /> Dictation
            </button>
          </div>

          <button
            onClick={() => setShowBulkModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" /> So‘z qo‘shish
          </button>
        </div>
      </div>

      {/* MODE 1: SMART CARDS */}
      {mode === 'cards' && (
        <div className="space-y-4">
          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['all', 'unlearned', 'learned'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilter(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    filter === tab
                      ? 'bg-slate-800 border-emerald-500/40 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab === 'all'
                    ? `Barchasi (${words.length})`
                    : tab === 'unlearned'
                    ? `Yodlanmagan (${words.length - learnedCount})`
                    : `Yodlangan (${learnedCount})`}
                </button>
              ))}
              <button
                onClick={() => setHideTranslations(!hideTranslations)}
                className="ml-1 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-400 hover:text-white"
                title="O'zingizni sinash uchun tarjimalarni yashirish"
              >
                {hideTranslations ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                {hideTranslations ? 'Tarjimani ochish' : 'Tarjimani yashirish'}
              </button>
            </div>

            <div className="relative sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="So‘z yoki ma’no qidirish..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {filteredWords.length === 0 ? (
            <div className="text-center py-12 text-xs text-slate-500 bg-slate-950/60 rounded-2xl border border-slate-800/80">
              Ushbu filtr bo‘yicha so‘z topilmadi.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pr-1">
              {filteredWords.map((w) => (
                <div
                  key={w.id}
                  className={`group relative rounded-2xl p-4 border transition-all ${
                    w.learned
                      ? 'bg-emerald-950/20 border-emerald-500/35'
                      : 'bg-slate-950/90 border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-extrabold text-white tracking-tight">
                          {w.word}
                        </span>
                        <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400">
                          {Math.min(w.correct_streak || 0, 3)}/3
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1 font-medium transition ${
                          hideTranslations
                            ? 'blur-sm select-none text-slate-500 group-hover:blur-none group-hover:text-emerald-300'
                            : 'text-emerald-300/90'
                        }`}
                      >
                        {w.translation}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => speak(w.word)}
                        className="p-2 rounded-xl bg-slate-900 hover:bg-indigo-600/20 border border-slate-800 text-indigo-400 transition"
                        title="Talaffuzni eshitish"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleLearnedManually(w)}
                        className={`p-2 rounded-xl border transition ${
                          w.learned
                            ? 'bg-emerald-600 border-emerald-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-emerald-400'
                        }`}
                        title={w.learned ? 'Yodlangan' : 'Yodlandi deb belgilash'}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {w.example && (
                    <p className="text-[11px] text-slate-400 italic mt-2.5 pt-2 border-t border-slate-800/70 line-clamp-2">
                      “{w.example}”
                    </p>
                  )}
                  {w.category && (
                    <div className="mt-2 text-[10px] text-slate-500 font-mono">{w.category}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODE 2 & 3: ACTIVE RECALL TYPING & DICTATION */}
      {(mode === 'typing' || mode === 'dictation') && activeWord && (
        <div className="max-w-xl mx-auto py-6">
          <div className="rounded-3xl bg-slate-950 border border-slate-800 p-6 sm:p-8 text-center space-y-5 shadow-inner">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Mashq: {(currentIndex % practiceQueue.length) + 1} / {practiceQueue.length}
              </span>
              <span className="text-amber-400 font-bold">
                Ketma-ket to‘g‘ri: {activeWord.correct_streak || 0} / 3
              </span>
            </div>

            {mode === 'typing' ? (
              <div className="space-y-2 py-2">
                <div className="text-xs uppercase tracking-wider text-slate-500">
                  O‘zbekcha ma’nosi
                </div>
                <div className="text-2xl font-extrabold text-emerald-400">
                  {activeWord.translation}
                </div>
                {activeWord.example && (
                  <p className="text-xs text-slate-400 italic pt-1">
                    “
                    {activeWord.example.replace(
                      new RegExp(activeWord.word, 'gi'),
                      '________'
                    )}
                    ”
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3 py-3">
                <div className="text-xs uppercase tracking-wider text-indigo-400 font-bold">
                  Audio Dictation · Eshitib yozing
                </div>
                <button
                  type="button"
                  onClick={() => speak(activeWord.word)}
                  className="mx-auto w-16 h-16 rounded-2xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300 transition"
                >
                  <Volume2 className="w-8 h-8" />
                </button>
                <p className="text-xs text-slate-400">
                  Ma’nosi: <span className="text-slate-200">{activeWord.translation}</span>
                </p>
              </div>
            )}

            {showHint && (
              <div className="text-xs font-mono text-amber-300 bg-amber-950/40 border border-amber-500/30 py-2 px-3 rounded-xl">
                Yordam: {activeWord.word[0]}
                {' _ '.repeat(Math.max(activeWord.word.length - 2, 1))}
                {activeWord.word[activeWord.word.length - 1]} ({activeWord.word.length} harf)
              </div>
            )}

            <form onSubmit={handleCheckAnswer} className="space-y-3">
              <input
                type="text"
                autoFocus
                value={userInput}
                onChange={(e) => {
                  setUserInput(e.target.value);
                  if (feedback !== 'idle') setFeedback('idle');
                }}
                placeholder="Inglizcha so‘zni yozing..."
                className={`w-full text-center text-lg font-bold rounded-2xl px-4 py-3.5 bg-slate-900 border focus:outline-none transition ${
                  feedback === 'correct'
                    ? 'border-emerald-500 text-emerald-300 bg-emerald-950/30'
                    : feedback === 'wrong'
                    ? 'border-rose-500 text-rose-300 bg-rose-950/30'
                    : 'border-slate-700 text-white focus:border-indigo-500'
                }`}
              />

              {feedback === 'wrong' && (
                <p className="text-xs text-rose-400">
                  Xato! To‘g‘ri javob: <strong className="underline">{activeWord.word}</strong>
                </p>
              )}

              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowHint(true)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  <Sparkles className="w-3.5 h-3.5 inline mr-1 text-amber-400" /> Yordam
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-extrabold text-white shadow-lg shadow-emerald-600/20 flex items-center gap-1.5"
                >
                  Tekshirish <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback('idle');
                    setUserInput('');
                    setShowHint(false);
                    setCurrentIndex((prev) => prev + 1);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400 hover:text-white"
                  title="Keyingi so'z"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Add Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-400" /> {dayNumber}-kunga yangi so‘zlar qo‘shish
              </h3>
              <button
                onClick={() => setShowBulkModal(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Yopish ✕
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Har bir qatorga <code className="text-emerald-400">so‘z - tarjima</code> shaklida yozing:
            </p>
            <textarea
              rows={6}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={`inevitable - muqarrar\nsubstantial - sezilarli, katta`}
              className="w-full rounded-2xl bg-slate-950 border border-slate-800 p-3.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs text-slate-300"
              >
                Bekor qilish
              </button>
              <button
                onClick={handleBulkInsert}
                disabled={savingBulk}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white"
              >
                {savingBulk ? 'Saqlanmoqda...' : 'Bazaga saqlash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
