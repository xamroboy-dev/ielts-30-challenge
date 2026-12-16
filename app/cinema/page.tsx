'use client';
import { useEffect, useState } from 'react';
import { supabase, ChallengeDay } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

const field = 'rounded-xl border border-white/10 bg-transparent p-3';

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
    if (!error) setData((d) => d && { ...d, ...patch });
    return !error;
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !phrase.trim() || !meaning.trim()) return;
    const ok = await update({ episode_phrases: [...(data.episode_phrases ?? []), { phrase: phrase.trim(), meaning: meaning.trim() }] });
    if (ok) { setPhrase(''); setMeaning(''); }
  };

  const speak = (text: string) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };

  return (
    <div className="space-y-5">
      <h1 className="text-3xl font-bold">{day}-seriya</h1>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => data && update({ episode_title: title })} placeholder="Masalan: Friends S01E01" className={`${field} w-full`} />
      <button disabled={!data} onClick={() => update({ episode_watched: !data?.episode_watched })} className="rounded-xl bg-emerald-400 px-5 py-3 font-semibold text-emerald-950">
        {data?.episode_watched ? 'Ko‘rildi (bekor qilish)' : 'Ko‘rdim deb belgilash'}
      </button>
      <h2 className="text-xl font-semibold">Iboralar</h2>
      <form onSubmit={add} className="flex gap-2">
        <input value={phrase} onChange={(e) => setPhrase(e.target.value)} placeholder="Inglizcha ibora" className={`${field} flex-1`} />
        <input value={meaning} onChange={(e) => setMeaning(e.target.value)} placeholder="O‘zbekcha ma’nosi" className={`${field} flex-1`} />
        <button className="rounded-xl bg-white/10 px-5">Qo‘shish</button>
      </form>
      <ul className="divide-y divide-white/10">
        {(data?.episode_phrases ?? []).map((p, i) => (
          <li key={i} className="flex justify-between gap-4 py-3">
            <button onClick={() => speak(p.phrase)} title="Eshitish" className="font-semibold text-emerald-300">{p.phrase}</button>
            <span>{p.meaning}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}