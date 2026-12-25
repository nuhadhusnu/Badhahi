"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
export default function BankAccount() {
  const T = useT();
  const [a, setA] = useState({ bank: "BML", holder: "", number: "" });
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { sb.from("pay_accounts").select("bank, holder, number").maybeSingle().then(r => { if (r.data) { setA(r.data); setSaved(true); } }); }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const number = a.number.replace(/[\s-]/g, ""), holder = a.holder.trim();
    if (!holder || !/^[0-9]{6,20}$/.test(number)) return setMsg("Enter the account name and number.");
    const { error } = await sb.from("pay_accounts").upsert({ bank: a.bank, holder, number });
    if (error) return setMsg(error.message);
    setA({ bank: a.bank, holder, number }); setSaved(true); setMsg("Saved");
  }
  return <form className="box" onSubmit={save}>
    <b>{T("Bank account for selling")}</b>
    <small>{T("Shown only to a buyer whose request you accept.")}</small>
    <select value={a.bank} aria-label={T("Bank")} onChange={e => setA({ ...a, bank: e.target.value })}>{["BML","MIB","SBI","BOC","MCB"].map(b => <option key={b}>{b}</option>)}</select>
    <input dir="auto" maxLength={60} value={a.holder} placeholder={T("Account name")} onChange={e => setA({ ...a, holder: e.target.value })} />
    <input dir="ltr" inputMode="numeric" maxLength={30} value={a.number} placeholder={T("Account number")} onChange={e => setA({ ...a, number: e.target.value })} />
    <button>{T("Save account")}</button>
    {saved && <button type="button" className="quiet" onClick={async () => {
      const { error } = await sb.from("pay_accounts").delete().neq("number", "");
      if (error) return setMsg(error.message);
      setA({ bank: "BML", holder: "", number: "" }); setSaved(false); setMsg(""); }}>{T("Remove account")}</button>}
    {msg && <p>{T(msg)}</p>}
  </form>;
}
