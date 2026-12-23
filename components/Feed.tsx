"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb, label } from "@/lib/sb";
import { useT, LangButton } from "@/lib/i18n";
import Island from "@/components/Island";
import Thumb from "@/components/Thumb";
import Mascot from "@/components/Mascot";

export default function Feed({ only }: { only?: string }) {
  const T = useT();
  const [tab, setTab] = useState(only || "all");
  const [items, setItems] = useState<any[] | null>(null);
  const [err, setErr] = useState("");
  const [island, setIsland] = useState("");
  const [hi, setHi] = useState("Good evening!");
  useEffect(() => { const h = new Date().getHours(); setHi(h < 12 ? "Good morning!" : h < 17 ? "Good afternoon!" : "Good evening!");
    try { if (!only && !localStorage.getItem("seen") && !localStorage.getItem("lang")) location.replace("/welcome"); } catch {} }, [only]);
  useEffect(() => { try { setIsland(localStorage.getItem("island") || ""); } catch {} }, []);
  const pick = (v: string) => { setIsland(v); try { localStorage.setItem("island", v); } catch {} };
  useEffect(() => {
    setItems(null);
    let q = sb.from("feed").select();
    if (tab !== "all") q = q.eq("type", tab);
    if (island) q = q.eq("island", island);
    q.order("created_at", { ascending: false }).limit(60)
      .then(({ data, error }) => { setItems(data || []); setErr(error?.message || ""); });
  }, [tab, island]);
  return <>
    <div className="head"><img src="/logo.png" alt="ބަދަހި" /><div><b>{T(only ? "Requests" : "Badhahi")}</b></div><LangButton /></div>
    {!only && <div className="hello"><div><b>{T(hi)}</b><small>{T("Let’s help each other today")}</small></div><Mascot /></div>}
    {!only && <div className="tabs">{["all","give","sell","ask","swap"].map(t =>
      <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{T(t === "all" ? "All" : t)}</button>)}</div>}
    <Island all value={island} onChange={pick} />
    {err && <p>Could not load listings: {err}</p>}
    {!items ? <p>{T("Loading…")}</p> : !items.length && !err && <p>{T("Nothing here yet. Tap + to post the first one.")}</p>}
    <div className="feed">{items?.map(i => <Link href={`/listing/${i.id}`} key={i.id} className={`card ${i.status}`}>
      <div className="info">
        <span className={`badge ${i.type}`}>{T({ give: "Share for free", sell: "sell", ask: "ask", swap: "swap" }[i.type as "give"])}</span>
        <b>{i.title}</b>
        {i.type === "sell" && <strong>MVR {i.price}</strong>}
        {i.type === "swap" && <small>{T("Wants")}: {i.wants}</small>}
        <small><bdi>{i.anonymous ? T("Anonymous neighbor") : i.owner_name}</bdi> · <bdi>{T(i.island)}</bdi></small>
        <span className="status">{T(label(i.type, i.status))}</span>
      </div>
      {i.photos[0] ? <img className="thumb" src={i.photos[0]} alt="" /> : <Thumb category={i.category} />}
    </Link>)}</div>
  </>;
}
