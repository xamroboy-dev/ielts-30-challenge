'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, ChallengeDay } from '@/lib/supabase';
import { useDay, Wave } from '@/components/Shell';

type Count = { done: number; total: number };

export default function Dashboard() {
  const { day, setDay } = useDay();
  const [days, setDays] = useState<ChallengeDay[]>([]);
  const [grammar, setGrammar] = useState<Count>({ done: 0, total: 0 });
  const [vocab, setVocab] = useState<Count>({ done: 0, total: 0 });
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('Yuklanmoqda...');

  useEffect(() => {
    const count = (table: string) => supabase.from(table).select('id', { count: 'exact', head: true }).eq('day_number', day);
    Promise.all([
      supabase.from('challenge_days').select('*').order('day_number'),
      count('grammar_units'),
      count('grammar_units').eq('is_completed', true),
      count('vocabulary_words'),
      count('vocabulary_words').eq('learned', true),
    ]).then(([d, g, gd, v, vd]) => {
      if ([d, g, gd, v, vd].some((r) => r.error)) return setStatus('Ma’lumot yuklanmadi. Sahifani yangilang.');
      const list = (d.data ?? []) as ChallengeDay[];
      setDays(list);
      setNote(list.find((x) => x.day_number === day)?.journal_note ?? '');
      setGrammar({ done: gd.count ?? 0, total: g.count ?? 0 });
      setVocab({ done: vd.count ?? 0, total: v.count ?? 0 });
      setStatus('');
    });
  }, [day]);

  const save = async () => {
    const { error } = await supabase.from('challenge_days').update({ journal_note: note }).eq('day_number', day);
    setStatus(error ? 'Qayd saqlanmadi. Qayta urinib ko‘ring.' : 'Qayd saqlandi');
  };

  const seen = (n: number) => !!days.find((x) => x.day_number === n)?.episode_watched;
  const part = (c: Count) => (c.total ? c.done / c.total : 0);
  const score = Math.round(part(grammar) * 35 + part(vocab) * 45 + (seen(day) ? 20 : 0));
  const tasks = [
    { href: '/grammar', title: 'Grammatika', value: `${grammar.done} / ${grammar.total} unit`, p: part(grammar), icon: '📘', bg: 'from-amber-300 to-orange-600' },
    { href: '/vocabulary', title: 'Lug‘at', value: `${vocab.done} / ${vocab.total} so‘z`, p: part(vocab), icon: '🧠', bg: 'from-emerald-300 to-teal-700' },
    { href: '/cinema', title: 'Kino', value: seen(day) ? 'Ko‘rildi' : `${day}-seriya`, p: seen(day) ? 1 : 0, icon: '🎬', bg: 'from-pink-400 to-red-700' },
  ];

  return (
    <>
      <section className="bg-gradient-to-b from-[#0b2352] to-[#020817] text-white">
        <Wave />
        <div className="mx-auto max-w-6xl px-6 py-12 text-center">
          <h1 className="text-4xl font-bold uppercase">Bugun nima qilamiz?</h1>
          <p className="mt-2 text-xl">{day}-kun: <b className="text-amber-300">{score}%</b> bajarildi</p>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {tasks.map((t) => (
              <Link key={t.href} href={t.href} className={`rounded-xl bg-gradient-to-br ${t.bg} p-8 shadow-xl transition hover:-translate-y-2`}>
                <div className="text-7xl">{t.icon}</div>
                <div className="mt-6 text-2xl font-bold uppercase">{t.title}</div>
                <div className="mt-1 text-lg">{t.value}</div>
                <div className="mt-4 h-2 rounded-full bg-black/25"><div className="h-2 rounded-full bg-white" style={{ width: `${t.p * 100}%` }} /></div>
              </Link>
            ))}
          </div>
        </div>
        <Wave bottom />
      </section>

      <section className="mx-auto max-w-5xl px-6 py-12">
        <h2 className="border-b pb-3 text-center text-3xl font-bold uppercase">30 kunlik yo‘l</h2>
        <div className="mt-6 grid grid-cols-10 gap-3">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
            <button key={n} onClick={() => setDay(n)} className={`rounded-lg border-2 py-3 font-bold ${n === day ? 'border-red-600 bg-red-600 text-white' : seen(n) ? 'border-red-600 text-red-600' : 'border-slate-200 hover:border-red-600'}`}>
              {n}
            </button>
          ))}
        </div>
        <h2 className="mt-12 border-b pb-3 text-center text-3xl font-bold uppercase">{day}-kun qaydi</h2>
        <textarea rows={3} aria-label="Kun qaydi" value={note} onChange={(e) => setNote(e.target.value)} onBlur={save} placeholder="Bugungi maqsad yoki kechki xulosa..." className="mt-6 w-full rounded-xl border-2 border-slate-200 p-4 focus:border-red-600 focus:outline-none" />
        <p role="status" className="text-slate-500">{status}</p>
      </section>
    </>
  );
}