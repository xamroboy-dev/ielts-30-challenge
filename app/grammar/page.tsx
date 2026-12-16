'use client';
import { useEffect, useState } from 'react';
import { supabase, GrammarUnit } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

export default function Grammar() {
  const { day } = useDay();
  const [units, setUnits] = useState<GrammarUnit[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('grammar_units').select('*').eq('day_number', day).order('unit_number').then((r) => {
      if (r.error) setError('Unitlar yuklanmadi. Sahifani yangilang.');
      else setUnits(r.data as GrammarUnit[]);
    });
  }, [day]);

  const update = async (u: GrammarUnit, patch: Partial<GrammarUnit>) => {
    const { error } = await supabase.from('grammar_units').update(patch).eq('id', u.id);
    if (error) return setError('Saqlanmadi. Qayta urinib ko‘ring.');
    setError('');
    setUnits((list) => list.map((x) => (x.id === u.id ? { ...x, ...patch } : x)));
  };

  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold">{day}-kun grammatikasi</h1>
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      {units.map((u) => (
        <div key={u.id} className="rounded-2xl bg-white/5 p-5">
          <label className="flex cursor-pointer items-center gap-3 text-lg">
            <input type="checkbox" className="h-5 w-5 accent-emerald-400" checked={!!u.is_completed}
              onChange={() => update(u, { is_completed: !u.is_completed, completed_at: u.is_completed ? null : new Date().toISOString() } as Partial<GrammarUnit>)} />
            <span className={u.is_completed ? 'text-slate-400 line-through' : ''}>Unit {u.unit_number}. {u.title}</span>
          </label>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm text-emerald-300">{u.notes ? 'Qaydni ochish' : 'Qoida yozish'}</summary>
            <textarea rows={4} defaultValue={u.notes ?? ''} onBlur={(e) => update(u, { notes: e.target.value })} placeholder="Asosiy qoida yoki misol. Maydondan chiqqaningizda saqlanadi." className="mt-2 w-full rounded-xl border border-white/10 bg-transparent p-3" />
          </details>
        </div>
      ))}
    </div>
  );
}