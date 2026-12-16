'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

type Question = { q: string; options?: string[]; answer: string };
type Passage = { id: number; title: string; body: string; questions: Question[] };

const clean = (s = '') => s.trim().toLowerCase();
const isRight = (q: Question, a?: string) => q.answer.split('|').map(clean).includes(clean(a));

export default function Reading() {
  const { day } = useDay();
  const [list, setList] = useState<Passage[]>([]);
  const [words, setWords] = useState<string[]>([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const [status, setStatus] = useState('Yuklanmoqda...');

  useEffect(() => {
    Promise.all([
      supabase.from('reading_passages').select('*').eq('day_number', day).order('id'),
      supabase.from('vocabulary_words').select('word').eq('day_number', day),
    ]).then(([p, w]) => {
      if (p.error) return setStatus('Matn yuklanmadi. Sahifani yangilang.');
      setList(p.data as Passage[]);
      setWords((w.data ?? []).map((x) => x.word));
      setStatus(p.data.length ? '' : 'Bu kun uchun matn hali qo‘shilmagan.');
    });
  }, [day]);

  const passage = list[current];
  const escaped = words.map((w) => w.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).filter(Boolean);
  const parts = passage
    ? escaped.length ? passage.body.split(new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi')) : [passage.body]
    : [];
  const score = passage?.questions.filter((q, i) => isRight(q, answers[i])).length ?? 0;

  const open = (n: number) => { setCurrent(n); setAnswers({}); setChecked(false); };

  return (
    <section className="space-y-6">
      <h1 className="text-center text-4xl font-bold uppercase">{day}-kun reading</h1>
      {status && <p className="text-center">{status}</p>}
      {list.length > 1 && (
        <div className="flex flex-wrap justify-center gap-3">
          {list.map((p, n) => (
            <button key={p.id} onClick={() => open(n)} className={`rounded-full px-5 py-2 font-bold ${n === current ? 'bg-red-600' : 'bg-white/10'}`}>{p.title}</button>
          ))}
        </div>
      )}
      {passage && (
        <div className="grid gap-5 lg:grid-cols-2">
          <article className="max-h-[70vh] overflow-y-auto rounded-xl bg-white p-6 text-slate-800">
            <h2 className="mb-4 text-2xl font-bold">{passage.title}</h2>
            <p className="whitespace-pre-wrap leading-8">
              {parts.map((t, i) => (i % 2 ? <mark key={i} className="bg-amber-200">{t}</mark> : t))}
            </p>
          </article>
          <div className="max-h-[70vh] space-y-5 overflow-y-auto rounded-xl bg-white p-6 text-slate-800">
            {passage.questions.map((q, i) => (
              <div key={`${passage.id}-${i}`}>
                <p className="font-bold">{i + 1}. {q.q}</p>
                {q.options ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {q.options.map((o) => (
                      <button key={o} onClick={() => { setAnswers({ ...answers, [i]: o }); setChecked(false); }}
                        className={`rounded-full border-2 px-4 py-1 ${answers[i] === o ? 'border-red-600 bg-red-600 text-white' : 'border-slate-200'}`}>{o}</button>
                    ))}
                  </div>
                ) : (
                  <input value={answers[i] ?? ''} onChange={(e) => { setAnswers({ ...answers, [i]: e.target.value }); setChecked(false); }} aria-label={`${i + 1}-savol javobi`} className="mt-2 w-full rounded-lg border-2 border-slate-200 p-2" />
                )}
                {checked && (
                  <p className={isRight(q, answers[i]) ? 'text-emerald-600' : 'text-red-600'}>
                    {isRight(q, answers[i]) ? '✓ To‘g‘ri' : `✗ Javob: ${q.answer}`}
                  </p>
                )}
              </div>
            ))}
            <button onClick={() => setChecked(true)} className="rounded-full bg-red-600 px-8 py-3 font-bold text-white">Tekshirish</button>
            {checked && <p className="text-xl font-bold">Natija: {score} / {passage.questions.length}</p>}
          </div>
        </div>
      )}
    </section>
  );
}