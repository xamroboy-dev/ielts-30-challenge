'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { supabase, ChallengeDay, GrammarUnit, VocabWord } from '@/lib/supabase';
import VocabArena from '@/components/VocabArena';
import {
  BookOpen,
  Film,
  Flame,
  CheckCircle2,
  Circle,
  Plus,
  Calendar,
  Target,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  FileText,
  ChevronRight,
  Trophy,
  Sun,
  CheckSquare,
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function ChallengeDashboard() {
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [days, setDays] = useState<ChallengeDay[]>([]);
  const [units, setUnits] = useState<GrammarUnit[]>([]);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [globalStats, setGlobalStats] = useState({
    totalUnitsDone: 0,
    totalWordsDone: 0,
  });
  const [loading, setLoading] = useState(true);

  // Daily Check-in / Protocol states
  const [journalNote, setJournalNote] = useState('');
  const [savingJournal, setSavingJournal] = useState(false);
  const [expandedUnitId, setExpandedUnitId] = useState<number | null>(null);
  const [unitNoteDraft, setUnitNoteDraft] = useState('');

  // Episode states
  const [newPhrase, setNewPhrase] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [episodeTitle, setEpisodeTitle] = useState('');

  // Deep Work Focus Timer (50 min study block)
  const [secondsLeft, setSecondsLeft] = useState(50 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          confetti({ particleCount: 50, spread: 70 });
          return 50 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [daysRes, unitsRes, wordsRes, doneUnitsCount, doneWordsCount] = await Promise.all([
      supabase.from('challenge_days').select('*').order('day_number'),
      supabase.from('grammar_units').select('*').eq('day_number', selectedDay).order('unit_number'),
      supabase
        .from('vocabulary_words')
        .select('*')
        .eq('day_number', selectedDay)
        .order('created_at', { ascending: true }),
      supabase.from('grammar_units').select('id', { count: 'exact', head: true }).eq('is_completed', true),
      supabase.from('vocabulary_words').select('id', { count: 'exact', head: true }).eq('learned', true),
    ]);

    if (daysRes.data) {
      setDays(daysRes.data);
      const cur = daysRes.data.find((d) => d.day_number === selectedDay);
      if (cur) {
        setEpisodeTitle(cur.episode_title || '');
        setJournalNote(cur.journal_note || '');
      }
    }
    if (unitsRes.data) setUnits(unitsRes.data);
    if (wordsRes.data) setWords(wordsRes.data);
    setGlobalStats({
      totalUnitsDone: doneUnitsCount.count || 0,
      totalWordsDone: doneWordsCount.count || 0,
    });
    setLoading(false);
  }, [selectedDay]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const currentDayObj = days.find((d) => d.day_number === selectedDay);

  const toggleUnit = async (unit: GrammarUnit) => {
    const nextState = !unit.is_completed;
    await supabase
      .from('grammar_units')
      .update({
        is_completed: nextState,
        completed_at: nextState ? new Date().toISOString() : null,
      })
      .eq('id', unit.id);
    if (nextState) confetti({ particleCount: 25, spread: 50, origin: { y: 0.7 } });
    fetchAll();
  };

  const saveUnitNote = async (unitId: number) => {
    await supabase.from('grammar_units').update({ notes: unitNoteDraft }).eq('id', unitId);
    setExpandedUnitId(null);
    fetchAll();
  };

  const saveDailyJournal = async () => {
    setSavingJournal(true);
    await supabase
      .from('challenge_days')
      .update({ journal_note: journalNote })
      .eq('day_number', selectedDay);
    setSavingJournal(false);
    fetchAll();
  };

  const toggleEpisodeWatched = async () => {
    if (!currentDayObj) return;
    const next = !currentDayObj.episode_watched;
    await supabase
      .from('challenge_days')
      .update({ episode_watched: next, episode_title: episodeTitle })
      .eq('day_number', selectedDay);
    if (next) confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
    fetchAll();
  };

  const addPhrase = async () => {
    if (!currentDayObj || !newPhrase.trim() || !newMeaning.trim()) return;
    const updated = [
      ...(currentDayObj.episode_phrases || []),
      { phrase: newPhrase.trim(), meaning: newMeaning.trim() },
    ];
    await supabase
      .from('challenge_days')
      .update({ episode_phrases: updated, episode_title: episodeTitle })
      .eq('day_number', selectedDay);
    setNewPhrase('');
    setNewMeaning('');
    fetchAll();
  };

  const learnedToday = words.filter((w) => w.learned).length;
  const completedUnits = units.filter((u) => u.is_completed).length;
  const watchedEpisodes = days.filter((d) => d.episode_watched).length;

  // Kunlik umumiy foiz (Grammatika 35% + Vocab 45% + Seriya 20%)
  const grammarPct = units.length > 0 ? (completedUnits / units.length) * 35 : 0;
  const vocabPct = words.length > 0 ? (learnedToday / words.length) * 45 : 0;
  const epPct = currentDayObj?.episode_watched ? 20 : 0;
  const todayScore = Math.round(grammarPct + vocabPct + epPct);

  // Umumiy 30 kunlik progress
  const overallProgress = Math.round(
    ((globalStats.totalUnitsDone / 145) * 35 +
      (globalStats.totalWordsDone / 1200) * 45 +
      (watchedEpisodes / 30) * 20)
  );

  return (
    <main className="min-h-screen bg-[#070B14] text-slate-100 pb-20 selection:bg-emerald-500/30">
      {/* Ambient Background Glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
        <div className="absolute top-20 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      </div>

      {/* Top Glass Navigation */}
      <header className="border-b border-slate-800/80 bg-[#070B14]/85 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-black tracking-tight text-white">
                  IELTS 7.5 · 30-DAY SPRINT
                </h1>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400">
                  TARGET: BAND 7.5+
                </span>
              </div>
              <p className="text-xs text-slate-400">
                145 Rahmatov Units · 1,200 Academic Vocab · 30 Episodes
              </p>
            </div>
          </div>

          {/* Focus Timer + Day Badge */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-800 px-3.5 py-2 rounded-2xl">
              <Clock className="w-4 h-4 text-amber-400" />
              <span className="font-mono text-sm font-extrabold text-white">
                {formatTimer(secondsLeft)}
              </span>
              <button
                onClick={() => setTimerRunning(!timerRunning)}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400"
                title={timerRunning ? 'Pauza' : 'Fokus taymerni boshlash'}
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(50 * 60);
                }}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400"
                title="Qayta o'rnatish"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2 bg-emerald-950/50 border border-emerald-500/30 px-4 py-2 rounded-2xl">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span className="text-sm font-black text-emerald-300">{selectedDay} / 30-kun</span>
            </div>
          </div>
        </div>
      </header>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* HERO COMMAND CENTER + DAILY ENTRY TEMPLATE (KIRISH SHABLONI) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Chap: Kunlik Kirish Shabloni (Daily Protocol) */}
          <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800/90 p-6 shadow-2xl flex flex-col justify-between space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-xs font-bold mb-2">
                  <Sun className="w-3.5 h-3.5" /> KUNLIK KIRISH SHABLONI · {selectedDay}-KUN PROTOKOLI
                </div>
                <h2 className="text-2xl font-black text-white tracking-tight">
                  Bugungi 3 ta asosiy vazifa rejasi
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Har bir bo‘limni bajarganingiz sari kunlik samaradorlik ko‘rsatkichi avtomatik oshadi.
                </p>
              </div>

              {/* Today Score Circle Badge */}
              <div className="flex items-center gap-3 bg-slate-950/90 border border-slate-800 px-4 py-3 rounded-2xl">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                    Bugungi natija
                  </div>
                  <div className="text-2xl font-black text-emerald-400">{todayScore}%</div>
                </div>
                <Trophy
                  className={`w-7 h-7 ${
                    todayScore === 100 ? 'text-amber-400' : 'text-slate-700'
                  }`}
                />
              </div>
            </div>

            {/* 3-Step Daily Checklist Template */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-slate-950/90 border border-slate-800/90 p-3.5">
                <div className="flex items-center justify-between text-xs text-amber-400 font-bold">
                  <span>1. GRAMMATIKA</span>
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-white mt-1">
                  {completedUnits} / {units.length || 5} unit
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{
                      width: `${units.length ? (completedUnits / units.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-slate-950/90 border border-slate-800/90 p-3.5">
                <div className="flex items-center justify-between text-xs text-emerald-400 font-bold">
                  <span>2. VOCABULARY</span>
                  <Target className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-white mt-1">
                  {learnedToday} / {words.length} so‘z
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{
                      width: `${words.length ? (learnedToday / words.length) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-slate-950/90 border border-slate-800/90 p-3.5">
                <div className="flex items-center justify-between text-xs text-indigo-400 font-bold">
                  <span>3. LISTENING / KINO</span>
                  <Film className="w-4 h-4" />
                </div>
                <div className="text-lg font-extrabold text-white mt-1">
                  {currentDayObj?.episode_watched ? 'Ko‘rildi ✓' : `${selectedDay}-seriya`}
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full mt-2 overflow-hidden">
                  <div
                    className="h-full bg-indigo-400 transition-all"
                    style={{ width: currentDayObj?.episode_watched ? '100%' : '0%' }}
                  />
                </div>
              </div>
            </div>

            {/* Daily Reflection / Morning-Evening Note Template */}
            <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  {selectedDay}-kun maqsadi va kechki xulosa (Kunlik qayd):
                </span>
                <button
                  onClick={saveDailyJournal}
                  disabled={savingJournal}
                  className="px-3 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 transition"
                >
                  {savingJournal ? 'Saqlanmoqda...' : 'Qaydni saqlash'}
                </button>
              </div>
              <input
                type="text"
                value={journalNote}
                onChange={(e) => setJournalNote(e.target.value)}
                onBlur={saveDailyJournal}
                placeholder="Masalan: 04:30 da turdim. Unit 1-5 tugadi, 40 ta so'zdan 35 tasini yodladim..."
                className="w-full bg-transparent text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none"
              />
            </div>
          </div>

          {/* O'ng: Umumiy 30 Kunlik Strategik Ko'rsatkichlar */}
          <div className="lg:col-span-5 rounded-3xl bg-slate-900/80 border border-slate-800/90 p-6 shadow-2xl flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  UMUMIY MARAFON STATISTIKASI
                </div>
                <h3 className="text-xl font-black text-white mt-0.5">
                  30 Kunlik O‘sish ({overallProgress}%)
                </h3>
              </div>
              <span className="px-3 py-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-xs font-extrabold text-indigo-300">
                {watchedEpisodes} / 30 kun
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Rahmatov Grammatika</div>
                  <div className="text-base font-extrabold text-white">
                    {globalStats.totalUnitsDone}{' '}
                    <span className="text-xs font-normal text-slate-500">/ 145 unit</span>
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-400">
                  {Math.round((globalStats.totalUnitsDone / 145) * 100)}%
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Akademik So‘z Boyligi</div>
                  <div className="text-base font-extrabold text-emerald-400">
                    {globalStats.totalWordsDone}{' '}
                    <span className="text-xs font-normal text-slate-500">/ 1,200 so‘z</span>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-400">
                  {Math.round((globalStats.totalWordsDone / 1200) * 100)}%
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-400">Inglizcha Serial / Kino</div>
                  <div className="text-base font-extrabold text-indigo-400">
                    {watchedEpisodes}{' '}
                    <span className="text-xs font-normal text-slate-500">/ 30 qism</span>
                  </div>
                </div>
                <span className="text-xs font-bold text-indigo-400">
                  {Math.round((watchedEpisodes / 30) * 100)}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 30 KUNLIK INTERAKTIV XARITA */}
        <section className="rounded-3xl bg-slate-900/70 border border-slate-800/90 p-5">
          <div className="flex items-center justify-between mb-3.5">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              30 Kunlik Yo‘l Xaritasi (Kunni tanlang)
            </span>
            <div className="flex items-center gap-4 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Tanlangan kun
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-900 border border-emerald-500/50" />{' '}
                Yakunlangan
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-15 gap-2">
            {Array.from({ length: 30 }, (_, i) => i + 1).map((dayNum) => {
              const dObj = days.find((d) => d.day_number === dayNum);
              const isSelected = dayNum === selectedDay;
              const isWatched = dObj?.episode_watched;
              return (
                <button
                  key={dayNum}
                  onClick={() => setSelectedDay(dayNum)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition-all ${
                    isSelected
                      ? 'bg-emerald-600 border-emerald-300 text-white scale-105 shadow-lg shadow-emerald-600/30'
                      : isWatched
                      ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:border-emerald-400'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>
        </section>

        {/* GRAMMATIKA VA KINO AMALIYOTI (2 USTUNLI BENTO) */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 1. Rahmatov Grammatika (Eslatma qo'shish imkoniyati bilan) */}
          <div className="rounded-3xl bg-slate-900/80 border border-slate-800/90 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-400" /> Rahmatov Grammatika ({selectedDay}-kun)
              </h2>
              <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                {completedUnits} / {units.length} bajarildi
              </span>
            </div>

            {loading ? (
              <p className="text-xs text-slate-500 py-6">Yuklanmoqda...</p>
            ) : (
              <div className="space-y-2.5">
                {units.map((u) => {
                  const isExpanded = expandedUnitId === u.id;
                  return (
                    <div
                      key={u.id}
                      className={`rounded-2xl border transition ${
                        u.is_completed
                          ? 'bg-emerald-950/25 border-emerald-500/40'
                          : 'bg-slate-950 border-slate-800/90'
                      }`}
                    >
                      <div className="p-3.5 flex items-center justify-between gap-3">
                        <button
                          onClick={() => toggleUnit(u)}
                          className="flex items-center gap-3 text-left flex-1"
                        >
                          {u.is_completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-600 shrink-0" />
                          )}
                          <div>
                            <div className="text-[11px] font-bold text-amber-400">
                              Unit {u.unit_number}
                            </div>
                            <div
                              className={`text-sm font-bold ${
                                u.is_completed ? 'line-through text-slate-400' : 'text-slate-100'
                              }`}
                            >
                              {u.title}
                            </div>
                          </div>
                        </button>

                        <button
                          onClick={() => {
                            if (isExpanded) {
                              setExpandedUnitId(null);
                            } else {
                              setExpandedUnitId(u.id);
                              setUnitNoteDraft(u.notes || '');
                            }
                          }}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition ${
                            u.notes
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <FileText className="w-3 h-3" /> {u.notes ? 'Qayd bor' : 'Qoida'}
                          <ChevronRight
                            className={`w-3 h-3 transition-transform ${
                              isExpanded ? 'rotate-90' : ''
                            }`}
                          />
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="px-4 pb-3.5 pt-1 border-t border-slate-800/80 space-y-2">
                          <textarea
                            rows={2}
                            value={unitNoteDraft}
                            onChange={(e) => setUnitNoteDraft(e.target.value)}
                            placeholder="Shu unit bo'yicha asosiy qoida yoki misol yozib qo'ying..."
                            className="w-full rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                          />
                          <div className="flex justify-end">
                            <button
                              onClick={() => saveUnitNote(u.id)}
                              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold text-white"
                            >
                              Saqlash
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Kino / Serial Amaliyoti */}
          <div className="rounded-3xl bg-slate-900/80 border border-slate-800/90 p-6 shadow-xl flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Film className="w-5 h-5 text-indigo-400" /> {selectedDay}-Seriya Amaliyoti
                </h2>
                <button
                  onClick={toggleEpisodeWatched}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    currentDayObj?.episode_watched
                      ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {currentDayObj?.episode_watched ? '✓ Ko‘rib bo‘lindi' : 'Ko‘rdim deb belgilash'}
                </button>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Serial / Film qismi nomi
                </label>
                <input
                  type="text"
                  value={episodeTitle}
                  onChange={(e) => setEpisodeTitle(e.target.value)}
                  onBlur={async () => {
                    await supabase
                      .from('challenge_days')
                      .update({ episode_title: episodeTitle })
                      .eq('day_number', selectedDay);
                  }}
                  placeholder="Masalan: Friends S01E01 yoki Sherlock S01E01..."
                  className="w-full rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <div className="text-xs font-bold text-slate-300 mb-2">
                  Kinodan yozib olingan jonli iboralar (Slang & Idioms):
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {(currentDayObj?.episode_phrases || []).length === 0 ? (
                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-500 italic text-center">
                      Seriyani ko‘rish davomida eshitgan yangi iboralaringizni shu yerga qo‘shing.
                    </div>
                  ) : (
                    currentDayObj?.episode_phrases.map((p, i) => (
                      <div
                        key={i}
                        className="px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="font-bold text-indigo-300">{p.phrase}</span>
                        <span className="text-slate-400">{p.meaning}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-800/80">
              <input
                type="text"
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                placeholder="Inglizcha ibora..."
                className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <input
                type="text"
                value={newMeaning}
                onChange={(e) => setNewMeaning(e.target.value)}
                placeholder="O‘zbekcha ma’nosi..."
                className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
              <button
                onClick={addPhrase}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* 3. VOCAB ARENA (1200 SO'Z) */}
        <VocabArena words={words} dayNumber={selectedDay} onWordsUpdated={fetchAll} />
      </div>
    </main>
  );
}
