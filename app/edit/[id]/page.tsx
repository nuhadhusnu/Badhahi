"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { sb, me, upload, CATS } from "@/lib/sb";
import { useT } from "@/lib/i18n";
import FoodRules, { needsRules } from "@/components/FoodRules";
import Alt from "@/components/Alt";
import Bar from "@/components/Bar";
import Island from "@/components/Island";
export default function Edit() {
  const T = useT();
  const { id } = useParams<{ id: string }>();
  const [l, setL] = useState<any>();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [island, setIsland] = useState("");
  const [cat, setCat] = useState<string>();
  const [agreed, setAgreed] = useState(false);
  const [pre, setPre] = useState<boolean>();
  useEffect(() => { me().then(async uid => { if (!uid) return;
    setL((await sb.from("listings").select().eq("id", id).eq("owner_id", uid).maybeSingle()).data); }); }, [id]);
  if (l === undefined) return <p>{T("Loading…")}</p>;
  if (!l) return <p>{T("This post is closed or gone.")}</p>;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr("");
    const f = new FormData(e.currentTarget);
    const files = (f.getAll("photos") as File[]).filter(x => x.size);
    if (files.length > 4) return setErr(T("Choose up to 4 photos."));
    f.delete("photos"); setBusy(true);
    const isle = island || l.island;
    try {
      const row: Record<string, any> = Object.fromEntries(f);
      for (const k of ["title_alt", "note_alt", "wants_alt"]) if (row[k] === "") row[k] = null;
      if (isle) row.island = isle;
      if (l.type === "give" || l.type === "ask") row.anonymous = f.has("anonymous");
      if (needsRules(l.type, row.category)) { if (!needsRules(l.type, l.category)) row.agreed = agreed; row.preorder = f.has("preorder"); row.prep_days = row.preorder && row.prep_days ? row.prep_days : null; if (row.note === "") row.note = null; }
      else delete row.preorder;
      if (files.length) row.photos = await Promise.all(files.map(upload));
      const { error } = await sb.from("listings").update(row).eq("id", id).select("id").single();
      if (error) throw error;
      location.assign(`/listing/${id}`);
    } catch (x: any) { setErr(x.message); setBusy(false); }
  }
  const category = cat ?? l.category, special = needsRules(l.type, category);
  const ask = special && !needsRules(l.type, l.category) && !agreed;
  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <label>{T(label)}<input dir="auto" name={name} defaultValue={l[name] ?? ""} {...props} /></label>;
  return <form onSubmit={save}>
    <Bar title="Edit post" />
    {input("title", "Title", { required: true, maxLength: 100 })}
    <Alt type={l.type} post={l} />
    <label>{T("Category")}<select name="category" value={category} onChange={e => { setCat(e.target.value); setAgreed(false); }}>{CATS.map(c => <option key={c} value={c}>{T(c)}</option>)}</select></label>
    {ask && <FoodRules agree={() => setAgreed(true)} cancel={() => setCat(l.category)} />}
    <div className="field"><span>{T("Island")}</span><Island value={island || l.island || ""} onChange={setIsland} /></div>
    {l.type !== "ask" && !special && <label>{T("Condition")}<select name="condition" defaultValue={l.condition || "Good"}>{[...(l.type === "sell" && l.in_store ? ["Brand new"] : []), "Like new","Good","Needs minor fix"].map(c => <option key={c} value={c}>{T(c)}</option>)}</select></label>}
    {l.type === "ask" && <label>{T("Description")}<textarea dir="auto" name="note" maxLength={1000} defaultValue={l.note || ""} /></label>}
    {l.type === "swap" && input("wants", "Looking for", { required: true, maxLength: 200 })}
    {l.type === "sell" && input("price", "Price each (MVR)", { type: "number", min: 0, step: "0.01", required: true })}
    {l.type === "sell" && input("qty", "Pieces left to sell", { type: "number", min: 0, max: 999, step: "1", required: true })}
    {special && <label>{T("Description")}<textarea dir="auto" name="note" maxLength={1000} defaultValue={l.note || ""} /></label>}
    {special && l.type === "sell" && <><div><label><input type="checkbox" name="preorder" checked={pre ?? l.preorder} onChange={e => setPre(e.target.checked)} />{T("Take pre-orders")}</label></div>
      {(pre ?? l.preorder) && input("prep_days", "Days needed to make it (optional)", { type: "number", min: 1, max: 60, step: "1" })}</>}
    {input("landmark", "Landmark", { maxLength: 120 })}
    <label>{T("Replace photos")}<input type="file" name="photos" accept="image/*" multiple /></label>
    {(l.type === "give" || l.type === "ask") && <label><input type="checkbox" name="anonymous" defaultChecked={l.anonymous} />{T("Incognito (Heyo Hithun): hide my name")}</label>}
    <button disabled={busy}>{T("Save changes")}</button>
    <p>{err}</p>
  </form>;
}
