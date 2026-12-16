'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BookOpen,
  CheckCircle2,
  FileUp,
  HelpCircle,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { supabase, GrammarUnit } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

const TOTAL_BOOK_UNITS = 145;

type FlashQA = {
  id: string;
  unitNumber: number;
  dayNumber: number;
  topic: string;
  question: string;
  answer: string;
};

type UnitPatch = Partial<GrammarUnit> & {
  completed_at?: string | null;
};

function isPdfGarbageToken(token: string): boolean {
  const clean = token.trim();
  if (!clean) return true;
  if (clean.startsWith('/') || clean.startsWith('<<') || clean.startsWith('>>')) return true;
  if (/^(%PDF|obj|endobj|stream|endstream|xref|trailer|startxref|Font|Type1|Helvetica|Encoding|WinAnsiEncoding|MediaBox|Resources|ProcSet|Contents|Parent|Subtype|BaseFont|Filter|FlateDecode|Length|ReportLab|Generated|PDF|document|opensource)$/i.test(clean)) {
    return true;
  }
  if (/^\d+(\.\d+)?$/.test(clean)) return true;
  return false;
}

function cleanExtractedText(rawText: string): string {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) =>
      line
        .split(/\s+/)
        .filter((tok) => !isPdfGarbageToken(tok))
        .join(' ')
        .trim()
    )
    .filter((line) => line.length >= 2 && /[A-Za-z\u0400-\u04FF]/.test(line));

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function extractCleanPdfText(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();

  try {
    const pdfjs = await import('pdfjs-dist');
    const data = new Uint8Array(buffer);
    const loadingTask = pdfjs.getDocument({ data, useWorkerFetch: false });
    const doc = await loadingTask.promise;
    const pages: string[] = [];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
        .join(' ');
      const cleanedPage = cleanExtractedText(pageText);
      if (cleanedPage) {
        pages.push(`--- ${i}-bet ---\n${cleanedPage}`);
      }
    }

    if (pages.length > 0) {
      return pages.join('\n\n').trim();
    }
  } catch {
    // pdfjs o'qiy olmasa, quyidagi tozalangan usulga o'tamiz
  }

  const raw = new TextDecoder('latin1').decode(new Uint8Array(buffer));
  const btMatches = [...raw.matchAll(/BT([\s\S]*?)ET/g)];
  const extractedParts: string[] = [];

  for (const m of btMatches) {
    const strMatches = [...m[1].matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)];
    const part = strMatches
      .map((s) => s[1].replace(/\\([()\\])/g, '$1'))
      .join(' ');
    const cleaned = cleanExtractedText(part);
    if (cleaned) extractedParts.push(cleaned);
  }

  return extractedParts.join('\n').trim();
}

function buildQuestionsFromUnits(allUnits: GrammarUnit[]): FlashQA[] {
  const list: FlashQA[] = [];

  allUnits.forEach((u) => {
    const rawNotes = (u.notes ?? '').trim();
    const cleanNotes = cleanExtractedText(rawNotes);

    if (cleanNotes) {
      const blocks = cleanNotes
        .split(/\n+/)
        .map((b) => b.trim())
        .filter((b) => b.length >= 15);

      blocks.slice(0, 2).forEach((block, idx) => {
        list.push({
          id: `${u.id}-note-${idx}`,
          unitNumber: u.unit_number,
          dayNumber: u.day_number,
          topic: u.title,
          question: `Unit ${u.unit_number} — "${u.title}": qoidani eslab ko‘ring`,
          answer: block,
        });
      });
    } else {
      list.push({
        id: `${u.id}-title`,
        unitNumber: u.unit_number,
        dayNumber: u.day_number,
        topic: u.title,
        question: `Unit ${u.unit_number} — "${u.title}" mavzusini eslang (qoidasi va 1 ta misol)`,
        answer: `Mavzu: ${u.title} (Unit ${u.unit_number}, ${u.day_number}-kun). Bu unitga hali qoida yozilmagan — "Qoida yozish"ga o‘z qisqa izohingizni kiritsangiz, shu yerda chiqadi.`,
      });
    }
  });

  return list;
}

