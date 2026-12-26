"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT, useLang } from "@/lib/i18n";
import { useIslandName } from "@/lib/islands";
import { PRAYER, CAPITAL } from "@/lib/prayer-islands";

const NAMES = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
const DAYS = ["Sunday|އާދިއްތަ", "Monday|ހޯމަ", "Tuesday|އަންގާރަ", "Wednesday|ބުދަ", "Thursday|ބުރާސްފަތި", "Friday|ހުކުރު", "Saturday|ހޮނިހިރު"].map(d => d.split("|"));
const MONTHS = ["January|ޖެނުއަރީ", "February|ފެބްރުއަރީ", "March|މާރިޗު", "April|އެޕްރީލް", "May|މެއި", "June|ޖޫން", "July|ޖުލައި", "August|އޮގަސްޓް", "September|ސެޕްޓެމްބަރު", "October|އޮކްޓޯބަރު", "November|ނޮވެމްބަރު", "December|ޑިސެމްބަރު"].map(m => m.split("|"));
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
// The timetable is laid out as a leap year: in other years, skip 29 February.
const row = (d: Date) => {
  const y = d.getUTCFullYear(), n = Math.round((Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(y, 0, 1)) / 864e5);
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 || d.getUTCMonth() < 2 ? n : n + 1;
};

export default function Today({ island }: { island: string }) {
  const T = useT(), dv = useLang() === "dv" ? 1 : 0, show = useIslandName();
  const [now, setNow] = useState<Date | null>(null);
  const [own, setOwn] = useState("");
  const [table, setTable] = useState<{ file: number; rows: number[][] } | null>(null);
  // Maldives time (UTC+5), whatever the phone is set to.
  useEffect(() => {
    const tick = () => setNow(new Date(Date.now() + 5 * 36e5));
    tick();
    const timer = setInterval(tick, 5000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, []);
  // With "All islands" picked, use the island on your profile, or Malé.
  useEffect(() => {
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const p = await sb.from("profiles").select("island").eq("id", data.session.user.id);
      setOwn(p.data?.[0]?.island || "");
    });
  }, []);
  const picked = island.startsWith("atoll:") ? CAPITAL[island.slice(6)] : island;
  const place = PRAYER[picked] ? picked : PRAYER[own] ? own : "Malé";
  const [file, add] = PRAYER[place];
  useEffect(() => {
    let stale = false;
    fetch(`/prayer/${file}.json`).then(r => r.ok ? r.json() : null).then(rows => { if (!stale && rows) setTable({ file, rows }); }).catch(() => {});
    return () => { stale = true; };
  }, [file]);
  const times = now && table?.file === file ? table.rows[row(now)].map(m => m + add) : null;
  const minute = now ? now.getUTCHours() * 60 + now.getUTCMinutes() : 0;
  const next = times ? Math.max(0, times.findIndex(t => t > minute)) : -1;
  return <>
    <div className="when">
    <time className="clock" dir="ltr">{now ? clock(minute) : "--:--"}</time>
    {" "}<span className="date">{now && `${DAYS[now.getUTCDay()][dv]}${dv ? "،" : ","} ${now.getUTCDate()} ${MONTHS[now.getUTCMonth()][dv]} ${now.getUTCFullYear()}`}</span>
    </div>
    <div className="prayers">
      <small>{T("Prayer times")} · {show(place)}</small>
      <ol>{NAMES.map((n, i) => <li key={n} className={i === next ? "next" : undefined} aria-current={i === next || undefined}><span>{T(n)}</span><b dir="ltr">{times ? clock(times[i]) : "--:--"}</b></li>)}</ol>
    </div>
  </>;
}
