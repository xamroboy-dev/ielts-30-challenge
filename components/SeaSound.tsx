"use client";
import { useEffect, useRef, useState } from "react";

// Ovoz fayl kerak emas: dengiz va yomg'ir brauzerning o'zida yaratiladi
function startSea() {
  const ctx = new AudioContext();
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5);
  master.connect(ctx.destination);

  const layer = (type: BiquadFilterType, freq: number, volume: number, swell = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(master);
    src.start(0, Math.random() * 3);
    if (swell) {
      // to'lqinning kelib-ketishi
      const lfo = ctx.createOscillator();
      lfo.frequency.value = swell;
      const depth = ctx.createGain();
      depth.gain.value = volume * 0.8;
      lfo.connect(depth).connect(gain.gain);
      lfo.start();
    }
  };

  layer("lowpass", 450, 0.35, 0.13); // katta to'lqin
  layer("lowpass", 900, 0.12, 0.21); // mayda to'lqin
  layer("highpass", 3500, 0.03); // yomg'ir

  // yuk kemaga tushgandagi "tuk" ovozi
  const plop = () => {
    if (ctx.state !== "running") return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(130, ctx.currentTime + 0.25);
    g.gain.setValueAtTime(0.4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(g).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  };

  // momaqaldiroq: past chastotali gumburlash
  const thunder = () => {
    if (ctx.state !== "running") return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 160;
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1.4, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3);
    src.connect(low).connect(g).connect(master);
    src.start(t);
    src.stop(t + 3);
  };

  return {
    ctx,
    thunder,
    plop,
    fadeOut: () => {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    },
    close: () => {
      if (ctx.state !== "closed") void ctx.close();
    },
  };
}

export default function SeaSound() {
  const sea = useRef<ReturnType<typeof startSea> | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    // Ovozni darrov yoqishga urinamiz. Brauzer to'ssa, birinchi bosishda yoqiladi.
    const resume = (e: Event) => {
      if ((e.target as Element | null)?.closest?.("[data-sea]")) return;
      void sea.current?.ctx.resume();
    };
    const start = () => {
      if (sea.current) return;
      const next = startSea();
      sea.current = next;
      const update = () => setOn(next.ctx.state === "running");
      next.ctx.onstatechange = update;
      update();
    };
    window.addEventListener("pointerdown", resume);
    window.addEventListener("keydown", resume);
    const plop = () => sea.current?.plop();
    const thunder = () => sea.current?.thunder();
    window.addEventListener("sea:thunder", thunder);
    window.addEventListener("sea:on", start);
    window.addEventListener("sea:plop", plop);
    return () => {
      window.removeEventListener("pointerdown", resume);
      window.removeEventListener("keydown", resume);
      window.removeEventListener("sea:on", start);
      window.removeEventListener("sea:thunder", thunder);
      window.removeEventListener("sea:plop", plop);
      sea.current?.close();
      sea.current = null;
    };
  }, []);

  const toggle = () => {
    if (on) {
      const old = sea.current;
      old?.fadeOut();
      setTimeout(() => old?.close(), 900);
      sea.current = null;
      setOn(false);
    } else {
      // brauzer to'sib turgan bo'lsa davom ettiramiz, aks holda yangisini ochamiz
      if (sea.current) void sea.current.ctx.resume();
      else sea.current = startSea();
      setOn(true);
    }
  };

  const label = on ? "Ovozni o‘chirish" : "Ovozni yoqish";

  return (
    <button
      type="button"
      data-sea
      onClick={toggle}
      aria-label={label}
      title={label}
      className="fixed bottom-24 right-4 md:bottom-5 z-[110] grid h-12 w-12 place-items-center rounded-full border-2 border-[#151716] bg-[#e9e4d8] text-[#151716] hover:bg-[#151716] hover:text-[#e9e4d8]"
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /> : <path d="m16 9 6 6m0-6-6 6" />}
      </svg>
    </button>
  );
}
