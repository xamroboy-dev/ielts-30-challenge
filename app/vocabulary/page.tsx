"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase, VocabWord } from "@/lib/supabase";
import VocabArena from "@/components/VocabArena";
import { useDay } from "@/components/Shell";

export default function Vocabulary() {
  const { day } = useDay();
  const [words, setWords] = useState<VocabWord[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const r = await supabase
      .from("vocabulary_words")
      .select("*")
      .eq("day_number", day)
      .order("created_at");
    if (r.error) {
      setError("So‘zlar yuklanmadi. Sahifani yangilang.");
    } else {
      setWords((r.data ?? []) as VocabWord[]);
    }
  }, [day]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#a63a2b]/40 bg-[#a63a2b]/10 px-4 py-3 text-sm font-bold text-[#a63a2b]"
        >
          {error}
        </div>
      )}
      <VocabArena words={words} dayNumber={day} onWordsUpdated={load} />
    </div>
  );
}
