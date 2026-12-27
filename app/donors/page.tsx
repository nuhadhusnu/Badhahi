"use client";
import Bar from "@/components/Bar";
import Island from "@/components/Island";
import DonorBadge from "@/components/DonorBadge";
import Notify from "@/components/Notify";
import { useT } from "@/lib/i18n";
import { useIslandName, useIslands } from "@/lib/islands";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { sb, me, BLOOD } from "@/lib/sb";

export default function Donors() {
  const T = useT(), isle = useIslandName(), islands = useIslands();
  const [uid, setUid] = useState<string | null>();
  const [mine, setMine] = useState<any>(null);
  const [list, setList] = useState<any[]>([]);
  const [board, setBoard] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [island, setIsland] = useState("");
  const [picked, setPicked] = useState("");
  const [tab, setTab] = useState<"donors" | "points">("donors");
  const [type, setType] = useState("");
  const [editing, setEditing] = useState(false);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const load = useCallback(async (id: string) => {
    const [d, l, b, c] = await Promise.all([
      sb.from("donors").select().eq("user_id", id).maybeSingle(),
      sb.from("donor_list").select().order("name").limit(1000),
      sb.from("donor_board").select().order("place").limit(20),
      sb.from("donations").select().eq("user_id", id).order("donated_on", { ascending: false }).limit(5)]);
    setMine(d.data); setList(l.data || []); setBoard(b.data || []); setClaims(c.data || []);
    if (d.data?.island) setIsland(d.data.island);
  }, []);
  useEffect(() => { try { setPicked(localStorage.getItem("island") || ""); } catch {}
    me().then(async id => { setUid(id || null); if (!id) return;
      const p = (await sb.from("profiles").select("name,island").eq("id", id).maybeSingle()).data;
      setName(p?.name || ""); setIsland(x => x || p?.island || "");
      load(id); }); }, [load]);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    if (!island) return setErr("Choose an island.");
    const f = new FormData(e.currentTarget), v = (k: string) => String(f.get(k) || "");
    const { error } = await sb.rpc("save_donor", { d_name: v("name"), d_phone: v("phone"), d_island: island, d_blood: v("blood"), d_last: v("last") || null, friend: v("friend") });
    if (error) return setErr(/donors_phone|phone_check/.test(error.message) ? "Check the phone number." : error.message);
    setEditing(false); load(uid!);
  }
  async function donated(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    const { error } = await sb.rpc("log_donation", { d: new FormData(e.currentTarget).get("on") });
    if (error) return setErr(error.message);
    load(uid!);
  }
  async function recommend() {
    const text = `${T("Join the Badhahi blood donor list. Enter my number as your recommender:")} ${mine.phone}\n${location.origin}/donors`;
    if (navigator.share) return navigator.share({ text }).catch(() => {});
    await navigator.clipboard.writeText(text); setNote("Copied. Send it to your friend.");
  }

  const near = (n: any) => picked.startsWith("atoll:") ? islands.some(x => x.name === n.island && x.atoll === picked.slice(6)) : !!picked && n.island === picked;
  const shown = list.filter(d => !type || d.blood === type).sort((a, b) => +near(b) - +near(a));
  const points = board.find(b => b.mine)?.points || 0;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Indian/Maldives" });

  if (uid === null) return <div className="bloodred"><Bar title="Blood donors" /><p>{T("Sign in to see and join the donor list.")}</p><Link className="cta" href="/login">{T("Sign in")}</Link></div>;
  if (!uid) return <Bar title="Blood donors" />;
  return <div className="bloodred"><Bar title="Blood donors" />
    {mine && !editing ? <div className="box">
      <b><bdi dir="ltr">{mine.blood}</bdi> · <bdi>{mine.name}</bdi></b>
      <div><DonorBadge big shield={!!list.find(d => d.mine)?.shield} crown={!!list.find(d => d.mine)?.crown} /></div>
      <small>{T("My points this year")}: <bdi>{points}</bdi></small>
      <small>{T("Last donated")}: <bdi dir="ltr">{mine.last_donated || "—"}</bdi></small>
      {claims[0]?.status === "pending" ? <span className="status">{T("Donation waiting for confirmation")}</span> :
        <form className="donated" onSubmit={donated}><label className="field"><span>{T("I donated on")}</span><input type="date" name="on" max={today} defaultValue={today} required /></label><button>{T("Add donation (+10)")}</button></form>}
      <button type="button" className="second" onClick={recommend}>{T("Recommend a friend (+5)")}</button>
      {note && <small>{T(note)}</small>}
      <div className="twobtns"><button type="button" className="second" onClick={() => setEditing(true)}>{T("Edit")}</button>
        <button type="button" className="second" onClick={async () => { if (confirm(T("Remove yourself from the donor list?"))) { await sb.from("donors").delete().eq("user_id", uid); setMine(null); load(uid); } }}>{T("Remove me")}</button></div>
      <p>{T(err)}</p>
      <Notify />
    </div> : <form className="box" onSubmit={save} key={mine ? "edit" : name}>
      <b>{T(mine ? "My donor details" : "Become a donor (+5 points)")}</b>
      <input dir="auto" name="name" minLength={2} maxLength={60} required defaultValue={mine?.name || name} placeholder={T("Name")} />
      <input name="phone" type="tel" dir="ltr" maxLength={20} required defaultValue={mine?.phone || ""} placeholder={T("Phone number")} />
      <div className="field"><span>{T("Island")}</span><Island value={island} onChange={setIsland} /></div>
      <label className="field"><span>{T("Blood type")}</span><select name="blood" required defaultValue={mine?.blood || ""}><option value="" disabled>{T("Choose")}</option>{BLOOD.map(b => <option key={b}>{b}</option>)}</select></label>
      <label className="field"><span>{T("Last donated (if ever)")}</span><input type="date" name="last" max={today} defaultValue={mine?.last_donated || ""} /></label>
      {!mine && <input name="friend" type="tel" dir="ltr" maxLength={20} placeholder={T("Recommender's phone (optional)")} />}
      {!mine && <label className="check"><input type="checkbox" required />{T("I agree that signed-in people can see my name, phone, island, blood type and last donation date.")}</label>}
      <button>{T(mine ? "Save" : "Register")}</button>
      {mine && <button type="button" className="second" onClick={() => setEditing(false)}>{T("Cancel")}</button>}
      <p>{T(err)}</p>
    </form>}

    <div className="tabs">
      <button type="button" aria-pressed={tab === "donors"} onClick={() => setTab("donors")}>{T("Donors")}</button>
      <button type="button" aria-pressed={tab === "points"} onClick={() => setTab("points")}>{T("Top points")}</button></div>
    {tab === "donors" ? <>
      <select aria-label={T("Blood type")} value={type} onChange={e => setType(e.target.value)}><option value="">{T("All blood types")}</option>{BLOOD.map(b => <option key={b}>{b}</option>)}</select>
      {!shown.length && <p>{T("No donors yet.")}</p>}
      {shown.map(d => <div className="box donor" key={d.phone}>
        <span className="bloodtype" dir="ltr">{d.blood}</span>
        <div><b><bdi>{d.name}</bdi></b><DonorBadge shield={d.shield} crown={d.crown} /><small><bdi>{isle(d.island)}</bdi>{d.last_donated && <> · {T("Last donated")} <bdi dir="ltr">{d.last_donated}</bdi></>}</small></div>
        <a className="call" href={`tel:${d.phone}`} aria-label={`${T("Call")} ${d.name}`}>📞</a>
      </div>)}
    </> : <>
      <p>{T("The most points in a year wins a gift.")}</p>
      {!board.length && <p>{T("No points yet.")}</p>}
      {board.map((b, i) => <div className="box donor" key={i}>
        <span className="bloodtype">{i + 1}</span>
        <div><b><bdi>{b.name}</bdi></b><DonorBadge shield={b.shield} crown={b.crown} /><small><bdi>{isle(b.island)}</bdi></small></div>
        <strong>{b.points}</strong>
      </div>)}
    </>}
  </div>;
}
