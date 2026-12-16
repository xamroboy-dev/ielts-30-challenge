'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase, VocabWord } from '@/lib/supabase';
import { Volume2, Check } from 'lucide-react';
import confetti from 'canvas-confetti';

type Props = { words: VocabWord[]; dayNumber: number; onWordsUpdated: () => void };
type Mode = 'cards' | 'typing' | 'dictation';

const speak = (text: string) => {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB';
  u.rate = 0.9;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
};

const pill = (on: boolean) =>
  `rounded-full px-5 py-2 font-bold uppercase text-sm ${on ? 'bg-red-600 text-white' : 'bg-white/10 text-white hover:bg-white/20'}`;

export default function VocabArena({ words, dayNumber, onWordsUpdated }: Props) {
  const [mode, setMode] = useState<Mode>('cards');
  const [filter, setFilter] = useState<'all' | 'new' | 'done'>('all');
  const [search, setSearch] = useState('');
  const [hidden, setHidden] = useState(false);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [hint, setHint] = useState(false);
  const [adding, setAdding] = useState(false);
  const [bulk, setBulk] = useState('');
  const [error, setError] = useState('');

  // Kartochkalar joyi sakramasligi uchun doimiy tartib
  const sorted = useMemo(
    () => [...words].sort((a, b) => (a.category || '').localeCompare(b.category || '', undefined, { numeric: true }) || a.word.localeCompare(b.word)),
    [words]
  );
  const learned = words.filter((w) => w.learned).length;
  const unlearned = sorted.filter((w) => !w.learned);
  const queue = unlearned.length ? unlearned : sorted;
  const active = queue.length ? queue[index % queue.length] : undefined;

  const shown = sorted.filter((w) =>
    (filter === 'all' || (filter === 'done') === w.learned) &&
    `${w.word} ${w.translation}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (mode === 'dictation' && active) speak(active.word);
  }, [mode, active?.id]);

  const save = async (word: VocabWord, patch: Partial<VocabWord>) => {
    const { error } = await supabase.from('vocabulary_words').update(patch).eq('id', word.id);
    setError(error ? 'Saqlanmadi. Internetni tekshirib, qayta urinib ko‘ring.' : '');
    if (!error) onWordsUpdated();
    return !error;
  };

  const toggle = (w: VocabWord) =>
    save(w, { learned: !w.learned, learned_at: w.learned ? null : new Date().toISOString(), correct_streak: w.learned ? 0 : 3 });

  const next = (step = 1) => {
    setIndex((i) => i + step);
    setInput('');
    setResult('idle');
    setHint(false);
  };

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !input.trim() || result === 'correct') return;
    if (input.trim().toLowerCase() !== active.word.trim().toLowerCase()) {
      setResult('wrong');
      await save(active, { correct_streak: 0, wrong_count: (active.wrong_count || 0) + 1 });
      return;
    }
    setResult('correct');
    const streak = (active.correct_streak || 0) + (hint ? 0 : 1);
    const justLearned = !active.learned && streak >= 3;
    if (justLearned) confetti();
    setTimeout(async () => {
      const ok = await save(active, {
        correct_streak: streak,
        review_count: (active.review_count || 0) + 1,
        ...(justLearned && { learned: true, learned_at: new Date().toISOString() }),
      });
      // Yodlangan so'z navbatdan chiqadi, shuning uchun indeks oshmaydi
      if (ok) next(justLearned ? 0 : 1);
      else setResult('idle');
    }, 700);
  };

  const addWords = async () => {
    const rows = bulk.split('\n').map((line) => {
      const [word, ...rest] = line.split(/\s[-–—]\s|[:|]/);
      return { day_number: dayNumber, word: word.trim(), translation: rest.join(' - ').trim() || 'Tarjima kiritilmagan', example: '', category: `Day ${dayNumber} Custom` };
    }).filter((r) => r.word);
    if (!rows.length) return;
    const { error } = await supabase.from('vocabulary_words').insert(rows);
    if (error) return setError('So‘zlar qo‘shilmadi. Qayta urinib ko‘ring.');
    setBulk('');
    setAdding(false);
    onWordsUpdated();
  };

  const masked = active?.example?.replace(new RegExp(active.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '______');

  return (
    <section className="space-y-8 text-center">
      <div>
        <h1 className="text-4xl font-bold uppercase">{dayNumber}-kun lug‘ati</h1>
        <p className="mt-2 text-xl"><b className="text-amber-300">{learned}</b> / {words.length} so‘z yodlandi</p>
        <div className="mx-auto mt-3 h-2 max-w-md rounded-full bg-white/15">
          <div className="h-2 rounded-full bg-red-600" style={{ width: `${words.length ? (learned / words.length) * 100 : 0}%` }} />
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        {([['cards', 'Kartochkalar'], ['typing', 'Yozish testi'], ['dictation', 'Diktant']] as const).map(([m, label]) => (
          <button key={m} className={pill(mode === m)} onClick={() => { setMode(m); next(0); }}>{label}</button>
        ))}
        <button className={pill(adding)} onClick={() => setAdding(!adding)}>+ So‘z qo‘shish</button>
      </div>
      {error && <p role="alert" className="text-rose-300">{error}</p>}

      {adding && (
        <div className="rounded-xl bg-white p-5 text-slate-800">
          <textarea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Har qatorga: so‘z - tarjima\ninevitable - muqarrar'} className="w-full rounded-lg border-2 border-slate-200 p-3" />
          <button onClick={addWords} className="mt-3 rounded-full bg-red-600 px-6 py-2 font-bold text-white">Saqlash</button>
        </div>
      )}

      {mode === 'cards' && (
        <>
          <div className="flex flex-wrap justify-center gap-3">
            {([['all', 'Barchasi'], ['new', 'Yodlanmagan'], ['done', 'Yodlangan']] as const).map(([f, label]) => (
              <button key={f} className={pill(filter === f)} onClick={() => setFilter(f)}>{label}</button>
            ))}
            <button className={pill(hidden)} onClick={() => setHidden(!hidden)}>{hidden ? 'Tarjimani ochish' : 'Tarjimani yashirish'}</button>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Qidirish..." className="rounded-full bg-white px-5 py-2 text-slate-800" />
          </div>
          {!shown.length && <p>Bu filtrda so‘z yo‘q.</p>}
          <div className="grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((w) => (
              <div key={w.id} className={`rounded-xl border-b-4 bg-white p-5 text-slate-800 shadow-xl ${w.learned ? 'border-emerald-500' : 'border-red-600'}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-2xl font-bold">{w.word}</span>
                  <div className="flex gap-2">
                    <button aria-label="Eshitish" onClick={() => speak(w.word)} className="rounded-full bg-slate-100 p-2"><Volume2 size={18} /></button>
                    <button aria-label={w.learned ? 'Yodlanmagan deb belgilash' : 'Yodlandi deb belgilash'} onClick={() => toggle(w)} className={`rounded-full p-2 ${w.learned ? 'bg-emerald-500 text-white' : 'bg-slate-100'}`}><Check size={18} /></button>
                  </div>
                </div>
                <p className={`mt-1 text-lg text-red-600 ${hidden ? 'blur-sm hover:blur-none' : ''}`}>{w.translation}</p>
                {w.example && <p className="mt-3 text-sm italic text-slate-500">{w.example}</p>}
                <p className="mt-3 text-xs text-slate-400">{w.category} · {Math.min(w.correct_streak || 0, 3)}/3</p>
              </div>
            ))}
          </div>
        </>
      )}

      {mode !== 'cards' && active && (
        <form onSubmit={check} className="mx-auto max-w-xl space-y-5 rounded-2xl bg-white p-8 text-slate-800 shadow-2xl">
          <p className="text-slate-400">{(index % queue.length) + 1} / {queue.length} · ketma-ket {Math.min(active.correct_streak || 0, 3)}/3</p>
          {mode === 'dictation' && (
            <button type="button" aria-label="Qayta eshitish" onClick={() => speak(active.word)} className="mx-auto block rounded-full bg-red-600 p-6 text-white"><Volume2 size={36} /></button>
          )}
          <p className="text-3xl font-bold text-red-600">{active.translation}</p>
          {mode === 'typing' && masked && <p className="italic text-slate-500">{masked}</p>}
          {hint && <p className="font-bold">{active.word[0]}… ({active.word.length} belgi)</p>}
          <input autoFocus value={input} onChange={(e) => { setInput(e.target.value); setResult('idle'); }} placeholder="Inglizcha yozing..." className={`w-full rounded-xl border-4 p-4 text-center text-2xl font-bold focus:outline-none ${result === 'correct' ? 'border-emerald-500' : result === 'wrong' ? 'border-red-600' : 'border-slate-200'}`} />
          {result === 'wrong' && <p className="text-red-600">To‘g‘ri javob: <b>{active.word}</b></p>}
          <div className="flex justify-center gap-3">
            <button type="button" onClick={() => setHint(true)} className="rounded-full bg-slate-100 px-5 py-3 font-bold">Yordam</button>
            <button className="rounded-full bg-red-600 px-8 py-3 font-bold text-white">Tekshirish</button>
            <button type="button" onClick={() => next()} className="rounded-full bg-slate-100 px-5 py-3 font-bold">Keyingisi</button>
          </div>
        </form>
      )}
    </section>
  );
}