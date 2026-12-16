'use client';
import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { supabase, ChallengeDay } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

const field = 'rounded-lg border-2 border-slate-200 p-3 focus:border-red-600 focus:outline-none';

export default function Cinema() {
  const { day } = useDay();
  const [data, setData] = useState<ChallengeDay | null>(null);
  const [title, setTitle] = useState('');
  const [phrase, setPhrase] = useState('');
  const [meaning, setMeaning] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('challenge_days').select('*').eq('day_number', day).single().then((r) => {
      if (r.error) return setError('Seriya yuklanmadi. Sahifani yangilang.');
      setData(r.data as ChallengeDay);
      setTitle(r.data.episode_title ?? '');
    });
  }, [day]);

  const update = async (patch: Partial<ChallengeDay>) => {
    const { error } = await supabase.from('challenge_days').update(patch).eq('day_number', day);
    setError(error ? 'Saqlanmadi. Qayta urinib ko‘ring.' : '');
    if (error) return false;
    setData((d) => d && { ...d, ...patch });
    if (patch.episode_watched) confetti();
    return true;
  };

  const phrases = data?.episode_phrases ?? [];

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !phrase.trim() || !meaning.trim()) return;
    if (await update({ episode_phrases: [...phrases, { phrase: phrase.trim(), meaning: meaning.trim() }] })) {
      setPhrase('');
      setMeaning('');
    }
  };

  const speak = (text: string) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };

  return (
    <section className="space-y-6">
      <h1 className="text-center text-4xl font-bold uppercase">{day}-seriya</h1>
      {error && <p role="alert" className="text-center text-rose-300">{error}</p>}
      <div className="flex flex-wrap gap-3 rounded-xl bg-white p-6 text-slate-800 shadow-xl">
        <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => data && update({ episode_title: title })} placeholder="Masalan: Friends S01E01" className={`${field} flex-1`} />
        <button disabled={!data} onClick={() => update({ episode_watched: !data?.episode_watched })}
          className={`rounded-full px-6 py-3 font-bold text-white ${data?.episode_watched ? 'bg-emerald-500' : 'bg-red-600'}`}>
          {data?.episode_watched ? '✓ Ko‘rildi' : 'Ko‘rdim'}
        </button>
      </div>
      <h2 className="text-center text-2xl font-bold uppercase">Yangi iboralar</h2>
      <form onSubmit={add} className="flex flex-wrap gap-3 rounded-xl bg-white p-6 text-slate-800">
        <input value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Inglizcha ibora" className={`${field} flex-1`} />
        <input value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="O‘zbekcha ma’nosi" className={`${field} flex-1`} />
        <button className="rounded-full bg-red-600 px-6 font-bold text-white">Qo‘shish</button>
      </form>
      <div className="grid gap-4 sm:grid-cols-2">
        {phrases.map((p, i) => (
          <div key={i} className="rounded-xl border-b-4 border-red-600 bg-white p-5 text-slate-800">
            <button onClick={() => speak(p.phrase)} title="Eshitish" className="text-xl font-bold">🔊 {p.phrase}</button>
            <p className="text-slate-500">{p.meaning}</p>
            <button onClick={() => update({ episode_phrases: phrases.filter((_, n) => n !== i) })} className="mt-2 text-sm text-red-600">O‘chirish</button>
          </div>
        ))}
      </div>
    </section>
  );
}