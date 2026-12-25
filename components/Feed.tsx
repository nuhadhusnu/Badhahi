"use client";
import StoreLogo from "@/components/Logo";
import Slides from "@/components/Slides";
import { Logo, useSettings, safeLink, lines } from "@/lib/settings";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb, label } from "@/lib/sb";
import { useT, useLang, LangButton } from "@/lib/i18n";
import Island from "@/components/Island";
import { useIslands, useIslandName } from "@/lib/islands";
import Thumb from "@/components/Thumb";
import Mascot from "@/components/Mascot";
import CartLink from "@/components/CartLink";

export default function Feed({ only }: { only?: string }) {
  const T = useT();
  const isle = useIslandName(), islands = useIslands();
  const [tab, setTab] = useState(only || "all");
  const [items, setItems] = useState<any[] | null>(null);
  const s = useSettings();
  const dv = useLang() === "dv";
  // In Dhivehi mode use the Dhivehi field, or the main one only if it is written in Thaana.
  const own = (key: string) => !dv ? s[key] : s[`${key}_dv`] || (/[\u0780-\u07BF]/.test(s[key] || "") ? s[key] : "");
  const link = safeLink(s.home_banner_cta_link);
  const [err, setErr] = useState("");
  const [tries, setTries] = useState(0);
  const [search, setSearch] = useState("");
  const [island, setIsland] = useState("");
  const [hi, setHi] = useState("Good evening!");
  useEffect(() => { const h = new Date().getHours(); setHi(h < 12 ? "Good morning!" : h < 17 ? "Good afternoon!" : "Good evening!");
    try { if (!only && !localStorage.getItem("seen") && !localStorage.getItem("lang")) location.replace("/welcome"); } catch {} }, [only]);
  useEffect(() => { try { setIsland(localStorage.getItem("island") || ""); } catch {} }, []);
  useEffect(() => { if (island && islands.length && !islands.some(x => x.name === island || `atoll:${x.atoll}` === island)) setIsland(""); }, [island, islands]);
  const pick = (v: string) => { setIsland(v); try { localStorage.setItem("island", v); } catch {} };
  useEffect(() => {
    setItems(null); setErr("");
    const atoll = island.startsWith("atoll:") ? island.slice(6) : "";
    if (atoll && !islands.length) return; // wait for the island list
    let stale = false;
    let q = sb.from("feed").select();
    if (tab !== "all") q = q.eq("type", tab);
    if (atoll) q = q.in("island", islands.filter(x => x.atoll === atoll).map(x => x.name));
    else if (island) q = q.eq("island", island);
    // Drop characters that have a meaning in the filter syntax.
    const term = search.replace(/[,()"\\%*_]/g, " ").trim();
    if (term) q = q.or(["title", "note", "category", "wants", "landmark"].map(c => `${c}.ilike.%${term}%`).join(","));
    const timer = setTimeout(() => q.order("created_at", { ascending: false }).limit(60).abortSignal(AbortSignal.timeout(15000))
      .then(({ data, error }) => { if (stale) return; setItems(data || []); setErr(error?.message || ""); }), term ? 300 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [tab, island, search, islands, tries]);
  return <>
    {/* The header stays put; the filters dock under it once the banners have scrolled away. */}
    <div className="topbar">
    <div className="head"><Logo /><div><b>{T(only ? "Requests" : "Badhahi")}</b></div><CartLink /><LangButton /></div>
    </div>
    {!only && (own("announcement_bar") || s.announcement_bar) && <p className="notice" dir="auto">{own("announcement_bar") || s.announcement_bar}</p>}
    {!only && (s.home_banner_show ?? true) && <>
      <Slides images={lines(s.home_banner_image_url)} />
      <div className="hello"><div><b dir="auto">{own("home_banner_title") || T(hi)}</b><small dir="auto">{own("home_banner_subtitle") || T("Let’s help each other today")}</small>
        {s.home_banner_cta_text && link && <a className="banner-cta" href={link}>{own("home_banner_cta_text") || s.home_banner_cta_text}</a>}</div><Mascot /></div></>}
    <div className="filters">
    {!only && <div className="tabs">{["all","give","sell","ask","swap"].map(t =>
      <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{T(t === "all" ? "All" : t === "sell" ? "Sell/Buy" : t)}</button>)}</div>}
    <div className="findbar">
      <input type="search" dir="auto" value={search} onChange={e => setSearch(e.target.value)} placeholder={T("Search items...")} aria-label={T("Search items...")} />
      <div className={island ? "pin chosen" : "pin"}>
        <Island all value={island} onChange={pick} icon={<svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" /></svg>} />
      </div>
    </div>
    </div>
    {err && <div className="notice" role="alert"><p>{T("Could not load posts. Check your internet and try again.")}</p><button type="button" onClick={() => setTries(n => n + 1)}>{T("Try again")}</button></div>}
    {!items ? <p>{T("Loading…")}</p> : !items.length && !err && <p>{T(search ? "No items found" : "Nothing here yet. Tap + to post the first one.")}</p>}
    <div className="feed">{items?.map(i => <Link href={`/listing/${i.id}`} key={i.id} className={`card ${i.status}`}>
      <div className="info">
        <span className={`badge ${i.type}`}>{T({ give: "Share for free", sell: "sell", ask: "ask", swap: "swap" }[i.type as "give"])}</span>
        <b>{i.title}</b>
        {i.type === "sell" && <strong>MVR {i.price}</strong>}
        {i.type === "sell" && i.qty > 1 && <small>{i.qty} {T("pieces left")}</small>}
        {i.type === "swap" && <small>{T("Wants")}: {i.wants}</small>}
        <small>{i.store_id && <StoreLogo src={i.store_logo} name={i.owner_name} size={20} />}<bdi>{i.anonymous ? T("Anonymous neighbor") : i.owner_name}</bdi> · <bdi>{isle(i.island)}</bdi></small>
        <span className="status">{T(label(i.type, i.status))}</span>
      </div>
      {i.photos[0] ? <img className="thumb" src={i.photos[0]} alt="" /> : <Thumb category={i.category} />}
    </Link>)}</div>
  </>;
}
