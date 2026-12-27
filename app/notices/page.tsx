"use client";
import Bar from "@/components/Bar";
import Island from "@/components/Island";
import { useT } from "@/lib/i18n";
import { useIslandName, useIslands } from "@/lib/islands";
import { useCallback, useEffect, useState } from "react";
import { sb, me, BLOOD } from "@/lib/sb";
import Link from "next/link";
const KINDS = { blood: "Blood needed", lost: "Lost", found: "Found", event: "Event" } as const;
const LASTS = [[6, "6 hours"], [24, "24 hours"], [72, "3 days"], [168, "7 days"], [720, "30 days"]] as const;
export default function Notices() {
  const T = useT(), isle = useIslandName(), islands = useIslands();
  const [picked, setPicked] = useState("");   // the island or atoll chosen on Home
  const [list, setList] = useState<any[]>();
  const [tab, setTab] = useState("all");
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState("lost");
  const [island, setIsland] = useState("");
  const [admin, setAdmin] = useState(false);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await sb.from("notice_feed").select().order("created_at", { ascending: false }).limit(100);
    setList(r.data || []);
  }, []);
  useEffect(() => { try { setPicked(localStorage.getItem("island") || ""); } catch {}
    if (new URLSearchParams(location.search).get("kind") === "blood") setTab("blood"); }, []);
  useEffect(() => { me().then(async id => { if (!id) return;
    sb.rpc("is_admin").then(r => setAdmin(!!r.data));
    setIsland((await sb.from("profiles").select("island").eq("id", id).maybeSingle()).data?.island || "");
    load(); }); }, [load]);
  // The island chosen on Home comes on top, then blood requests, then the newest.
  const near = (n: any) => picked.startsWith("atoll:") ? islands.some(x => x.name === n.island && x.atoll === picked.slice(6)) : !!picked && n.island === picked;
  const shown = list?.filter(n => tab === "all" || n.kind === tab).sort((a, b) => +near(b) - +near(a) || +(b.kind === "blood") - +(a.kind === "blood"));
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    if (!island) return setErr("Choose an island.");
    const row = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== ""));
    const { error } = await sb.from("notices").insert({ ...row, kind, island });
    if (error) return setErr(/phone/.test(error.message) ? "Check the phone number." : error.message);
    setAdding(false); load();
  }
  return <div className={tab === "blood" ? "bloodred" : "plain"}><Bar title="Community notices" />
    {!adding ? <button type="button" onClick={() => setAdding(true)}>+ {T("Add a notice")}</button> : <form className={kind === "blood" ? "box bloodform" : "box"} onSubmit={add}>
      <div className="chips">{Object.entries(KINDS).map(([k, v]) => <label key={k}><input type="radio" checked={kind === k} onChange={() => setKind(k)} />{T(v)}</label>)}</div>
      {kind === "blood" && <label className="field"><span>{T("Blood type needed")}</span><select name="blood_type" required defaultValue=""><option value="" disabled>{T("Choose")}</option>{BLOOD.map(b => <option key={b}>{b}</option>)}</select></label>}
      <input dir="auto" name="title" maxLength={100} required placeholder={T(kind === "blood" ? "e.g. O+ blood needed at the health centre" : "Title")} />
      <textarea dir="auto" name="body" maxLength={1000} placeholder={T("Details")} />
      <div className="field"><span>{T("Island")}</span><Island value={island} onChange={setIsland} /></div>
      {kind === "event" && <label>{T("Event date")}<input type="date" name="event_date" required /></label>}
      <label className="field"><span>{T("How long should it stay?")}</span><select name="hours" key={kind} defaultValue={kind === "event" ? "" : "24"}>
        {kind === "event" && <option value="">{T("Until the event day ends")}</option>}
        {LASTS.map(([h, v]) => <option key={h} value={h}>{T(v)}</option>)}</select></label>
      <input name="phone" type="tel" dir="ltr" maxLength={20} required={kind === "blood"} placeholder={T(kind === "blood" ? "Phone number" : "Phone number (optional)")} />
      <small>{T("Signed-in people can see this phone number.")}</small>
      <small>{T(kind === "blood" ? "It goes live at once and everyone is notified." : "It goes live at once.")}</small>
      <button>{T("Post notice")}</button>
      <button type="button" className="second" onClick={() => setAdding(false)}>{T("Cancel")}</button>
      <p>{T(err)}</p>
    </form>}
    <Link className="cta second bloodbtn" href="/donors">🩸 {T("Blood donors")}</Link>
    <div className="tabs kinds">{["all", ...Object.keys(KINDS)].map(k => <button type="button" key={k} aria-pressed={k === tab} onClick={() => setTab(k)}>{T(k === "all" ? "All" : KINDS[k as "lost"])}</button>)}</div>
    {shown && !shown.length && <p>{T("No notices yet.")}</p>}
    {shown?.map(n => <div className="box notice-card" key={n.id}>
      <span className={`kind ${n.kind}`}>{T(KINDS[n.kind as "lost"])}{n.blood_type && <> · <bdi dir="ltr">{n.blood_type}</bdi></>}</span>
      <b dir="auto">{n.title}</b>
      {n.body && <p dir="auto">{n.body}</p>}
      <small><bdi>{isle(n.island)}</bdi> · <bdi>{n.owner_name}</bdi>{n.event_date && <> · <bdi dir="ltr">{n.event_date}</bdi></>}</small>
      {!n.approved && <span className="status">{T("Waiting for approval")}</span>}
      {n.phone && <a className="banner-cta" dir="ltr" href={`tel:${n.phone.replace(/ /g, "")}`}>📞 {n.phone}</a>}
      {(n.mine || admin) && <button type="button" className="second" onClick={async () => { if (confirm(T("Delete this notice?"))) { await sb.from("notices").delete().eq("id", n.id); load(); } }}>{T("Delete")}</button>}
    </div>)}
  </div>;}
