"use client";
import Bar from "@/components/Bar";
import Island from "@/components/Island";
import Notify from "@/components/Notify";
import { useT } from "@/lib/i18n";
import { useIslandName } from "@/lib/islands";
import { useCallback, useEffect, useState } from "react";
import { sb, me } from "@/lib/sb";
export default function Alerts() {
  const T = useT(), isle = useIslandName();
  const [list, setList] = useState<any[]>();
  const [term, setTerm] = useState("");
  const [island, setIsland] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => setList((await sb.from("alerts").select().order("id", { ascending: false })).data || []), []);
  useEffect(() => { me().then(async id => { if (!id) return;
    setTerm((new URLSearchParams(location.search).get("term") || "").slice(0, 40));
    setIsland((await sb.from("profiles").select("island").eq("id", id).maybeSingle()).data?.island || "");
    load(); }); }, [load]);
  const where = (v: string | null) => !v ? T("All islands") : v.startsWith("atoll:") ? `${v.slice(6)} ${T("atoll")}` : isle(v);
  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (term.trim().length < 2) return setErr("Type at least 2 letters.");
    const { error } = await sb.from("alerts").insert({ term: term.trim(), island: island || null });
    if (error) return setErr(error.message);
    setTerm(""); load();
  }
  return <><Bar title="My alerts" />
    <p>{T("We will notify you when a new post has this word.")}</p>
    <Notify />
    <form onSubmit={add}>
      <input dir="auto" maxLength={40} value={term} onChange={e => setTerm(e.target.value)} placeholder={T("e.g. cot, fridge, school books")} aria-label={T("Word to watch for")} />
      <div className="field"><span>{T("Island")}</span><Island all value={island} onChange={setIsland} /></div>
      <button>{T("Alert me")}</button>
    </form>
    <p>{T(err)}</p>
    {list?.map(a => <div className="box listrow" key={a.id}><span><b dir="auto">{a.term}</b><small>{where(a.island)}</small></span>
      <button type="button" className="second" onClick={async () => { await sb.from("alerts").delete().eq("id", a.id); load(); }}>{T("Remove")}</button></div>)}
  </>;
}
