'use client';
import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { supabase, GrammarUnit } from '@/lib/supabase';
import { useDay } from '@/components/Shell';

export default function Grammar() {
  const { day } = useDay();
  const [units, setUnits] = useState<GrammarUnit[]>([]);
  const [status, setStatus] = useState('Yuklanmoqda...');

  useEffect(() => {
    supabase.from('grammar_units').select('*').eq('day_number', day).order('unit_number').then((r) => {
      if (r.error) return setStatus('Unitlar yuklanmadi. Sahifani yangilang.');
      setUnits(r.data as GrammarUnit[]);
      setStatus('');
    });
  }, [day]);

  const update = async (u: GrammarUnit, patch: Record<string, unknown>) => {
    const { error } = await supabase.from('grammar_units').update(patch).eq('id', u.id);
    setStatus(error ? 'Saqlanmadi. Qayta urinib ko‘ring.' : '');
    if (error) return;
    setUnits((list) => list.map((x) => (x.id === u.id ? { ...x, ...patch } : x)));
    if (patch.is_completed) confetti();
  };

  const done = units.filter((u) => u.is_completed).length;

  return (
    <section className="space-y-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold uppercase">{day}-kun grammatikasi</h1>
        <p className="mt-2 text-xl"><b className="text-amber-300">{done}</b> / {units.length} unit tugatildi</p>
      </div>
      {status && <p role="status" className="text-center">{status}</p>}
      {units.map((u) => (
        <div key={u.id} className={`rounded-xl border-l-8 bg-white p-6 text-slate-800 shadow-xl ${u.is_completed ? 'border-emerald-500' : 'border-red-600'}`}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-bold uppercase text-red-600">Unit {u.unit_number}</p>
              <p className="text-2xl font-bold">{u.title}</p>
            </div>
            <button onClick={() => update(u, { is_completed: !u.is_completed, completed_at: u.is_completed ? null : new Date().toISOString() })}
              className={`rounded-full px-6 py-2 font-bold text-white ${u.is_completed ? 'bg-emerald-500' : 'bg-red-600'}`}>
              {u.is_completed ? '✓ Tugatildi' : 'Tugatdim'}
            </button>
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer font-bold text-slate-500">{u.notes ? 'Qaydni ochish' : 'Qoida yozish'}</summary>
            <textarea rows={4} defaultValue={u.notes ?? ''} onBlur={(e) => update(u, { notes: e.target.value })} placeholder="Asosiy qoida yoki misol. Maydondan chiqqaningizda saqlanadi." className="mt-2 w-full rounded-lg border-2 border-slate-200 p-3" />
          </details>
        </div>
      ))}
    </section>
  );
}