export default function Grammar() {
  const { day, notify } = useDay();
  const [units, setUnits] = useState<GrammarUnit[]>([]);
  const [allUnits, setAllUnits] = useState<GrammarUnit[]>([]);
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [status, setStatus] = useState('Yuklanmoqda...');
  const [uploadingPdf, setUploadingPdf] = useState(false);

  const [quizOpen, setQuizOpen] = useState(false);
  const [quizQueue, setQuizQueue] = useState<FlashQA[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const [hardIds, setHardIds] = useState<string[]>([]);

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

    const draftMap: Record<number, string> = {};
    dayList.forEach((u) => {
      draftMap[u.id] = u.notes ?? '';
    });
    setNotesDraft(draftMap);
    setStatus('');
  }, [day]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const fireFullDayCelebration = useCallback(() => {
    confetti({ particleCount: 110, spread: 85, origin: { y: 0.6 } });
    notify(`${day}-kun grammatika unitlari to‘liq tugatildi!`, 'success');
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
      const allDoneNow = updatedDayList.length > 0 && updatedDayList.every((item: GrammarUnit) => item.is_completed);
      if (allDoneNow) {
        setTimeout(fireFullDayCelebration, 250);
      } else {
        notify(`Unit ${u.unit_number} bajarildi deb belgilandi`, 'success');
      }
    } else if ('notes' in patch) {
      notify(`Unit ${u.unit_number} izohi saqlandi`, 'success');
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (units.length === 0) {
      notify('Bu kun uchun unitlar topilmadi', 'error');
      return;
    }

    setUploadingPdf(true);
    setStatus('PDF ichidagi o‘qiladigan matn ajratilmoqda...');

    try {
      const extracted = await extractCleanPdfText(file);
      if (!extracted) {
        notify('Bu PDF ichida ochiq matn topilmadi (rasm/skaner PDF bo‘lishi mumkin). Qoidani qo‘lda yozib saqlang.', 'error');
        setStatus('');
        setUploadingPdf(false);
        return;
      }

      const chunks: string[] = [];
      const perUnit = Math.max(1, Math.ceil(extracted.length / units.length));
      for (let i = 0; i < units.length; i++) {
        chunks.push(extracted.slice(i * perUnit, (i + 1) * perUnit).trim());
      }

      const nextDraft: Record<number, string> = { ...notesDraft };
      await Promise.all(
        units.map(async (u, idx) => {
          const pdfBlock = chunks[idx] || '';
          const header = `[${file.name} — ${day}-kun]`;
          const merged = u.notes
            ? `${cleanExtractedText(u.notes)}\n\n${header}\n${pdfBlock}`
            : `${header}\n${pdfBlock}`;
          const trimmed = merged.slice(0, 4000);
          nextDraft[u.id] = trimmed;
          await supabase.from('grammar_units').update({ notes: trimmed }).eq('id', u.id);
        })
      );

      setNotesDraft(nextDraft);
      await loadData();
      notify(`"${file.name}" dan toza matn ${day}-kun unitlariga joylandi`, 'success');
    } catch {
      notify('PDF ni o‘qishda xatolik yuz berdi', 'error');
      setStatus('');
    } finally {
      setUploadingPdf(false);
    }
  };

  const questionBank = useMemo(() => buildQuestionsFromUnits(allUnits), [allUnits]);

  const startRandomReview = () => {
    const source = questionBank.length > 0 ? questionBank : buildQuestionsFromUnits(units);
    if (source.length === 0) {
      notify('Takrorlash uchun unitlar topilmadi', 'info');
      return;
    }

    const prioritized = [...source].sort((a, b) => {
      const aHard = hardIds.includes(a.id) ? -1 : 0;
      const bHard = hardIds.includes(b.id) ? -1 : 0;
      if (aHard !== bHard) return aHard - bHard;
      return Math.random() - 0.5;
    });

    setQuizQueue(prioritized);
    setQuizIdx(0);
    setShowAnswer(false);
    setKnownCount(0);
    setQuizOpen(true);
  };

  const handleReviewChoice = (knewIt: boolean) => {
    const current = quizQueue[quizIdx];
    if (!current) return;

    if (knewIt) {
      setKnownCount((c) => c + 1);
      setHardIds((prev) => prev.filter((id) => id !== current.id));
    } else {
      setHardIds((prev) => (prev.includes(current.id) ? prev : [...prev, current.id]));
      setQuizQueue((prev) => {
        const next = [...prev];
        const insertAt = Math.min(next.length, quizIdx + 2);
        next.splice(insertAt, 0, current);
        return next;
      });
    }

    setShowAnswer(false);
    setQuizIdx((i) => i + 1);
  };

  const dayDoneCount = units.filter((u) => u.is_completed).length;
  const totalBookDone = allUnits.filter((u) => u.is_completed).length;
  const totalBookCount = Math.max(TOTAL_BOOK_UNITS, allUnits.length);
  const overallPct = Math.min(100, Math.round((totalBookDone / totalBookCount) * 100));
  const currentQ = quizQueue[quizIdx];

  return (
    <section className="space-y-7">
      <div className="rich-card rounded-2xl border border-white/15 bg-white/5 p-6 text-center backdrop-blur-md">
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-4 py-1 text-xs font-bold uppercase tracking-widest text-emerald-300">
          <BookOpen className="h-3.5 w-3.5" /> Faxriddin Rahmatov · 30 kunlik reja
        </span>
        <h1 className="mt-3 text-3xl font-bold uppercase tracking-tight text-white sm:text-4xl">
          {day}-kun grammatikasi
        </h1>
        <p className="mt-2 text-lg text-white/85">
          Bugun: <b className="text-amber-300">{dayDoneCount}</b> / {units.length} unit · Kitob bo‘yicha:{' '}
          <b className="text-emerald-300">
            {totalBookDone} / {totalBookCount}
          </b>{' '}
          ({overallPct}%)
        </p>

        <div className="mx-auto mt-4 max-w-xl">
          <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-300 transition-all duration-500"
              style={{ width: `${overallPct}%` }}
            />
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/20">
            <FileUp className="h-4 w-4 text-amber-300" />
            <span>{uploadingPdf ? 'PDF o‘qilmoqda...' : '5 mavzu PDF yuklash'}</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handlePdfUpload}
              disabled={uploadingPdf}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={startRandomReview}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-red-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/50 transition hover:-translate-y-0.5 hover:bg-red-500 active:scale-95"
          >
            <Shuffle className="h-4 w-4" />
            <span>Random takrorlash ({questionBank.length || units.length})</span>
          </button>
        </div>
      </div>

      {status && (
        <p role="status" className="text-center text-sm font-semibold text-amber-200">
          {status}
        </p>
      )}

      {units.length === 0 && !status ? (
        <div className="rounded-2xl border border-white/15 bg-white/5 p-10 text-center text-white/75">
          {day}-kun uchun grammatika unitlari topilmadi. Boshqa kunni tanlab ko‘ring.
        </div>
      ) : (
        <div className="space-y-4">
          {units.map((u) => {
            const done = !!u.is_completed;
            const noteVal = notesDraft[u.id] ?? '';
            return (
              <div
                key={u.id}
                className={`rich-card rounded-2xl border-l-8 bg-white p-6 text-slate-800 ${
                  done ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-red-600'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-block rounded-full bg-slate-100 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-red-600">
                      Unit {u.unit_number}
                    </span>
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

                <details className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5" open={!!u.notes}>
                  <summary className="cursor-pointer font-bold text-slate-700 transition hover:text-red-600">
                    {u.notes ? 'Qoida va darslik matnini ko‘rish / tahrirlash' : 'Qoida yoki eslatma yozish'}
                  </summary>
                  <textarea
                    rows={5}
                    value={noteVal}
                    onChange={(e) => setNotesDraft((prev) => ({ ...prev, [u.id]: e.target.value }))}
                    onBlur={(e) => {
                      if (e.target.value !== (u.notes ?? '')) {
                        updateUnit(u, { notes: e.target.value });
                      }
                    }}
                    placeholder="Asosiy qoida, istisnolar yoki misollar. Maydondan chiqqaningizda saqlanadi."
                    className="mt-3 w-full rounded-xl border-2 border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-800 focus:border-red-600 focus:outline-none"
                  />
                  {noteVal && (
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setNotesDraft((prev) => ({ ...prev, [u.id]: '' }));
                          updateUnit(u, { notes: '' });
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Izohni tozalash</span>
                      </button>
                    </div>
                  )}
                </details>
              </div>
            );
          })}
        </div>
      )}

      {quizOpen && (
        <div
          role="dialog"
          aria-label="Grammatika random takrorlash"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
        >
          <div className="relative w-full max-w-xl rounded-3xl border border-white/15 bg-[#091b3f] p-6 text-white shadow-2xl sm:p-8">
            <button
              type="button"
              onClick={() => setQuizOpen(false)}
              aria-label="Yopish"
              className="absolute right-4 top-4 cursor-pointer rounded-full bg-white/10 p-2 text-white/75 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300">
              <Sparkles className="h-4 w-4" />
              <span>Random mavzu takrorlash</span>
            </div>

            {quizIdx < quizQueue.length && currentQ ? (
              <div className="mt-4 space-y-5">
                <div className="flex items-center justify-between text-xs text-white/65">
                  <span>
                    Savol {quizIdx + 1} / {quizQueue.length}
                  </span>
                  <span>
                    {currentQ.dayNumber}-kun · Unit {currentQ.unitNumber}
                  </span>
                  <span>Bilganlar: {knownCount}</span>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <p className="text-lg font-bold leading-snug text-white">{currentQ.question}</p>
                </div>

                {!showAnswer ? (
                  <button
                    type="button"
                    onClick={() => setShowAnswer(true)}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-400 px-5 py-3.5 text-sm font-bold uppercase tracking-wide text-slate-950 transition hover:bg-amber-300"
                  >
                    <HelpCircle className="h-4 w-4" />
                    <span>Javob / qoidani ko‘rish</span>
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="max-h-60 overflow-y-auto rounded-2xl border border-emerald-400/30 bg-emerald-950/40 p-4 text-sm leading-relaxed text-emerald-100 whitespace-pre-wrap">
                      {currentQ.answer}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => handleReviewChoice(false)}
                        className="cursor-pointer rounded-2xl border border-red-400/40 bg-red-600/20 px-4 py-3 text-sm font-bold text-red-200 transition hover:bg-red-600/35"
                      >
                        Yana qaytsin
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewChoice(true)}
                        className="cursor-pointer rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
                      >
                        Esda qoldi ✓
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6 space-y-5 text-center">
                <p className="text-2xl font-bold text-emerald-300">Takrorlash yakunlandi!</p>
                <p className="text-sm text-white/80">
                  Jami <b>{quizQueue.length}</b> ta savoldan <b>{knownCount}</b> tasini aniq esladingiz.
                </p>
                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={startRandomReview}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-red-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-red-500"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Yana random boshlash</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuizOpen(false)}
                    className="cursor-pointer rounded-full border border-white/20 bg-white/10 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-white/20"
                  >
                    Yopish
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
