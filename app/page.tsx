'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase, ChallengeDay } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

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
      if ([d, g, gd, v, vd].some((r) => r.error)) return setStatus('Ma’lumot yuklanmadi. Internetni tekshirib, sahifani yangilang.');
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

  const watched = !!days.find((x) => x.day_number === day)?.episode_watched;
  const part = (c: Count) => (c.total ? c.done / c.total : 0);
  const score = Math.round(part(grammar) * 35 + part(vocab) * 45 + (watched ? 20 : 0));
  const tasks = [
    { href: '/grammar', title: 'Grammatika', value: `${grammar.done} / ${grammar.total} unit`, p: part(grammar) },
    { href: '/vocabulary', title: 'Lug‘at', value: `${vocab.done} / ${vocab.total} so‘z`, p: part(vocab) },
    { href: '/cinema', title: 'Kino', value: watched ? 'Ko‘rildi' : `${day}-seriya`, p: watched ? 1 : 0 },
  ];

  return (
    <div className="space-y-8">
      <header className="flex items-end justify-between">
        <h1 className="text-3xl font-bold">Bugun nima qilamiz?</h1>
        <p className="text-slate-300"><span className="text-4xl font-bold text-emerald-300">{score}%</span> bajarildi</p>
      </header>

      <div className="space-y-3">
        {tasks.map((t) => (
          <Link key={t.href} href={t.href} className="block rounded-2xl bg-white/5 p-5 hover:bg-white/10">
            <div className="flex justify-between text-lg"><span className="font-semibold">{t.title}</span><span>{t.value}</span></div>
            <div className="mt-3 h-2 rounded-full bg-white/10"><div className="h-2 rounded-full bg-emerald-400" style={{ width: `${t.p * 100}%` }} /></div>
          </Link>
        ))}
      </div>

      <label className="block">
        <span className="font-semibold">{day}-kun qaydi</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} onBlur={save} placeholder="Bugungi maqsad yoki kechki xulosa..." className="mt-2 w-full rounded-xl border border-white/10 bg-transparent p-4" />
      </label>
      <p role="status" className="text-sm text-slate-400">{status}</p>

      <div>
        <h2 className="mb-3 font-semibold">30 kunlik yo‘l</h2>
        <div className="grid grid-cols-10 gap-2">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
            <button key={n} onClick={() => setDay(n)} title={days.find((x) => x.day_number === n)?.episode_watched ? 'Seriya ko‘rilgan' : undefined}
              className={`rounded-lg py-2 text-sm ${n === day ? 'bg-emerald-400 font-bold text-emerald-950' : days.find((x) => x.day_number === n)?.episode_watched ? 'bg-emerald-400/25' : 'bg-white/5 hover:bg-white/10'}`}>
              {n}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}