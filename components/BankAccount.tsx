"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
const blank = { id: "", bank: "BML", holder: "", number: "" };
// Saved accounts stay folded to one line; the pencil opens one for changes.
// `store` shows the store's own accounts instead of the personal ones.
export default function BankAccount({ store = false, onSaved }: { store?: boolean; onSaved?: () => void }) {
  const T = useT();
  const [list, setList] = useState<any[] | null>(null);
  const [a, setA] = useState<typeof blank | null>(null);
  const [msg, setMsg] = useState("");
  const load = () => sb.from("pay_accounts").select("id, bank, holder, number").eq("store", store).order("created_at").then(r => setList(r.data || []));
  useEffect(() => { load(); }, []);
  if (!list) return null;
  const close = () => { setA(null); setMsg(""); load(); };
  async function save() {
    if (!a) return;
    const row = { bank: a.bank, holder: a.holder.trim(), number: a.number.replace(/[\s-]/g, "") };
    if (!row.holder || !/^[0-9]{6,20}$/.test(row.number)) return setMsg("Enter the account name and number.");
    const { error } = a.id ? await sb.from("pay_accounts").update(row).eq("id", a.id) : await sb.from("pay_accounts").insert({ ...row, store });
    if (error) return setMsg(error.message);
    close(); onSaved?.();
  }
  async function remove() {
    if (!a || !confirm(T("Remove this account?"))) return;
    const { error } = await sb.from("pay_accounts").delete().eq("id", a.id);
    if (error) return setMsg(error.message);
    close();
  }
  return <div className="box banks">
    <b>{T(store ? "Store bank accounts" : "Bank accounts for selling")}</b>
    <small>{T(store ? "Optional. Without one, your own account is used for store orders." : "Shown only to a buyer whose request you accept.")}</small>
    {list.filter(x => x.id !== a?.id).map(x => <div className="bankrow" key={x.id}>
      <span>{x.bank} · <bdi>{x.holder}</bdi> · <bdi dir="ltr">••••{x.number.slice(-4)}</bdi></span>
      <button type="button" className="pencil" aria-label={T("Edit account")} onClick={() => { setA(x); setMsg(""); }}>
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.500l4 4" /></svg>
      </button></div>)}
    {a ? <div onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); save(); } }}>
      <select value={a.bank} aria-label={T("Bank")} onChange={e => setA({ ...a, bank: e.target.value })}>{["BML","MIB","SBI","BOC","MCB"].map(b => <option key={b}>{b}</option>)}</select>
      <input dir="auto" maxLength={60} value={a.holder} placeholder={T("Account name")} onChange={e => setA({ ...a, holder: e.target.value })} />
      <input dir="ltr" inputMode="numeric" maxLength={30} value={a.number} placeholder={T("Account number")} onChange={e => setA({ ...a, number: e.target.value })} />
      <button type="button" onClick={save}>{T("Save account")}</button>
      {a.id && <button type="button" className="quiet" onClick={remove}>{T("Remove account")}</button>}
      <button type="button" className="quiet" onClick={close}>{T("Cancel")}</button>
    </div> : list.length < 5 && <button type="button" className="second" onClick={() => { setA(blank); setMsg(""); }}>+ {T("Add account")}</button>}
    {msg && <p>{T(msg)}</p>}
  </div>;
}
