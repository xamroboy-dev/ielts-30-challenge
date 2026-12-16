'use client';

import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { BookOpen, CheckCircle2, Sparkles } from 'lucide-react';
import { supabase, GrammarUnit } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

const TOTAL_BOOK_UNITS = 145;
const SENTENCES_PER_UNIT = 6;
const DAILY_SENTENCE_TARGET = 30;

type UnitPatch = Partial<GrammarUnit> & {
  completed_at?: string | null;
};

function isCorruptedOrPdfLine(line: string): boolean {
  const s = line.trim();
  if (!s) return true;
  if (/^\[PDF:.*\]$/i.test(s) || /^\[.*—\s*\d+-kun\]$/i.test(s)) return true;
  if (/^---\s*\d+-bet\s*---$/i.test(s)) return true;
  if (/^(\d+(\.\d+)?\s+){4,}\d+(\.\d+)?/.test(s)) return true;

  // PDF kodlari va buzilgan baytlarda ko'p uchraydigan maxsus belgilar
  const weirdSymbols = s.match(/[=[\]{}|%~^\\<>`]/g) ?? [];
  if (weirdSymbols.length >= 2) return true;

  // Satrda oddiy bo'lmagan belgilar ulushi juda yuqori bo'lsa
  const nonStandard = s.match(/[^A-Za-z0-9\u0400-\u04FF\s.,!?'"()\-:;/]/g) ?? [];
  if (nonStandard.length >= 3) return true;

  return false;
}

function parseSentences(raw: string | null | undefined): string[] {
  const lines = (raw ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !isCorruptedOrPdfLine(line));

  return Array.from({ length: SENTENCES_PER_UNIT }, (_, i) => lines[i] ?? '');
}

function serializeSentences(list: string[]): string {
  return list
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !isCorruptedOrPdfLine(s))
    .join('\n');
}

export default function Grammar() {
  const { day, notify } = useDay();
  const [units, setUnits] = useState<GrammarUnit[]>([]);
  const [allUnits, setAllUnits] = useState<GrammarUnit[]>([]);
  const [sentencesMap, setSentencesMap] = useState<Record<number, string[]>>({});
  const [status, setStatus] = useState('Yuklanmoqda...');

  const loadData = useCallback(async () => {
    setStatus('Yuklanmoqda...');
    const [dayRes, allRes] = await Promise.all([
      supabase.from('grammar_units').select('*').eq('day_number', day).order('unit_number'),
      supabase.from('grammar_units').select('*').order('unit_number'),
    ]);

    if (dayRes.error || allRes.error) {
      setStatus('Unitlar yuklanmadi. Sahifani yangilang.');
      return;
    }

    const dayList = (dayRes.data ?? []) as GrammarUnit[];
    const allList = (allRes.data ?? []) as GrammarUnit[];

    setUnits(dayList);
    setAllUnits(allList);

    const nextMap: Record<number, string[]> = {};
    dayList.forEach((u) => {
      nextMap[u.id] = parseSentences(u.notes);
    });
    setSentencesMap(nextMap);
    setStatus('');
  }, [day]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fireFullDayCelebration = useCallback(() => {
    confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } });
    notify(`${day}-kun grammatika unitlari va gaplari to‘liq tugatildi!`, 'success');
  }, [day, notify]);

  const updateUnit = async (u: GrammarUnit, patch: UnitPatch) => {
    const dbPatch: Record<string, unknown> = { ...patch };
    const { error } = await supabase.from('grammar_units').update(dbPatch).eq('id', u.id);
    if (error) {
      setStatus('Saqlanmadi. Qayta urinib ko‘ring.');
      notify('Saqlashda xatolik yuz berdi', 'error');
      return;
    }

    setStatus('');
    const updatedDayList = units.map((x) => (x.id === u.id ? { ...x, ...patch } : x));
    setUnits(updatedDayList);
    setAllUnits((prev) => prev.map((x) => (x.id === u.id ? { ...x, ...patch } : x)));

    if (patch.is_completed) {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
      const allDoneNow = updatedDayList.length > 0 && updatedDayList.every((item) => item.is_completed);
      if (allDoneNow) {
        setTimeout(fireFullDayCelebration, 250);
      } else {
        notify(`Unit ${u.unit_number} bajarildi deb belgilandi`, 'success');
      }
    } else if ('notes' in patch) {
      notify(`Unit ${u.unit_number} gaplari saqlandi`, 'success');
    }
  };

  const handleSentenceChange = (unitId: number, idx: number, value: string) => {
    setSentencesMap((prev) => {
      const current = prev[unitId] ?? Array(SENTENCES_PER_UNIT).fill('');
      const updated = [...current];
      updated[idx] = value;
      return { ...prev, [unitId]: updated };
    });
  };

  const handleSentenceBlur = (u: GrammarUnit) => {
    const currentList = sentencesMap[u.id] ?? Array(SENTENCES_PER_UNIT).fill('');
    const serialized = serializeSentences(currentList);
    if (serialized !== serializeSentences(parseSentences(u.notes))) {
      updateUnit(u, { notes: serialized });
    }
  };

  const dayDoneCount = units.filter((u) => u.is_completed).length;
  const totalBookDone = allUnits.filter((u) => u.is_completed).length;
  const totalBookCount = Math.max(TOTAL_BOOK_UNITS, allUnits.length);
  const overallPct = Math.min(100, Math.round((totalBookDone / totalBookCount) * 100));

  const todayWrittenSentences = units.reduce((sum, u) => {
    const list = sentencesMap[u.id] ?? parseSentences(u.notes);
    return sum + list.filter((s) => s.trim().length > 0).length;
  }, 0);
  const dailySentenceTarget = Math.max(DAILY_SENTENCE_TARGET, units.length * SENTENCES_PER_UNIT);

  return (
    <section className="space-y-7">
      <div className="rich-card rounded-2xl border border-white/15 bg-white/5 p-6 text-center backdrop-blur-md">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
          <BookOpen className="h-3.5 w-3.5" /> Faxriddin Rahmatov · Har unitga 6 ta inglizcha gap
        </span>
        <h1 className="mt-3 text-3xl font-bold uppercase tracking-tight text-white sm:text-4xl">
          {day}-kun grammatikasi
        </h1>
        <p className="mt-2 text-lg text-white/85">
          Unitlar: <b className="text-amber-300">{dayDoneCount}</b> / {units.length} · Gaplar:{' '}
          <b className="text-emerald-300">
            {todayWrittenSentences} / {dailySentenceTarget}
          </b>{' '}
          · Kitob: <b>{totalBookDone} / {totalBookCount}</b> ({overallPct}%)
        </p>

        <div className="mx-auto mt-4 max-w-xl">
          <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-300 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.round((todayWrittenSentences / dailySentenceTarget) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {status && (
        <p role="status" className="text-center text-sm font-semibold text-amber-200">
          {status}
        </p>
      )}

      {units.length === 0 && !status ? (
        <div className="rounded-2xl border border-white/15 bg-white/5 p-10 text-center text-white/75">
          {day}-kun uchun grammatika unitlari topilmadi.
        </div>
      ) : (
        <div className="space-y-5">
          {units.map((u) => {
            const done = !!u.is_completed;
            const list = sentencesMap[u.id] ?? parseSentences(u.notes);
            const filledCount = list.filter((s) => s.trim().length > 0).length;

            return (
              <div
                key={u.id}
                className={`rich-card rounded-2xl border-l-8 bg-white p-6 text-slate-800 ${
                  done ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-red-600'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-block rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-red-600">
                        Unit {u.unit_number}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${
                          filledCount >= SENTENCES_PER_UNIT
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {filledCount} / {SENTENCES_PER_UNIT} gap
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-2xl font-bold text-slate-900">{u.title}</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      updateUnit(u, {
                        is_completed: !done,
                        completed_at: !done ? new Date().toISOString() : null,
                      })
                    }
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 font-bold text-white shadow transition active:scale-95 ${
                      done
                        ? 'bg-emerald-600 hover:bg-emerald-500'
                        : 'bg-red-600 hover:bg-red-500'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-4 w-4" />}
                    <span>{done ? 'Tugatildi' : 'Tugatdim'}</span>
                  </button>
                </div>

                <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {list.map((sentence, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                        {idx + 1}
                      </span>
                      <input
                        type="text"
                        value={sentence}
                        onChange={(e) => handleSentenceChange(u.id, idx, e.target.value)}
                        onBlur={() => handleSentenceBlur(u)}
                        placeholder={`${idx + 1}-inglizcha gap...`}
                        className="w-full rounded-xl border-2 border-slate-200 bg-slate-50/70 px-3.5 py-2 text-sm text-slate-900 transition focus:border-red-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
