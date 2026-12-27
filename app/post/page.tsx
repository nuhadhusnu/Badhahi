"use client";
import Share from "@/components/Share";
import Alt from "@/components/Alt";
import Mascot from "@/components/Mascot";
import Bar from "@/components/Bar";
import Island from "@/components/Island";
import BankAccount from "@/components/BankAccount";
import { useT } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { sb, me, upload, CATS, HOME_CATS } from "@/lib/sb";
export default function Post() {
  const T = useT();
  const [type, setType] = useState("");
  const [anon, setAnon] = useState(false);
  const [mode, setMode] = useState("Drop-off point");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [id, setId] = useState("");
  const [island, setIsland] = useState("");
  const [store, setStore] = useState("");
  const [maker, setMaker] = useState(false);
  const [home, setHome] = useState(false);
  const [preorder, setPreorder] = useState(false);
  const [inStore, setInStore] = useState(true);
  const [approved, setApproved] = useState(true);
  // Which kinds of account are saved: false for personal, true for the store.
  const [accounts, setAccounts] = useState<boolean[]>();
  const loadAccounts = () => sb.from("pay_accounts").select("store").then(r => setAccounts((r.data || []).map(a => a.store)));
  // Starts on the poster's own island; they can pick another for this post.
  useEffect(() => { me().then(async uid => { if (!uid) return;
    loadAccounts();
    const mine = (await sb.from("profiles").select("island").eq("id", uid).maybeSingle()).data?.island;
    if (mine) setIsland(v => v || mine);
    const s = (await sb.from("stores").select("name").eq("owner_id", uid).eq("status", "approved").maybeSingle()).data;
    if (s) setStore(s.name);
    const h = (await sb.from("homemade_sellers").select("status").eq("user_id", uid).maybeSingle()).data?.status === "approved";
    setMaker(h);
    const q = new URLSearchParams(location.search).get("type");
    if (q === "sell") setType("sell");
    if (q === "homemade" && h) { setType("sell"); setHome(true); } }); }, []);
  const choose = (t: string) => { setHome(t === "homemade"); setType(t === "homemade" ? "sell" : t); };
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    const f = new FormData(e.currentTarget);
    if (!island) return setErr("Choose an island.");
    const files = (f.getAll("photos") as File[]).filter(x => x.size);
    if (files.length > 4) return setErr("Choose up to 4 photos.");
    if (type !== "ask" && !files.length) return setErr("Add at least one photo.");
    const extra = (f.getAll("drop") as File[]).filter(x => x.size);
    if (files.length + extra.length > 4) return setErr("Choose up to 4 photos.");
    files.push(...extra);
    if (type === "give" && anon) f.set("handover", mode === "Drop-off point" ? mode : `${mode} | ${f.get("t1")} – ${f.get("t2")}`);
    ["photos", "drop", "t1", "t2", "preorder"].forEach(k => f.delete(k)); setBusy(true);
    try {
      const row = Object.fromEntries([...f].filter(([, v]) => v !== ""));
      const { data, error } = await sb.from("listings").insert({ ...row, island, type, in_store: type === "sell" && !!store && inStore, ...(home && { homemade: true, preorder }), anonymous: (type === "give" || type === "ask") && anon, photos: await Promise.all(files.map(upload)) }).select("id,approved").single();
      if (error) throw error;
      setApproved(data.approved); setId(data.id);
    } catch (x: any) { setErr(x.message); }
    setBusy(false);
  }
  if (id) return <><h1>{T(approved ? "Posted" : "Sent for approval")}</h1>
    {approved ? <Share id={id} /> : <p className="notice">{T("An admin will check your post before others can see it.")}</p>}
    <a href={`/listing/${id}`}>{T("View your post")}</a></>;
  if (!type) return <div className="sheet"><div className="hello"><h1>{T("What would you like to do?")}</h1><Mascot /></div>
    {[["give","Share for free","🎁"],["sell","Sell/Buy used items","🛍️"],["ask","Looking for something?","❓"],["swap","Exchange items","🔁"], ...(maker ? [["homemade","Food, art and crafts you make","🧺"]] : [])].map(([t, d, e]) =>
      <button key={t} onClick={() => choose(t)}><i aria-hidden>{e}</i><span><b>{T(t === "homemade" ? "Homemade" : t)}</b><small>{T(t === "sell" && store ? "Sell new and used items" : d)}</small></span></button>)}
    <button className="quiet" onClick={() => history.back()}>{T("Cancel")}</button></div>;
  const needAccount = type === "sell" && !!accounts && !accounts.some(forStore => !forStore || (!!store && inStore));
  return <form className={anon && (type === "give" || type === "ask") ? "night" : ""} onSubmit={submit}>
    <Bar title="New post" />
    <div className="tabs">{["give","swap","sell",...(maker ? ["homemade"] : []),"ask"].map(t => <button type="button" key={t} aria-pressed={t === (home ? "homemade" : type)} onClick={() => choose(t)}>{T(t === "homemade" ? "Homemade" : t)}</button>)}</div>
    {needAccount && <><p className="notice">{T("Add a bank account before you sell.")}</p><BankAccount onSaved={loadAccounts} /></>}
    {type === "sell" && store && <label><input type="checkbox" checked={inStore} onChange={e => setInStore(e.target.checked)} />{T("Post in my store")}: <bdi>{store}</bdi></label>}
    <input name="photos" type="file" accept="image/*" multiple />
    <input dir="auto" name="title" maxLength={100} placeholder={T("Title")} required />
    <Alt type={type} />
    <select name="category" key={home ? "home" : "all"}>{(home ? HOME_CATS : CATS).map(c => <option key={c} value={c}>{T(c)}</option>)}</select>
    <div className="field"><span>{T("Island")}</span><Island value={island} onChange={setIsland} /></div>
    {type !== "ask" && !home && <select name="condition" key={type === "sell" && store && inStore ? "store" : "own"}>{type === "sell" && store && inStore && <option value="Brand new">{T("Brand new")}</option>}<option value="Like new">{T("Like new")}</option><option value="Good">{T("Good")}</option><option value="Needs minor fix">{T("Needs minor fix")}</option></select>}
    {type === "ask" && <><div className="chips">{["Gift Needed","Borrow","Swap Offer"].map((v, n) => <label key={v}><input type="radio" name="ask_tag" value={v} defaultChecked={!n} />{T(v)}</label>)}</div>
      <textarea dir="auto" name="note" maxLength={1000} placeholder={T("How urgent, and for how long?")} />
      <label>{T("Return by (if borrowing)")}<input type="date" name="return_by" /></label></>}
    {type === "swap" && <input dir="auto" name="wants" maxLength={200} placeholder={T("Looking for")} required />}
    {type === "sell" && <><input name="price" type="number" min="0" step="0.01" placeholder={T("Price each (MVR)")} required />
      {home && <><textarea dir="auto" name="note" maxLength={1000} placeholder={T("Details, e.g. ingredients, size or colour")} />
        <div><label><input type="checkbox" name="preorder" checked={preorder} onChange={e => setPreorder(e.target.checked)} />{T("Take pre-orders")}</label></div>
        {preorder && <label>{T("Days needed to make it (optional)")}<input name="prep_days" type="number" min="1" max="60" step="1" /></label>}</>}
      <label>{T(home && preorder ? "How many orders can you take?" : "How many do you have?")}<input name="qty" type="number" min="1" max="999" step="1" defaultValue="1" required /></label></>}
    {!(type === "give" && anon) && <input dir="auto" name="landmark" maxLength={120} placeholder={T("Pickup landmark, e.g. near the school")} />}
    {(type === "give" || type === "ask") && <label><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />{T("Incognito (Heyo Hithun): hide my name")}</label>}
    {type === "give" && anon && <div className="reveal">
      <div className="chips">{["Drop-off point","Time-window pickup"].map(v => <label key={v}><input type="radio" checked={mode === v} onChange={() => setMode(v)} />{T(v)}</label>)}</div>
      {mode === "Drop-off point" ? <>
        <input dir="auto" name="landmark" maxLength={120} required placeholder={T("Neutral drop-off spot, e.g. café box")} />
        <label>{T("Drop-off photo (optional)")}<input name="drop" type="file" accept="image/*" /></label></>
      : <><div className="times"><label>{T("Start")}<input name="t1" type="time" defaultValue="16:00" required /></label><label>{T("End")}<input name="t2" type="time" defaultValue="17:00" required /></label></div>
        <input dir="auto" name="landmark" maxLength={120} required placeholder={T("Landmark")} /></>}
    </div>}
    <button disabled={busy || needAccount}>{T(busy ? "Posting…" : "Post")}</button>
    <p>{T(err)}</p>
  </form>;
}
