"use client";
import { useT } from "@/lib/i18n";

// Top 10 of the year get the gold shield; every other donor is a Blood Hero.
export default function DonorBadge({ shield, crown, big }: { shield: boolean; crown?: boolean; big?: boolean }) {
  const T = useT();
  if (!shield) return <span className="herotag">{T("Blood Hero")}</span>;
  // Gold shield, a blood drop with a heartbeat line, and a TOP 10 ribbon.
  return <svg className={big ? "donorshield big" : "donorshield"} role="img" aria-label={T("Top 10")} viewBox={crown ? "0 -20 64 92" : "0 0 64 72"}>
    {crown && <><path d="M17 4 13-12l11 8 8-12 8 12 11-8-4 16z" fill="#ffc629" stroke="#8a5d00" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M13-12h.010M32-16h.010M51-12h.010" stroke="#c8202a" strokeWidth="4.5" strokeLinecap="round" /></>}
    <path d="M32 2 60 11v22c0 18-12 29-28 36C16 62 4 51 4 33V11z" fill="#e8ac17" stroke="#9a6a00" strokeWidth="1.5" />
    <path d="M32 7.5 55 15v18c0 14.500-9.500 24-23 30.500C18.500 57 9 47.500 9 33V15z" fill="#a3141c" stroke="#ffe39a" strokeWidth="1.2" />
    <path d="M32 12c6 8 12 14.500 12 21.500a12 12 0 0 1-24 0C20 26.500 26 20 32 12z" fill="#fff" />
    <path d="M22.500 34h5l2.500-5 4 10 2.800-5h4.700" fill="none" stroke="#c8202a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M1 48h9v12l-9 1 4-6.500zM63 48h-9v12l9 1-4-6.500z" fill="#8a0f16" />
    <rect x="7" y="46" width="50" height="14" rx="2.500" fill="#d3222a" stroke="#ffe39a" strokeWidth="1.200" />
    <text x="32" y="56.500" textAnchor="middle" fontFamily="Arial, sans-serif" fontSize="10.500" fontWeight="bold" fill="#fff" direction="ltr">TOP 10</text>
  </svg>;
}
