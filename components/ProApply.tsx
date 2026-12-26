"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useT } from "@/lib/i18n";
import { sb, me, sendDoc } from "@/lib/sb";
// A normal user asks to become Pro. An admin decides.
export default function ProApply() {
  const T = useT();
  const [r, setR] = useState<any>();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const id = await me(); if (!id) return;
    setR((await sb.from("pro_requests").select().eq("user_id", id).maybeSingle()).data);
  }, []);
  useEffect(() => { load(); }, [load]);
  if (r === undefined) return <p>{T("Loading…")}</p>;
  if (r?.status === "pending") return <p className="notice">{T("Your Pro application is waiting for an admin.")}</p>;
  async function apply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setMsg("");
    const f = new FormData(e.currentTarget);
    const uid = await me(); if (!uid) return;
    setBusy(true);
    try {
      const { error } = await sb.rpc("apply_pro", { why_pro: f.get("note"), id_file: await sendDoc(uid, f.get("id") as File) });
      if (error) throw error;
      await load();
    } catch (x: any) { setMsg(x.message); }
    setBusy(false);
  }
  return <form onSubmit={apply}>
    {r && <p className="notice">{T("Your Pro application was not approved.")} <bdi>{r.reason}</bdi></p>}
    <h2>{T("Upgrade to Pro")}</h2>
    <p>{T("Pro users' posts go live without approval, and they can apply for a store.")}</p>
    <textarea name="note" dir="auto" required minLength={10} maxLength={500} defaultValue={r?.note || ""} placeholder={T("Tell us what you sell or share")} />
    <label className="upload">{T("ID card copy (photo or PDF)")}<input name="id" type="file" accept="image/*,application/pdf" required /></label>
    <label className="agree"><input type="checkbox" required /><span>{T("This ID is mine. Only Badhahi admins can see it.")}</span></label>
    <p className="notice">{T("Pro users have more freedom. If you break the community rules, you will be blocked without any notice.")} <Link href="/rules">{T("Community rules")}</Link></p>
    <label className="agree"><input type="checkbox" required /><span>{T("I understand and agree.")}</span></label>
    <button disabled={busy}>{T(busy ? "Uploading…" : "Apply for Pro")}</button>
    <p>{T(msg)}</p>
  </form>;
}
