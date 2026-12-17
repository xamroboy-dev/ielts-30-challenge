"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eraser,
  FileText,
  Sparkles,
} from "lucide-react";
import { supabase, GrammarUnit } from "@/lib/supabase";
import { useDay } from "@/components/Shell";


const TOTAL_BOOK_UNITS = 145;
const SENTENCES_PER_UNIT = 6;
const DAILY_SENTENCE_TARGET = 30;
const CHALLENGE_DAYS = 30;

type UnitPatch = Partial<GrammarUnit> & {
  completed_at?: string | null;
};

function isCorruptedOrPdfLine(line: string): boolean {
  const s = line.trim();
  if (!s) return true;
  if (/^\[PDF:.*\]$/i.test(s) || /^\[.*—\s*\d+-kun\]$/i.test(s)) return true;
  if (/^---\s*\d+-bet\s*---$/i.test(s)) return true;
  if (/^(\d+(\.\d+)?\s+){4,}\d+(\.\d+)?/.test(s)) return true;

  const weirdSymbols = s.match(/[=[\]{}|%~^\\<>`]/g) ?? [];
  if (weirdSymbols.length >= 2) return true;

  const nonStandard = s.match(/[^A-Za-z0-9\u0400-\u04FF\s.,!?'"()\-:;/]/g) ?? [];
  if (nonStandard.length >= 3) return true;

  return false;
}

function parseSentences(raw: string | null | undefined): string[] {
  const lines = (raw ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !isCorruptedOrPdfLine(line));

  return Array.from({ length: SENTENCES_PER_UNIT }, (_, i) => lines[i] ?? "");
}

function serializeSentences(list: string[]): string {
  return list
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && !isCorruptedOrPdfLine(s))
    .join("\n");
}

export default function Grammar() {
  const { day, unlockedMaxDay, setDay, notify } = useDay();
  const [units, setUnits] = useState<GrammarUnit[]>([]);
  const [allUnits, setAllUnits] = useState<GrammarUnit[]>([]);
  const [sentencesMap, setSentencesMap] = useState<Record<number, string[]>>({});
  const [status, setStatus] = useState("Yuklanmoqda...");

  const unitCardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const loadData = useCallback(async () => {
    setStatus("Yuklanmoqda...");
    const [dayRes, allRes] = await Promise.all([
      supabase.from("grammar_units").select("*").eq("day_number", day).order("unit_number"),
      supabase.from("grammar_units").select("*").order("unit_number"),
    ]);

    if (dayRes.error || allRes.error) {
      setStatus("Unitlar yuklanmadi. Sahifani yangilang.");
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
    setStatus("");
  }, [day]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fireFullDayCelebration = useCallback(() => {
    confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } });
    notify(`${day}-kun grammatika unitlari va gaplari to‘liq tugatildi!`);
  }, [day, notify]);

  const updateUnit = async (u: GrammarUnit, patch: UnitPatch) => {
    const dbPatch: Record<string, unknown> = { ...patch };
    const { error } = await supabase.from("grammar_units").update(dbPatch).eq("id", u.id);
    if (error) {
      setStatus("Saqlanmadi. Qayta urinib ko‘ring.");
      notify("Saqlashda xatolik yuz berdi");
      return;
    }

    setStatus("");
    const updatedDayList = units.map((x) => (x.id === u.id ? { ...x, ...patch } : x));
    setUnits(updatedDayList);
    setAllUnits((prev) => prev.map((x) => (x.id === u.id ? { ...x, ...patch } : x)));

    if (patch.is_completed) {
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
      const allDoneNow =
        updatedDayList.length > 0 && updatedDayList.every((item) => item.is_completed);
      if (allDoneNow) {
        setTimeout(fireFullDayCelebration, 250);
      } else {
        notify(`Unit ${u.unit_number} bajarildi deb belgilandi`);
      }
    } else if ("notes" in patch) {
      notify(`Unit ${u.unit_number} gaplari saqlandi`);
    }
  };

  const handleSentenceChange = (unitId: number, idx: number, value: string) => {
    setSentencesMap((prev) => {
      const current = prev[unitId] ?? Array(SENTENCES_PER_UNIT).fill("");
      const updated = [...current];
      updated[idx] = value;
      return { ...prev, [unitId]: updated };
    });
  };

  const handleSentenceBlur = (u: GrammarUnit) => {
    const currentList = sentencesMap[u.id] ?? Array(SENTENCES_PER_UNIT).fill("");
    const serialized = serializeSentences(currentList);
    if (serialized !== serializeSentences(parseSentences(u.notes))) {
      updateUnit(u, { notes: serialized });
    }
  };

  const handleSentenceKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    u: GrammarUnit,
    unitIndex: number,
    sentenceIndex: number
  ) => {
    if (e.key !== "Enter") return;
    e.preventDefault();

    if (sentenceIndex + 1 < SENTENCES_PER_UNIT) {
      const nextEl = inputRefs.current[`${u.id}-${sentenceIndex + 1}`];
      nextEl?.focus();
      return;
    }

    const nextUnit = units[unitIndex + 1];
    if (nextUnit) {
      const nextUnitFirstInput = inputRefs.current[`${nextUnit.id}-0`];
      nextUnitFirstInput?.focus();
      unitCardRefs.current[nextUnit.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleClearUnitSentences = async (u: GrammarUnit) => {
    const emptyList = Array<string>(SENTENCES_PER_UNIT).fill("");
    setSentencesMap((prev) => ({ ...prev, [u.id]: emptyList }));
    await updateUnit(u, { notes: "" });
  };

  const scrollToUnit = (unitId: number) => {
    unitCardRefs.current[unitId]?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const dayHistory = useMemo(() => {
    return Array.from({ length: CHALLENGE_DAYS }, (_, idx) => {
      const dNum = idx + 1;
      const dUnits = allUnits.filter((item) => item.day_number === dNum);
      const count = dUnits.reduce((acc, item) => {
        const list =
          dNum === day && sentencesMap[item.id]
            ? sentencesMap[item.id]
            : parseSentences(item.notes);
        return acc + list.filter((s) => s.trim().length > 0).length;
      }, 0);
      const target = Math.max(
        DAILY_SENTENCE_TARGET,
        dUnits.length * SENTENCES_PER_UNIT || DAILY_SENTENCE_TARGET
      );
      return {
        dayNumber: dNum,
        count,
        target,
        isComplete: count >= target && dUnits.length > 0,
      };
    });
  }, [allUnits, day, sentencesMap]);

  const dayDoneCount = units.filter((u) => u.is_completed).length;
  const totalBookDone = allUnits.filter((u) => u.is_completed).length;
  const totalBookCount = Math.max(TOTAL_BOOK_UNITS, allUnits.length);
  const overallBookPct = Math.min(100, Math.round((totalBookDone / totalBookCount) * 100));

  const todayWrittenSentences = units.reduce((sum, u) => {
    const list = sentencesMap[u.id] ?? parseSentences(u.notes);
    return sum + list.filter((s) => s.trim().length > 0).length;
  }, 0);

  const dailySentenceTarget = Math.max(
    DAILY_SENTENCE_TARGET,
    units.length * SENTENCES_PER_UNIT
  );
  const sentencesLeft = Math.max(0, dailySentenceTarget - todayWrittenSentences);
  const unitsLeft = Math.max(0, units.length - dayDoneCount);
  const sentencePct = Math.min(
    100,
    Math.round((todayWrittenSentences / dailySentenceTarget) * 100)
  );
  const dayUnitPct = units.length > 0 ? Math.round((dayDoneCount / units.length) * 100) : 0;

  const incompleteUnits = units.filter((u) => {
    const cnt = (sentencesMap[u.id] ?? parseSentences(u.notes)).filter(
      (s) => s.trim().length > 0
    ).length;
    return !u.is_completed || cnt < SENTENCES_PER_UNIT;
  });

  const allDayGoalsDone = units.length > 0 && unitsLeft === 0 && sentencesLeft === 0;

  return (
    <section className="space-y-8">
      {/* The Boat uslubidagi jurnal / kundalik sarlavha bloki */}
      <div className="card relative overflow-hidden p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
          <div>
            <span className="inline-flex items-center gap-2 rounded-sm border border-[#a63a2b]/35 bg-[#a63a2b]/10 px-3.5 py-1 text-xs font-bold text-[#a63a2b]">
              <BookOpen className="h-3.5 w-3.5" /> Faxriddin Rahmatov · 30 kunlik safar
            </span>
            <h1 className={`font-bold mt-3 text-5xl leading-none tracking-wide text-ink sm:text-6xl`}>
              {day}-kun grammatikasi
            </h1>
            <p className="mt-2 text-sm text-muted">
              Har unitdan 6 ta inglizcha gap · Kunlik maqsad: {dailySentenceTarget} ta gap va{" "}
              {units.length || 5} ta unit
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2 px-5 py-3.5 text-right">
            <span className="eyebrow">Bugungi unitlar</span>
            <p className="mt-1 font-display text-3xl font-bold text-[#a63a2b]">
              {dayUnitPct}%
            </p>
          </div>
        </div>

        {/* 3 ta statistika bloki */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-muted">
              <span>Bugungi unitlar</span>
              <BarChart3 className="h-4 w-4 text-[#a63a2b]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-ink">
              {dayDoneCount} / {units.length}{" "}
              <span className="text-sm font-semibold text-[#a63a2b]">({dayUnitPct}%)</span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-[#a63a2b] transition-all duration-500"
                style={{ width: `${dayUnitPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-muted">
              <span>Bugungi gaplar</span>
              <FileText className="h-4 w-4 text-[#565c5a]" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-ink">
              {todayWrittenSentences} / {dailySentenceTarget}{" "}
              <span className="text-sm font-semibold text-[#565c5a]">({sentencePct}%)</span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-[#565c5a] transition-all duration-500"
                style={{ width: `${sentencePct}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-muted">
              <span>Kitob progressi</span>
              <Sparkles className="h-4 w-4 text-ink" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold text-ink">
              {totalBookDone} / {totalBookCount}{" "}
              <span className="text-sm font-semibold text-muted">({overallBookPct}%)</span>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-ink transition-all duration-500"
                style={{ width: `${overallBookPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Eslatma bloki */}
        {allDayGoalsDone ? (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-4 text-sm text-ink">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#a63a2b]" />
            <span>
              <b>Zo‘r!</b> {day}-kun grammatika unitlari ({dayDoneCount}/{units.length}) va
              barcha {dailySentenceTarget} ta inglizcha gap to‘liq yakunlandi.
            </span>
          </div>
        ) : (
          <div className="mt-5 rounded-2xl border border-[#a63a2b]/30 bg-[#a63a2b]/5 p-4 text-sm text-ink">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#a63a2b]" />
              <div className="space-y-2">
                <p className="font-bold text-ink">
                  Eslatma ({day}-kun): Hali {sentencesLeft} ta gap va {unitsLeft} ta unit
                  yakunlanmagan!
                </p>
                {incompleteUnits.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {incompleteUnits.map((u) => {
                      const cnt = (sentencesMap[u.id] ?? parseSentences(u.notes)).filter(
                        (s) => s.trim().length > 0
                      ).length;
                      const needGap = Math.max(0, SENTENCES_PER_UNIT - cnt);
                      const parts: string[] = [];
                      if (needGap > 0) parts.push(`${needGap} ta gap`);
                      if (!u.is_completed) parts.push("tugatish belgisi");
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => scrollToUnit(u.id)}
                          className="cursor-pointer rounded-sm border border-[#a63a2b]/35 bg-surface px-3.5 py-1 text-xs font-bold text-[#a63a2b] transition hover:bg-[#a63a2b] hover:text-white"
                        >
                          Unit {u.unit_number} ({parts.join(", ")}) →
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 30 kunlik gap tarixi */}
        <div className="mt-5 rounded-2xl border border-line bg-surface-2 p-4">
          <div className="mb-3 flex items-center justify-between text-xs font-bold text-muted">
            <span>30 kunlik gaplar tarixi (har kunda 30 ta)</span>
            <span>
              {dayHistory.filter((item) => item.isComplete).length} / {CHALLENGE_DAYS} kun
              to‘liq
            </span>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-10 md:grid-cols-15">
            {dayHistory.map((item) => {
              const isSelected = item.dayNumber === day;
              const isLocked = item.dayNumber > unlockedMaxDay;
              return (
                <button
                  key={item.dayNumber}
                  type="button"
                  disabled={isLocked}
                  onClick={() => !isLocked && setDay(item.dayNumber)}
                  title={`${item.dayNumber}-kun: ${item.count}/${item.target} gap`}
                  className={`rounded-xl border px-1.5 py-1.5 text-center text-xs font-bold transition ${
                    isLocked
                      ? "cursor-not-allowed border-line/60 bg-surface/40 text-muted/45"
                      : isSelected
                        ? "cursor-pointer border-[#a63a2b] bg-[#a63a2b] text-white shadow-xs"
                        : item.isComplete
                          ? "cursor-pointer border-[#565c5a] bg-[#565c5a] text-white hover:opacity-90"
                          : item.count > 0
                            ? "cursor-pointer border-[#9a9c95] bg-surface text-ink hover:border-ink"
                            : "cursor-pointer border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  <div>{item.dayNumber}</div>
                  <div className="text-xs opacity-85">{item.count}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {status && (
        <p role="status" className="text-center text-sm font-bold text-[#a63a2b]">
          {status}
        </p>
      )}

      {units.length === 0 && !status ? (
        <div className="card p-10 text-center text-muted">
          {day}-kun uchun grammatika unitlari topilmadi.
        </div>
      ) : (
        <div className="space-y-5">
          {units.map((u, uIdx) => {
            const done = !!u.is_completed;
            const list = sentencesMap[u.id] ?? parseSentences(u.notes);
            const filledCount = list.filter((s) => s.trim().length > 0).length;
            const remainingInUnit = Math.max(0, SENTENCES_PER_UNIT - filledCount);

            return (
              <div
                key={u.id}
                ref={(el) => {
                  unitCardRefs.current[u.id] = el;
                }}
                className={`card card-hover border-l-4 p-6 transition ${
                  done ? "border-l-[#565c5a]" : "border-l-[#a63a2b]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-block rounded-sm border border-line bg-surface-2 px-3 py-0.5 text-xs font-extrabold text-ink">
                        Unit {u.unit_number}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-sm px-3 py-0.5 text-xs font-bold ${
                          filledCount >= SENTENCES_PER_UNIT
                            ? "bg-[#565c5a]/15 text-[#151716]"
                            : "bg-[#a63a2b]/12 text-[#a63a2b]"
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {filledCount} / {SENTENCES_PER_UNIT} gap
                        {remainingInUnit > 0 ? ` · yana ${remainingInUnit} ta qoldi` : " · to‘liq"}
                      </span>
                    </div>
                    <h2 className={`font-bold mt-2 text-3xl leading-none text-ink sm:text-4xl`}>
                      {u.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {filledCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleClearUnitSentences(u)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-line bg-surface-2 px-4 py-2 text-xs font-bold text-muted transition hover:border-[#a63a2b] hover:text-[#a63a2b]"
                      >
                        <Eraser className="h-3.5 w-3.5" />
                        <span>Tozalash</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        updateUnit(u, {
                          is_completed: !done,
                          completed_at: !done ? new Date().toISOString() : null,
                        })
                      }
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border-2 px-5 py-2 text-xs font-extrabold transition active:scale-95 ${
                        done
                          ? "border-[#565c5a] bg-[#565c5a] text-white hover:opacity-90"
                          : "border-[#a63a2b] bg-[#a63a2b] text-white hover:bg-[#8d3023]"
                      }`}
                    >
                      {done && <CheckCircle2 className="h-4 w-4" />}
                      <span>{done ? "Tugatildi" : "Tugatdim"}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {list.map((sentence, idx) => (
                    <div key={idx} className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-xs font-extrabold text-ink">
                        {idx + 1}
                      </span>
                      <input
                        ref={(el) => {
                          inputRefs.current[`${u.id}-${idx}`] = el;
                        }}
                        type="text"
                        value={sentence}
                        onChange={(e) => handleSentenceChange(u.id, idx, e.target.value)}
                        onBlur={() => handleSentenceBlur(u)}
                        onKeyDown={(e) => handleSentenceKeyDown(e, u, uIdx, idx)}
                        placeholder={`${idx + 1}-inglizcha gap...`}
                        className="w-full rounded-xl border border-line bg-surface-2 px-3.5 py-2 text-sm text-ink placeholder:text-muted/60 transition focus:border-[#a63a2b] focus:bg-surface focus:outline-none"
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
