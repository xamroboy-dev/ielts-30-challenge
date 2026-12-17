"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { Check, Film, Plus, Trash2, Volume2 } from "lucide-react";
import { supabase, ChallengeDay } from "@/lib/supabase";
import { useDay } from "@/components/Shell";


const field =
  "rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink placeholder:text-muted/60 transition focus:border-[#a63a2b] focus:bg-surface focus:outline-none";

function speakPhrase(text: string, onDone?: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
    onDone?.();
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const gbVoice =
      voices.find((v) => v.lang.startsWith("en-GB")) ||
      voices.find((v) => v.lang.startsWith("en")) ||
      null;
    if (gbVoice) u.voice = gbVoice;
    u.onend = () => onDone?.();
    u.onerror = () => onDone?.();
    window.speechSynthesis.speak(u);
  } catch {
    onDone?.();
  }
}

export default function Cinema() {
  const { day, notify } = useDay();
  const [data, setData] = useState<ChallengeDay | null>(null);
  const [title, setTitle] = useState("");
  const [phrase, setPhrase] = useState("");
  const [meaning, setMeaning] = useState("");
  const [error, setError] = useState("");
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);

  useEffect(() => {
    setError("");
    supabase
      .from("challenge_days")
      .select("*")
      .eq("day_number", day)
      .single()
      .then((r) => {
        if (r.error) {
          setError("Seriya yuklanmadi. Sahifani yangilang.");
          return;
        }
        const row = r.data as ChallengeDay;
        setData(row);
        setTitle(row.episode_title ?? "");
      });
  }, [day]);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const update = async (patch: Partial<ChallengeDay>) => {
    const { error: dbErr } = await supabase
      .from("challenge_days")
      .update(patch)
      .eq("day_number", day);

    if (dbErr) {
      setError("Saqlanmadi. Qayta urinib ko‘ring.");
      notify("Saqlashda xatolik yuz berdi");
      return false;
    }

    setError("");
    setData((d) => (d ? { ...d, ...patch } : d));
    if (patch.episode_watched) {
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
      notify(`${day}-seriya ko‘rildi deb belgilandi!`);
    } else if (patch.episode_watched === false) {
      notify(`${day}-seriya ko‘rilmagan deb belgilandi`);
    }
    return true;
  };

  const phrases = data?.episode_phrases ?? [];

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !phrase.trim() || !meaning.trim()) return;
    const nextList = [...phrases, { phrase: phrase.trim(), meaning: meaning.trim() }];
    if (await update({ episode_phrases: nextList })) {
      setPhrase("");
      setMeaning("");
      notify("Yangi ibora qo‘shildi");
    }
  };

  const removePhrase = async (idx: number) => {
    if (!data) return;
    const nextList = phrases.filter((_, n) => n !== idx);
    if (await update({ episode_phrases: nextList })) {
      notify("Ibora o‘chirildi");
    }
  };

  const handleSpeak = (idx: number, text: string) => {
    setSpeakingIdx(idx);
    speakPhrase(text, () => {
      setSpeakingIdx((cur) => (cur === idx ? null : cur));
    });
  };

  const isWatched = !!data?.episode_watched;

  return (
    <section className="space-y-8">
      {/* The Boat uslubidagi seriya bloki */}
      <div className="card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
          <div>
            <span className="inline-flex items-center gap-2 rounded-sm border border-[#a63a2b]/35 bg-[#a63a2b]/10 px-3.5 py-1 text-xs font-bold text-[#a63a2b]">
              <Film className="h-3.5 w-3.5" /> 30 kunlik safar · Kino va serial
            </span>
            <h1 className={`font-bold mt-3 text-5xl leading-none tracking-wide text-ink sm:text-6xl`}>
              {day}-seriya
            </h1>
            <p className="mt-2 text-sm text-muted">
              Bugun qaysi kino yoki serial seriyasi ko‘rilganini belgilang.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface-2 px-5 py-3.5 text-right">
            <span className="eyebrow">Holat</span>
            <p className="mt-1 font-display text-xl font-bold text-[#a63a2b]">
              {isWatched ? "Ko‘rildi" : "Kutilmoqda"}
            </p>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 text-sm font-bold text-[#a63a2b]">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => {
              if (data && title.trim() !== (data.episode_title ?? "")) {
                update({ episode_title: title.trim() }).then((ok) => {
                  if (ok) notify("Seriya nomi saqlandi");
                });
              }
            }}
            placeholder="Masalan: Friends S01E01"
            className={`${field} flex-1 font-medium`}
          />

          <button
            type="button"
            disabled={!data}
            onClick={() => update({ episode_watched: !isWatched })}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-sm border-2 px-6 py-3 text-xs font-extrabold transition active:scale-95 disabled:opacity-45 ${
              isWatched
                ? "border-[#565c5a] bg-[#565c5a] text-white hover:opacity-90"
                : "border-[#a63a2b] bg-[#a63a2b] text-white hover:bg-[#8d3023]"
            }`}
          >
            <Check className="h-4 w-4" />
            <span>{isWatched ? "Ko‘rildi" : "Ko‘rdim"}</span>
          </button>
        </div>
      </div>

      {/* Yangi iboralar bo'limi */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className={`font-bold text-4xl leading-none text-ink`}>
            Yangi iboralar
          </h2>
          <span className="eyebrow">{phrases.length} ta ibora</span>
        </div>

        <form onSubmit={add} className="card flex flex-wrap gap-3 p-5">
          <input
            value={phrase}
            onChange={(e) => setPhrase(e.target.value)}
            placeholder="Inglizcha ibora"
            className={`${field} flex-1`}
          />
          <input
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            placeholder="O‘zbekcha ma’nosi"
            className={`${field} flex-1`}
          />
          <button
            type="submit"
            disabled={!data}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm bg-[#a63a2b] px-6 py-3 text-xs font-extrabold text-white transition hover:bg-[#8d3023] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            <span>Qo‘shish</span>
          </button>
        </form>

        {phrases.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {phrases.map((p, i) => {
              const activeSpeak = speakingIdx === i;
              return (
                <div
                  key={i}
                  className="card card-hover flex flex-col justify-between border-b-4 border-b-[#a63a2b] p-5"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => handleSpeak(i, p.phrase)}
                      title="Eshitish"
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xl font-extrabold transition ${
                        activeSpeak
                          ? "bg-[#a63a2b] text-white ring-4 ring-[#a63a2b]/25"
                          : "text-ink hover:bg-surface-2 hover:text-[#a63a2b]"
                      }`}
                    >
                      <Volume2 className="h-5 w-5 shrink-0 text-[#a63a2b]" />
                      <span>{p.phrase}</span>
                    </button>
                    <p className="mt-2 text-sm text-muted">{p.meaning}</p>
                  </div>

                  <div className="mt-4 flex justify-end border-t border-line pt-2.5">
                    <button
                      type="button"
                      onClick={() => removePhrase(i)}
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#a63a2b] transition hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>O‘chirish</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
