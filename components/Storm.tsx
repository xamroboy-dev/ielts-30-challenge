"use client";
import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

const CLOUD = "M20 80C-10 80 0 40 40 48C45 10 110 0 135 35C165 5 235 15 235 55C280 40 310 80 270 90H20Z";
const CLOUDS = [
  { top: "4%", left: "-4%", width: "38vw", color: "#646c6e", time: 40 },
  { top: "0%", left: "30%", width: "46vw", color: "#545c5f", time: 55 },
  { top: "9%", left: "68%", width: "40vw", color: "#6b7374", time: 47 },
];

// Buzilgan havo: bulutlar, yomg'ir va vaqti-vaqti bilan yumshoq chaqmoq
export default function Storm() {
  const still = useReducedMotion();
  const [flash, setFlash] = useState(0);

  useEffect(() => {
    if (still) return;
    let id: ReturnType<typeof setTimeout>;
    const next = () => {
      id = setTimeout(() => {
        setFlash((n) => n + 1);
        window.dispatchEvent(new Event("sea:thunder"));
        next();
      }, 9000 + Math.random() * 9000);
    };
    next();
    return () => clearTimeout(id);
  }, [still]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ background: "linear-gradient(#7f898b, #a9ada6 55%, #c9c7bc)" }}>
      {CLOUDS.map((c) => (
        <svg key={c.left} viewBox="0 0 300 100" className="sea absolute opacity-80" style={{ top: c.top, left: c.left, width: c.width, animationDuration: `${c.time}s` }}>
          <path d={CLOUD} fill={c.color} />
        </svg>
      ))}
      <div className="rain absolute -inset-40 opacity-20" />
      {flash > 0 && (
        <div key={flash} className="bolt absolute inset-0">
          <svg viewBox="0 0 60 160" className="absolute top-[8%] h-[45vh]" style={{ left: `${flash % 2 ? 9 : 85}%` }}>
            <path d="M34 0L8 82H28L14 160L56 62H34L52 0Z" fill="#f4f0e6" />
          </svg>
        </div>
      )}
    </div>
  );
}
