"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { sb, shrink, uploadError } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// Cash or bank transfer, straight between buyer and seller. The app never holds money.
export default function Payment({ thread }: { thread: string }) {
  const T = useT();
  const [p, setP] = useState<any>();
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => sb.rpc("pay_info", { t: thread }).then(r => setP(r.data)), [thread]);
  useEffect(() => { load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, [load]);
  // A private link to the slip, valid for one hour.
  useEffect(() => { setUrl(""); if (p?.slip) sb.storage.from("slips").createSignedUrl(p.slip, 3600).then(r => setUrl(r.data?.signedUrl || "")); }, [p?.slip]);
  if (!p) return null;
  const choose = async (method: string, file: string | null = null) => {
    const { error } = await sb.rpc("set_payment", { t: thread, method, file });
    setMsg(error ? error.message : ""); load();
  };
  async function sendSlip(f?: File) {
    if (!f) return;
    setBusy(true); setMsg("");
    try {
      const path = `${thread}/${crypto.randomUUID()}.jpg`;
      const { error } = await sb.storage.from("slips").upload(path, await shrink(f));
      if (error) throw uploadError(error);
      await choose("transfer", path);
    } catch (e: any) { setMsg(e.message); }
    setBusy(false);
  }
  const accounts: any[] = p.accounts || [];
  const copy = (number: string) => navigator.clipboard.writeText(number).then(() => setMsg("Account number copied"), () => {});
  const open = !p.seller && !p.paid && p.request === "accepted";
  return <div className="box pay">
    <b>{T("Payment")}: MVR {p.amount}</b>
    {p.paid && <p className="paid">✓ {T("Payment received")}</p>}
    {open && <div className="acts">
      <button className={p.method === "cash" ? "" : "second"} onClick={() => choose("cash")}>{T("Cash on pickup")}</button>
      <button className={p.method === "transfer" ? "" : "second"} onClick={() => choose("transfer", p.slip)}>{T("Bank transfer")}</button>
    </div>}
    {!p.paid && p.method === "cash" && <p>{T(p.seller ? "The buyer will pay cash on pickup." : "Pay the seller when you collect the item.")}</p>}
    {open && p.method === "transfer" && (accounts.length ? <>
      {accounts.map(x => <div className="account" key={x.bank + x.number}><small>{x.bank} · <bdi>{x.holder}</bdi></small><strong dir="ltr">{x.number}</strong>
        <button className="second" onClick={() => copy(x.number)}>{T("Copy account number")}</button></div>)}
      <label className="upload">{T(busy ? "Uploading…" : p.slip ? "Change slip" : "Upload transfer slip")}
        <input type="file" accept="image/*" disabled={busy} onChange={e => sendSlip(e.target.files?.[0])} /></label>
    </> : <p>{T("The seller has not added a bank account. Ask in the chat, or pay cash.")}</p>)}
    {url && <a href={url} target="_blank" rel="noreferrer"><img className="slip" src={url} alt={T("Transfer slip")} /></a>}
    {p.seller && !p.paid && p.slip && <p className="notice">{T("Check your bank app before handing over. A slip can be faked.")}</p>}
    {p.seller && !p.paid && !accounts.length && <p><Link href="/profile">{T("Add your bank account in Profile")}</Link></p>}
    {p.seller && !p.paid && p.request === "accepted" && <button onClick={async () => {
      if (!confirm(T("Has the money reached you?"))) return;
      const { error } = await sb.rpc("payment_received", { t: thread }); setMsg(error ? error.message : ""); load(); }}>{T("Payment received")}</button>}
    {msg && <p>{T(msg)}</p>}
  </div>;
}
