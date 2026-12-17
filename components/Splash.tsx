"use client";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { Caveat_Brush } from "next/font/google";

const brush = Caveat_Brush({ subsets: ["latin", "latin-ext"], weight: "400" });

// Bitta to'lqin: ekrandan keng, chapga-o'ngga chayqaladi
const WAVE =
  "M0 120 C150 40 260 40 380 110 C470 160 560 30 720 70 C860 105 930 170 1080 100 C1200 45 1330 60 1440 120 L1440 320 L0 320 Z";

const TRIP = 8; // safar necha soniya davom etadi
const CARGO = ["Grammar", "Lug‘at", "Serial"];
const FISH = "M4 30 C28 0 78 0 100 24 L118 8 L114 30 L118 52 L100 36 C78 60 28 60 4 30Z";
const FISH_COLORS = ["#a63a2b", "#f4f0e6", "#9a9c95"];

const waves = [
  { bottom: "18vh", color: "#9a9c95", time: 7, shift: 60 },
  { bottom: "8vh", color: "#565c5a", time: 5.5, shift: -80 },
  { bottom: "-4vh", color: "#151716", time: 4.5, shift: 70 },
];

export default function Splash({
  day,
  daysLeft,
  onDone,
  title = "IELTSroutine",
  subtitle,
  counter = "Bilim yuklanmoqda",
  doneText = "Yuklar ortildi. Oq yo‘l!",
  autoSound = true,
}: {
  day: number;
  daysLeft: number;
  onDone: () => void;
  title?: string;
  subtitle?: string;
  counter?: string;
  doneText?: string;
  autoSound?: boolean;
}) {
  const still = useReducedMotion();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null); // null: hali boshlanmagan
  const [loaded, setLoaded] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    // hech narsa bosmasdan o'zi boshlanadi
    const id = setTimeout(() => {
      if (autoSound) window.dispatchEvent(new Event("sea:on"));
      setSize({ w: window.innerWidth, h: window.innerHeight });
    }, 300);
    return () => clearTimeout(id);
  }, [autoSound]);

  const w = size?.w ?? 0;
  const h = size?.h ?? 0;
  const boatW = Math.min(h * 0.52, w * 0.62);
  const x0 = w * 0.02;
  const boatX = (t: number) => x0 + ((w - x0) * t) / TRIP;
  // har bir yuk: suvdagi joyi va qayiq unga yetib kelgan payt
  const items = CARGO.map((name, i) => {
    const x = w * (0.36 + i * 0.18);
    const at = Math.max(0.8 + i * 1.4, ((x - x0 - boatW / 2) * TRIP) / (w - x0));
    return { name, x, at };
  });
  const times = items.map((c) => c.at + 0.6).join();

  useEffect(() => {
    if (!size) return;
    const ids = times.split(",").map((t, i) =>
      setTimeout(() => {
        setLoaded(i + 1);
        window.dispatchEvent(new Event("sea:plop"));
      }, Number(t) * 1000)
    );
    ids.push(setTimeout(() => done.current(), (still ? 2 : TRIP + 0.3) * 1000));
    return () => ids.forEach(clearTimeout);
  }, [size, times, still]);

  const loop = (time: number) => ({ duration: time, repeat: Infinity, ease: "easeInOut" as const });

  return (
    <motion.div
      exit={{ opacity: 0, y: "-100%" }}
      transition={{ duration: 0.9, ease: "easeInOut" }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#e9e4d8] text-[#151716]"
    >
      <button type="button" onClick={onDone} className={`${brush.className} absolute right-5 top-4 z-20 text-xl underline opacity-60`}>
        O‘tkazib yuborish
      </button>

      {/* yomg'ir */}
      <motion.div
        className="pointer-events-none absolute -inset-40 opacity-25"
        style={{
          background: "repeating-linear-gradient(105deg, transparent 0 22px, #151716 22px 23px, transparent 23px 47px)",
          maskImage: "repeating-linear-gradient(180deg, #000 0 60px, transparent 60px 130px)",
        }}
        animate={still ? undefined : { y: [0, 130] }}
        transition={{ duration: 0.45, repeat: Infinity, ease: "linear" }}
      />

      <motion.div
        initial={{ opacity: 0, filter: "blur(14px)" }}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        transition={{ duration: 1.8 }}
        className={`${brush.className} relative z-10 px-6 pt-[7vh] text-center`}
      >
        <h1 className="text-7xl leading-none md:text-8xl">{title}</h1>
        <p className="mt-3 text-2xl md:text-3xl">
          {subtitle ?? `30 kunlik safar. ${daysLeft > 0 ? `${daysLeft} kundan keyin boshlanadi.` : `Bugun ${day}-kun.`}`}
        </p>
        <p className="mt-3 min-h-8 text-2xl text-[#a63a2b]">
          {loaded === 3 ? doneText : `${counter}: ${loaded} / 3`}
        </p>
      </motion.div>

      {waves.map((wave, i) => (
        <div key={wave.color}>
          <motion.svg
            viewBox="0 0 1440 320"
            preserveAspectRatio="none"
            className="absolute -left-[10%] h-[34vh] w-[120%]"
            style={{ bottom: wave.bottom }}
            animate={still ? undefined : { x: [0, wave.shift, 0], y: [0, 18, 0] }}
            transition={loop(wave.time)}
          >
            <path d={WAVE} fill={wave.color} />
          </motion.svg>

          {i === 1 && (
            <motion.div
              key={size ? "sail" : "wait"}
              className="absolute bottom-[13vh] left-0 w-[min(52vh,62vw)]"
              initial={{ x: size ? x0 : "2vw" }}
              animate={{ x: size && !still ? boatX(TRIP) : "2vw" }}
              transition={{ duration: TRIP, ease: "linear" }}
            >
              <motion.svg viewBox="0 0 120 100" className="w-full overflow-visible" animate={still ? undefined : { rotate: [-4, 4, -4], y: [0, 10, 0] }} transition={loop(3)}>
                <path d="M60 72 L58 4" stroke="#151716" strokeWidth="2.5" />
                <path d="M61 6 Q108 30 100 52 L62 56 Z" fill="#a63a2b" />
                {/* dengizchi: shim, yo'l-yo'l ko'ylak, yuz, qalpoq */}
                <path d="M30 60 L27 72 M37 60 L40 72" stroke="#151716" strokeWidth="5" strokeLinecap="round" />
                <path d="M25 45 Q33 39 42 45 L40 62 L27 62Z" fill="#f4f0e6" stroke="#151716" strokeWidth="1.2" />
                <path d="M26 49 H41 M26.5 54 H40.5 M27 59 H40" stroke="#565c5a" strokeWidth="2" />
                <path d="M26 46 Q20 54 24 60" stroke="#151716" strokeWidth="3" strokeLinecap="round" fill="none" />
                <circle cx="24" cy="60" r="2" fill="#e3b591" />
                <circle cx="33.5" cy="33" r="8" fill="#e3b591" stroke="#151716" strokeWidth="1.2" />
                <circle cx="25.8" cy="34" r="1.8" fill="#e3b591" stroke="#151716" strokeWidth="0.8" />
                <path d="M25 30 Q26 21 34 22 Q42 22 42 29Z" fill="#151716" />
                <path d="M37 28.5 L46 29.5" stroke="#151716" strokeWidth="2" strokeLinecap="round" />
                <circle cx="34.5" cy="32.5" r="1.1" fill="#151716" />
                <circle cx="39" cy="32.5" r="1.1" fill="#151716" />
                <path d="M34 37 Q37 39.5 40 37" stroke="#151716" strokeWidth="1" strokeLinecap="round" fill="none" />
                <motion.g key={loaded} style={{ originX: 0, originY: 1 }} animate={{ rotate: [0, -50, 0] }} transition={{ duration: 0.7 }}>
                  <path d="M40 46 Q47 52 54 54" stroke="#151716" strokeWidth="3" strokeLinecap="round" fill="none" />
                  <circle cx="54.5" cy="54" r="2.4" fill="#e3b591" stroke="#151716" strokeWidth="0.8" />
                </motion.g>
                {CARGO.slice(0, loaded).map((name, n) => (
                  <motion.g key={name} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                    <g transform={`translate(${63 + n * 14} 57) scale(0.14 0.2)`}>
                      <path d={FISH} fill={FISH_COLORS[n]} stroke="#151716" strokeWidth="7" />
                    </g>
                  </motion.g>
                ))}
                <path d="M8 68 Q60 82 114 62 Q100 92 62 93 Q26 92 8 68Z" fill="#151716" />
              </motion.svg>
            </motion.div>
          )}
        </div>
      ))}

      {/* vazifa-baliqlar: birma-bir suvdan sakrab kemaga tushadi */}
      {size && !still && items.map((c, i) => {
        const end = boatX(c.at + 0.6) + boatW * 0.72;
        return (
          <motion.div
            key={c.name}
            className={`${brush.className} absolute bottom-[14vh] left-0 -ml-16 w-32`}
            initial={{ x: c.x, y: 0, opacity: 1, scale: 1, rotate: 0 }}
            animate={{
              x: [c.x, (c.x + end) / 2, end],
              y: [0, -h * 0.32, -boatW * 0.27],
              scale: [1, 1.15, 0.3],
              rotate: [-25, 0, 35],
              opacity: [1, 1, 0],
            }}
            transition={{ delay: c.at - 0.3, duration: 0.9, ease: "easeInOut" }}
            aria-label={`${i + 1}-vazifa: ${c.name}`}
          >
            <svg viewBox="0 0 122 60" className="w-full overflow-visible">
              <path d={FISH} fill={FISH_COLORS[i]} stroke="#151716" strokeWidth="2.5" />
              <circle cx="17" cy="25" r="3.5" fill="#151716" />
              <text x="62" y="37" textAnchor="middle" fontSize="21" fill={i === 0 ? "#f4f0e6" : "#151716"}>{c.name}</text>
            </svg>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
