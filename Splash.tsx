"use client";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";
import { Caveat_Brush } from "next/font/google";

const brush = Caveat_Brush({ subsets: ["latin", "latin-ext"], weight: "400" });

// Bitta to'lqin: ekrandan keng, chapga-o'ngga chayqaladi
const WAVE =
  "M0 120 C150 40 260 40 380 110 C470 160 560 30 720 70 C860 105 930 170 1080 100 C1200 45 1330 60 1440 120 L1440 320 L0 320 Z";

const TRIP = 4.5; // qayiq necha soniyada suzib o'tadi
// vazifa nomi va qayiq uning tagidan o'tadigan payt
const TASKS = [
  { name: "Grammar", at: TRIP * 0.36 },
  { name: "Lug‘at", at: TRIP * 0.5 },
  { name: "Serial", at: TRIP * 0.64 },
];

const waves = [
  { bottom: "18vh", color: "#9a9c95", time: 7, shift: 60 },
  { bottom: "8vh", color: "#565c5a", time: 5.5, shift: -80 },
  { bottom: "-4vh", color: "#151716", time: 4.5, shift: 70 },
];

export default function Splash({
  day,
  daysLeft,
  onDone,
}: {
  day: number;
  daysLeft: number;
  onDone: () => void;
}) {
  const still = useReducedMotion();
  // safar tugagach sayt o'zi ochiladi
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const id = setTimeout(() => done.current(), TRIP * 1000);
    return () => clearTimeout(id);
  }, []);

  const loop = (time: number) => ({
    duration: time,
    repeat: Infinity,
    ease: "easeInOut" as const,
  });

  return (
    <motion.div
      exit={{ opacity: 0, y: "-100%" }}
      transition={{ duration: 0.9, ease: "easeInOut" }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#e9e4d8] text-[#151716]"
    >
      {/* yomg'ir */}
      <motion.div
        className="pointer-events-none absolute -inset-40 opacity-25"
        style={{
          background:
            "repeating-linear-gradient(105deg, transparent 0 22px, #151716 22px 23px, transparent 23px 47px)",
          maskImage:
            "repeating-linear-gradient(180deg, #000 0 60px, transparent 60px 130px)",
        }}
        animate={still ? undefined : { y: [0, 130] }}
        transition={{ duration: 0.45, repeat: Infinity, ease: "linear" }}
      />

      <motion.div
        initial={{ opacity: 0, filter: "blur(14px)" }}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 1.8 }}
        className={`${brush.className} relative z-10 px-6 pt-[12vh] text-center`}
      >
        <h1 className="text-7xl leading-none md:text-9xl">IELTSroutine</h1>
        <p className="mt-4 text-2xl md:text-3xl">
          30 kunlik safar. {daysLeft > 0 ? `${daysLeft} kundan keyin boshlanadi.` : `Bugun ${day}-kun.`}
        </p>
        <ul className="mt-6 flex justify-center gap-6 text-2xl md:gap-16 md:text-3xl">
          {TASKS.map((t) => (
            <motion.li key={t.name} className="flex items-center gap-2" initial={{ opacity: 0.35 }} animate={{ opacity: 1 }} transition={{ delay: t.at, duration: 0.3 }}>
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="10" stroke="#151716" strokeWidth="2" />
                <motion.path d="m7 12 4 4 9-10" stroke="#a63a2b" strokeWidth="3.5" strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: t.at, duration: 0.4 }} />
              </svg>
              {t.name}
            </motion.li>
          ))}
        </ul>
        <button type="button" onClick={onDone} className="mt-5 text-lg underline opacity-70">
          O‘tkazib yuborish
        </button>
      </motion.div>

      {waves.map((w, i) => (
        <div key={w.color}>
          <motion.svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className="absolute -left-[10%] h-[34vh] w-[120%]"
            style={{ bottom: w.bottom }}
            animate={still ? undefined : { x: [0, w.shift, 0], y: [0, 18, 0] }}
            transition={loop(w.time)}
          >
            <path d={WAVE} fill={w.color} />
          </motion.svg>

          {i === 1 && (
            <motion.div
              className="absolute bottom-[25vh] w-32 md:w-48"
              initial={{ left: "-18%" }}
              animate={{ left: "102%" }}
              transition={{ duration: TRIP, ease: "linear" }}
            >
              <motion.svg viewBox="0 0 120 100" animate={still ? undefined : { rotate: [-7, 7, -7], y: [0, 14, 0] }} transition={loop(1.8)}>
                <path d="M8 68 Q60 82 114 62 Q100 92 62 93 Q26 92 8 68Z" fill="#151716" />
                <path d="M60 72 L58 8" stroke="#151716" strokeWidth="3" />
                <path d="M62 10 Q100 34 96 58 L63 62 Z" fill="#a63a2b" />
              </motion.svg>
            </motion.div>
          )}
        </div>
      ))}
    </motion.div>
  );
}
