"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Bar from "@/components/Bar";
import BankAccount from "@/components/BankAccount";
import Logo from "@/components/Logo";
import ProApply from "@/components/ProApply";
import { useT, usePick } from "@/lib/i18n";
import { sb, me, upload, sendDoc, label } from "@/lib/sb";
// My store: apply, wait for approval, then manage the store apart from the personal profile.
export default function MyStore() {
  const T = useT();
  const pick = usePick();
  const [s, setS] = useState<any>();
  const [pro, setPro] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const load = useCallback(async () => {
    const id = await me(); if (!id) return;
    const [a, b] = await Promise.all([sb.rpc("is_pro"), sb.rpc("is_admin_member")]);
    setPro(!!a.data || !!b.data);
    setS((await sb.from("stores").select().eq("owner_id", id).maybeSingle()).data);
    setItems((await sb.from("listings").select().eq("owner_id", id).eq("in_store", true).order("created_at", { ascending: false })).data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (s === undefined) return <p>{T("Loading…")}</p>;
  async function saveLogo(file?: File) {
    if (!file?.size) return;
    const { error } = await sb.rpc("set_logo", { url: await upload(file) });
    if (error) throw error;
  }
  async function changeLogo(file?: File) {
    setMsg("Uploading…");
    try { await saveLogo(file); await load(); setMsg("Saved"); } catch (x: any) { setMsg(x.message); }
  }
  async function apply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg("");
    const f = new FormData(e.currentTarget);
    const uid = await me(); if (!uid) return;
    setBusy(true);
    try {
      const { error } = await sb.rpc("apply_store", { store_name: f.get("name"), store_about: f.get("about"),
        id_file: await sendDoc(uid, f.get("id") as File), reg_file: await sendDoc(uid, f.get("reg") as File) });
      if (error) throw error;
      const asked = await sb.rpc("store_homemade", { want: f.has("homemade") });
      if (asked.error) throw asked.error;
      // The logo is optional, and can be added later if this fails.
      await saveLogo(f.get("logo") as File).catch(() => {});
      await load();
    } catch (x: any) { setMsg(x.message); }
    setBusy(false);
  }
  // Not Pro yet: that is the first step, before any store.
  if (!pro && s?.status !== "approved") return <><Bar title="Upgrade to Pro" />
    {s?.status === "rejected" && <p className="notice">{T(s.reason || "")}</p>}
    <ProApply /></>;
  return <><Bar title="My store" />
    {(!s || s.status === "rejected") && <form onSubmit={apply}>
      {s?.status === "rejected" && <p className="notice">{T("Your application was not approved.")} {s.reason}</p>}
      <p>{T("Open a Pro store. An admin checks your documents before it goes live.")}</p>
      <input name="name" dir="auto" minLength={2} maxLength={60} required defaultValue={s?.name || ""} placeholder={T("Store name")} />
      <textarea name="about" dir="auto" maxLength={500} defaultValue={s?.about || ""} placeholder={T("What do you sell?")} />
      <label className="upload">{T("Store logo (optional)")}<input name="logo" type="file" accept="image/*" /></label>
      <label className="upload">{T("ID card copy (photo or PDF)")}<input name="id" type="file" accept="image/*,application/pdf" required /></label>
      <label className="upload">{T("Business registration copy (photo or PDF)")}<input name="reg" type="file" accept="image/*,application/pdf" required /></label>
      <label><input type="checkbox" name="homemade" />{T("We also want to sell in the Homemade section")}</label>
      <label><input type="checkbox" required />{T("These documents are mine and valid. Only Badhahi admins can see them.")}</label>
      <button disabled={busy}>{T(busy ? "Uploading…" : "Send application")}</button>
    </form>}
    {s?.status === "pending" && <><div className="shop"><Logo src={s.logo} name={s.name} /><h1><bdi>{s.name}</bdi></h1></div><p className="notice">{T("Your application is waiting for an admin to check it.")}</p></>}
    {s?.status === "approved" && <>
      <div className="shop"><Logo src={s.logo} name={s.name} /><h1><bdi>{s.name}</bdi></h1><span className="verified">✓ {T("Verified store")}</span>
        <label className="changelogo">{T(s.logo ? "Change logo" : "Add logo")}<input type="file" accept="image/*" hidden onChange={e => changeLogo(e.target.files?.[0])} /></label></div>
      <textarea dir="auto" maxLength={500} defaultValue={s.about || ""} placeholder={T("What do you sell?")}
        onBlur={async e => { const { error } = await sb.rpc("update_store", { store_about: e.target.value }); setMsg(error ? error.message : "Saved"); }} />
      <BankAccount store />
      <Link className="cta" href="/post?type=sell">{T("Add item to store")}</Link>
      <Link className="cta second" href={`/store/${s.id}`}>{T("View store page")}</Link>
      {!items.length && <p>{T("No items in your store yet.")}</p>}
      {items.map(m => <Link className={`card ${m.status}`} key={m.id} href={`/listing/${m.id}`}><div><b>{pick(m.title, m.title_alt)}</b><small>MVR {m.price} · {m.qty} {T("pieces left")} · {T(m.approved === false ? "Waiting for approval" : label(m.type, m.status))}</small></div></Link>)}
    </>}
    <p>{T(msg)}</p>
  </>;
}
