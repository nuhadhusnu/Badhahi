"use client";
import Slides from "@/components/Slides";
import { Logo, useSettings, safeLink, lines } from "@/lib/settings";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { sb } from "@/lib/sb";
import { useT, useLang, LangButton } from "@/lib/i18n";
import Island from "@/components/Island";
import { useIslands } from "@/lib/islands";
import Mascot from "@/components/Mascot";
import InstallApp from "@/components/InstallApp";
import CartLink from "@/components/CartLink";
import PostCard from "@/components/PostCard";
import Today from "@/components/Today";
import HomeNotices from "@/components/HomeNotices";
import { HeartIcon } from "@/components/Heart";
import { useFavourites } from "@/lib/fav";

const TABS = ["all","give","sell","homemade","ask","swap"];

export default function Feed({ only }: { only?: string }) {
  const T = useT();
  const islands = useIslands();
  const fav = useFavourites();
  const [tab, setTab] = useState(only || "all");
  const [slide, setSlide] = useState("");
  const results = useRef<HTMLDivElement>(null);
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
  // Change section, and if you had scrolled down, start the new list right under the filters.
  const show = (next: string) => {
    if (next === tab) return;
    const list = results.current, bar = list?.previousElementSibling;
    if (list && bar) { const gap = list.getBoundingClientRect().top - bar.getBoundingClientRect().bottom; if (gap < 0) window.scrollBy(0, gap); }
    // The new list comes in from the side you are moving towards; in Dhivehi the order runs right to left.
    setSlide((TABS.indexOf(next) > TABS.indexOf(tab)) !== dv ? "from-right" : "from-left");
    setTab(next);
  };
  // Keep the chosen section visible when the row of sections is wider than the screen.
  useEffect(() => { document.querySelector('.filters .tabs [aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [tab]);
  // Swipe left or right anywhere on Home to move to the neighbouring section.
  useEffect(() => {
    if (only) return;
    let x = 0, y = 0, on = false;
    const start = (e: TouchEvent) => {
      // The photo banner and the island list have their own finger movements.
      on = e.touches.length === 1 && !(e.target as Element).closest?.(".slides, .picker, .filters .tabs, input, nav");
      if (on) { x = e.touches[0].clientX; y = e.touches[0].clientY; }
    };
    const end = (e: TouchEvent) => {
      if (!on || e.touches.length) return;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.7) return;
      const next = TABS[TABS.indexOf(tab) + ((dx < 0) !== dv ? 1 : -1)];
      if (next) show(next);
    };
    const stop = () => { on = false; };
    const more = (e: TouchEvent) => { if (e.touches.length > 1) on = false; };
    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchstart", more, { passive: true });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", stop);
    return () => { document.removeEventListener("touchstart", start); document.removeEventListener("touchstart", more);
      document.removeEventListener("touchend", end); document.removeEventListener("touchcancel", stop); };
  });
  useEffect(() => { const h = new Date(Date.now() + 5 * 36e5).getUTCHours(); setHi(h < 12 ? "Good morning!" : h < 17 ? "Good afternoon!" : "Good evening!");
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
    if (tab === "homemade") q = q.eq("homemade", true);
    else if (tab !== "all") q = q.eq("type", tab);
    if (tab === "sell") q = q.eq("homemade", false);
    if (atoll) q = q.in("island", islands.filter(x => x.atoll === atoll).map(x => x.name));
    else if (island) q = q.eq("island", island);
    // Drop characters that have a meaning in the filter syntax.
    const term = search.replace(/[,()"\\%*_]/g, " ").trim();
    if (term) q = q.or(["title", "note", "category", "wants", "landmark", "title_alt", "note_alt", "wants_alt"].map(c => `${c}.ilike.%${term}%`).join(","));
    const timer = setTimeout(() => q.order("created_at", { ascending: false }).limit(60).abortSignal(AbortSignal.timeout(15000))
      .then(({ data, error }) => { if (stale) return; setItems(data || []); setErr(error?.message || ""); }), term ? 300 : 0);
    return () => { stale = true; clearTimeout(timer); };
  }, [tab, island, search, islands, tries]);
  return <>
    {/* The header stays put; the filters dock under it once the banners have scrolled away. */}
    <div className="topbar">
    <div className="head"><Logo /><div><b>{T(only ? "Requests" : "Badhahi")}</b></div><Link href="/saved" className="cartlink" aria-label={T("Saved")}><HeartIcon /></Link><CartLink /><LangButton /></div>
    </div>
    {!only && <InstallApp banner />}
    {!only && (own("announcement_bar") || s.announcement_bar) && <p className="notice" dir="auto">{own("announcement_bar") || s.announcement_bar}</p>}
    {!only && (s.home_banner_show ?? true) && <>
      <Slides images={lines(s.home_banner_image_url)} />
      <div className="hello today"><div className="greet"><div><b dir="auto">{own("home_banner_title") || T(hi)}</b>{own("home_banner_subtitle") && <small dir="auto">{own("home_banner_subtitle")}</small>}
        {s.home_banner_cta_text && link && <a className="banner-cta" href={link}>{own("home_banner_cta_text") || s.home_banner_cta_text}</a>}</div><Mascot /></div><Today island={island} /></div></>}
    {!only && <HomeNotices island={island} />}
    <div className="filters">
    {!only && <div className="tabs">{TABS.map(t =>
      <button key={t} aria-pressed={t === tab} onClick={() => show(t)}>{T(t === "all" ? "All" : t === "sell" ? "Sell/Buy" : t === "homemade" ? "Homemade" : t)}</button>)}</div>}
    <div className="findbar">
      <input type="search" dir="auto" value={search} onChange={e => setSearch(e.target.value)} placeholder={T("Search items...")} aria-label={T("Search items...")} />
      <div className={island ? "pin chosen" : "pin"}>
        <Island all value={island} onChange={pick} icon={<svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" /></svg>} />
      </div>
    </div>
    </div>
    <div ref={results} key={tab} className={only ? undefined : `results ${slide}`}>
      {err && <div className="notice" role="alert"><p>{T("Could not load posts. Check your internet and try again.")}</p><button type="button" onClick={() => setTries(n => n + 1)}>{T("Try again")}</button></div>}
      {search.trim().length > 1 && <Link className="alertme" href={`/alerts?term=${encodeURIComponent(search.trim())}`}>🔔 {T("Alert me about")} <bdi>“{search.trim()}”</bdi></Link>}
      {!items ? <p>{T("Loading…")}</p> : !items.length && !err && <p>{T(search ? "No items found" : "Nothing here yet. Tap + to post the first one.")}</p>}
      <div className="feed">{items?.map(i => <PostCard key={i.id} i={i} saved={!!fav.ids?.includes(i.id)} toggle={() => fav.toggle(i.id)} />)}</div>
    </div>
  </>;
}
