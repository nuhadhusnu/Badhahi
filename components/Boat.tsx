"use client";
import { useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
// How an item travels between islands. The giver or seller fills it in; the receiver sees it.
export default function Boat({ t, done }: { t: any; done: () => void }) {
  const T = useT();
  const [edit, setEdit] = useState(false);
  const [err, setErr] = useState("");
  const open = t.type !== "ask" && (t.request === "accepted" || (t.type !== "sell" && t.status === "reserved" && !["pending", "declined", "cancelled"].includes(t.request)));
  const b = t.boat;
  if (!b && !(open && t.i_own)) return null;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const { error } = await sb.rpc("set_boat", { t: t.id, boat_name: f.name, leaves: f.leaves, boat_phone: f.phone, extra: f.note });
    if (error) return setErr(error.message);
    setEdit(false); done();
  }
  if (edit && open) return <form className="box" onSubmit={save}>
    <b>🚤 {T("Boat delivery details")}</b>
    <input dir="auto" name="name" maxLength={60} required defaultValue={b?.name} placeholder={T("Boat name")} />
    <label>{T("Leaves at")}<input type="datetime-local" name="leaves" defaultValue={b?.leaves} /></label>
    <input name="phone" type="tel" dir="ltr" maxLength={20} defaultValue={b?.phone} placeholder={T("Boat contact number")} />
    <input dir="auto" name="note" maxLength={200} defaultValue={b?.note} placeholder={T("Note, e.g. ask for the captain")} />
    <button>{T("Save")}</button><button type="button" className="second" onClick={() => setEdit(false)}>{T("Cancel")}</button>
    {err && <p>{T(/Check|Not allowed/.test(err) ? "Check the boat details." : err)}</p>}
  </form>;
  if (!b) return <button type="button" className="second" onClick={() => setEdit(true)}>🚤 {T("Add boat delivery details")}</button>;
  return <div className="box">
    <b>🚤 {T("Boat delivery details")}</b>
    {[["Boat name", b.name], ["Leaves at", b.leaves?.replace("T", " ")], ["Boat contact number", b.phone], ["Note", b.note]].map(([k, v]) => v
      ? <div className="row" key={k}><span>{T(k)}</span><span dir="auto">{k === "Boat contact number" ? <a dir="ltr" href={`tel:${v.replace(/ /g, "")}`}>{v}</a> : v}</span></div> : null)}
    {open && t.i_own && <button type="button" className="second" onClick={() => setEdit(true)}>{T("Edit")}</button>}
  </div>;
}
