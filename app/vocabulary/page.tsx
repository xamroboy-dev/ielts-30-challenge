'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase, VocabWord } from '@/lib/supabase';
import VocabArena from '@/components/VocabArena';
import { useDay } from '@/components/Shell';

export default function Vocabulary() {
  const { day } = useDay();
  const [words, setWords] = useState<VocabWord[]>([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const r = await supabase.from('vocabulary_words').select('*').eq('day_number', day).order('created_at');
    if (r.error) setError('So‘zlar yuklanmadi. Sahifani yangilang.');
    else setWords(r.data as VocabWord[]);
  }, [day]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      {error && <p role="alert" className="mb-4 text-rose-300">{error}</p>}
      <VocabArena words={words} dayNumber={day} onWordsUpdated={load} />
    </>
  );
}