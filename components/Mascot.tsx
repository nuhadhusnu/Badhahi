"use client";
import { useEffect, useRef, useState } from "react";
export default function Mascot({ size = 110 }: { size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [hop, setHop] = useState(0);
  useEffect(() => {
    const scroll = () => { const y = window.scrollY;
      ref.current?.style.setProperty("--dy", `${Math.min(y * 0.12, 18)}px`);
      ref.current?.style.setProperty("--tilt", `${Math.sin(y / 60) * 10}deg`); };
    const tap = () => setHop(n => n + 1);
    addEventListener("scroll", scroll, { passive: true }); addEventListener("click", tap);
    return () => { removeEventListener("scroll", scroll); removeEventListener("click", tap); };
  }, []);
  return <div ref={ref} className="mascot" style={{ width: size }} aria-hidden>
    <svg key={hop} className={hop ? "hop" : ""} viewBox="0 0 120 110">
      <path className="spark" d="M96 22l8-12M104 32l13-7" stroke="#ffb100" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="60" cy="62" rx="44" ry="40" fill="#fffaf0" stroke="#d9e6e3" strokeWidth="2" />
      <g stroke="#123b40" strokeWidth="4" fill="none" strokeLinecap="round"><path className="eye" d="M38 57q7-9 14 0" /><path d="M68 57q7-9 14 0" /></g>
      <path d="M48 70q12 16 24 0z" fill="#123b40" />
      <g fill="#fffaf0" stroke="#d9e6e3" strokeWidth="2"><ellipse cx="26" cy="96" rx="16" ry="11" /><ellipse cx="94" cy="96" rx="16" ry="11" /></g>
    </svg></div>;
}
