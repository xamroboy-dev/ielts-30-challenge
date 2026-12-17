"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Languages, Clapperboard, Lock, Sparkles, Download } from "lucide-react";
import ProgressRing from "@/components/ProgressRing";
import DayNote from "@/components/DayNote";
import { supabase, ChallengeDay } from "@/lib/supabase";
import { downloadDayReport } from "@/lib/report";
import { StartCard } from "@/components/Journey";
import { useDay } from "@/components/Shell";

type Count = { done: number; total: number };

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45 } },
};

export default function Dashboard() {
  const { day, unlockedMaxDay, setDay, startDate, setStartDate, daysLeft, notify } = useDay();
  const [days, setDays] = useState<ChallengeDay[]>([]);
  const [grammar, setGrammar] = useState<Count>({ done: 0, total: 5 });
  const [vocab, setVocab] = useState<Count>({ done: 0, total: 40 });
  const [episodeDone, setEpisodeDone] = useState(0);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const count = (table: string) =>
      supabase.from(table).select("id", { count: "exact", head: true }).eq("day_number", day);

    Promise.all([
      supabase.from("challenge_days").select("*").order("day_number"),
      count("grammar_units"),
      count("grammar_units").eq("is_completed", true),
      count("vocabulary_words"),
      count("vocabulary_words").eq("learned", true),
    ]).then(([d, g, gd, v, vd]) => {
      if ([d, g, gd, v, vd].some((r) => r.error)) {
        setStatus("Ma’lumot yuklanmadi. Sahifani yangilang.");
        return;
      }

      const list = (d.data ?? []) as ChallengeDay[];
      setDays(list);
      setEpisodeDone(list.find((x) => x.day_number === day)?.episode_watched ? 1 : 0);

      setGrammar({
        done: gd.count ?? 0,
        total: g.count && g.count > 0 ? g.count : 5,
      });
      setVocab({
        done: vd.count ?? 0,
        total: v.count && v.count > 0 ? v.count : 40,
      });
      setStatus("");
    });
  }, [day]);

  const download = async (n: number) => {
    notify(`${n}-kun hisoboti tayyorlanmoqda...`);
    try {
      await downloadDayReport(n);
    } catch (e) {
      console.error(e);
      notify("Hisobot yuklab olinmadi. Qayta urinib ko‘ring.");
    }
  };

  const grammarPct = grammar.total > 0 ? Math.min(100, (grammar.done / grammar.total) * 100) : 0;
  const vocabPct = vocab.total > 0 ? Math.min(100, (vocab.done / vocab.total) * 100) : 0;
  const episodePct = episodeDone ? 100 : 0;

  const total = Math.round(
    ((grammar.done / Math.max(1, grammar.total)) +
      (vocab.done / Math.max(1, vocab.total)) +
      episodeDone) /
      3 *
      100
  );

  const cards = [
    {
      href: "/grammar",
      title: "Grammar Units",
      desc: "Kunlik qoidalar va 6 tadan inglizcha gap",
      icon: BookOpen,
      color: "#a63a2b",
      value: grammarPct,
      meta: `${grammar.done} / ${grammar.total} unit`,
    },
    {
      href: "/vocabulary",
      title: "Vocabulary Deck",
      desc: "Kunlik so'zlar, audio va takrorlash",
      icon: Languages,
      color: "#a63a2b",
      value: vocabPct,
      meta: `${vocab.done} / ${vocab.total} so'z`,
    },
    {
      href: "/cinema",
      title: "Daily Episode",
      desc: "Serial seriyasi va foydali iboralar",
      icon: Clapperboard,
      color: "#565c5a",
      value: episodePct,
      meta: episodeDone ? "Ko'rildi" : `${day}-seriya`,
    },
  ];

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
      <StartCard startDate={startDate} daysLeft={daysLeft} onChange={setStartDate} />
      {status && <p role="alert" className="text-sm font-semibold text-brand">{status}</p>}

      {/* HERO */}
      <motion.section variants={item} className="card relative overflow-hidden p-8 md:p-10">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand/20 blur-3xl" />
        <div className="relative flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-sm border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
              <Sparkles className="h-3.5 w-3.5" /> KUN {day} / 30
            </span>
            <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight md:text-5xl">
              Bugungi <span className="text-gradient">reja</span> tayyor
            </h1>
            <p className="mt-3 text-base text-muted">
              Grammatika, lug'at va serialni bajaring. Har kuni 1% yaxshilanish, 30 kunda katta natija.
            </p>
            <Link href="/grammar" className="btn-primary mt-6 inline-flex items-center gap-2">
              Boshlash <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ProgressRing value={total} size={132} stroke={11} />
            <span className="eyebrow">Bugungi progress</span>
          </div>
        </div>
      </motion.section>

      {/* 3 TA KARTA */}
      <section className="grid gap-5 md:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <motion.div key={c.href} variants={item}>
              <Link href={c.href} className="card card-hover group flex h-full flex-col p-6">
                <div className="flex items-start justify-between">
                  <div
                    className="grid h-12 w-12 place-items-center rounded-2xl"
                    style={{ background: `${c.color}1f`, color: c.color }}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <ProgressRing value={c.value} size={56} stroke={6} color={c.color} />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold">{c.title}</h3>
                <p className="mt-1 text-sm text-muted">{c.desc}</p>
                <div className="mt-auto flex items-center justify-between pt-6 text-sm">
                  <span className="font-medium text-ink/80">{c.meta}</span>
                  <span className="flex items-center gap-1 font-semibold" style={{ color: c.color }}>
                    Ochish <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </section>

      {/* KUNLIK QAYD */}
      <motion.div variants={item}>
        <DayNote key={day} day={day} />
      </motion.div>

      {/* 30 KUNLIK YO'L */}
      <motion.section variants={item} className="card p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">30 kunlik yo'l</h2>
          <span className="eyebrow">
            {day} / 30 · {unlockedMaxDay}-kungacha ochiq
          </span>
        </div>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-10 md:grid-cols-15">
          {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => {
            const locked = n > unlockedMaxDay;
            const current = n === day;
            const watchedDay = !!days.find((x) => x.day_number === n)?.episode_watched;
            return (
              <div key={n} className="relative aspect-square">
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => !locked && setDay(n)}
                  className={`grid h-full w-full place-items-center rounded-xl border text-sm font-semibold transition ${
                    current
                      ? "cursor-pointer border-brand bg-brand text-[#f4f0e6] shadow-lg shadow-brand/30"
                      : locked
                        ? "cursor-not-allowed border-line bg-surface/50 text-muted/60"
                        : watchedDay
                          ? "cursor-pointer border-brand/40 bg-brand/15 text-brand hover:border-brand/70"
                          : "cursor-pointer border-line bg-surface-2 text-ink hover:border-brand/50"
                  }`}
                >
                  {locked ? <Lock className="h-3.5 w-3.5" /> : n}
                </button>
                {!locked && (
                  <button
                    type="button"
                    onClick={() => download(n)}
                    title={`${n}-kun hisobotini yuklab olish`}
                    aria-label={`${n}-kun hisobotini yuklab olish`}
                    className="absolute right-0.5 top-0.5 cursor-pointer rounded border border-ink bg-bg p-0.5 text-ink hover:bg-ink hover:text-bg"
                  >
                    <Download className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </motion.section>
    </motion.div>
  );
}