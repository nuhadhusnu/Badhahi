"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { sb, me, upload, CATS, HOME_CATS } from "@/lib/sb";
import { useT } from "@/lib/i18n";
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
      if (l.homemade) { row.preorder = f.has("preorder"); row.prep_days = row.preorder && row.prep_days ? row.prep_days : null; if (row.note === "") row.note = null; }
      if (files.length) row.photos = await Promise.all(files.map(upload));
      const { error } = await sb.from("listings").update(row).eq("id", id).select("id").single();
      if (error) throw error;
      location.assign(`/listing/${id}`);
    } catch (x: any) { setErr(x.message); setBusy(false); }
  }
  const input = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    <label>{T(label)}<input dir="auto" name={name} defaultValue={l[name] ?? ""} {...props} /></label>;
  return <form onSubmit={save}>
    <Bar title="Edit post" />
    {input("title", "Title", { required: true, maxLength: 100 })}
    <Alt type={l.type} post={l} />
    <label>{T("Category")}<select name="category" defaultValue={l.category}>{(l.homemade ? HOME_CATS : CATS).map(c => <option key={c} value={c}>{T(c)}</option>)}</select></label>
    <div className="field"><span>{T("Island")}</span><Island value={island || l.island || ""} onChange={setIsland} /></div>
    {l.type !== "ask" && !l.homemade && <label>{T("Condition")}<select name="condition" defaultValue={l.condition || "Good"}>{[...(l.type === "sell" && l.in_store ? ["Brand new"] : []), "Like new","Good","Needs minor fix"].map(c => <option key={c} value={c}>{T(c)}</option>)}</select></label>}
    {l.type === "ask" && <label>{T("Description")}<textarea dir="auto" name="note" maxLength={1000} defaultValue={l.note || ""} /></label>}
    {l.type === "swap" && input("wants", "Looking for", { required: true, maxLength: 200 })}
    {l.type === "sell" && input("price", "Price each (MVR)", { type: "number", min: 0, step: "0.01", required: true })}
    {l.type === "sell" && input("qty", "Pieces left to sell", { type: "number", min: 0, max: 999, step: "1", required: true })}
    {l.homemade && <><label>{T("Description")}<textarea dir="auto" name="note" maxLength={1000} defaultValue={l.note || ""} /></label>
      <div><label><input type="checkbox" name="preorder" checked={pre ?? l.preorder} onChange={e => setPre(e.target.checked)} />{T("Take pre-orders")}</label></div>
      {(pre ?? l.preorder) && input("prep_days", "Days needed to make it (optional)", { type: "number", min: 1, max: 60, step: "1" })}</>}
    {input("landmark", "Landmark", { maxLength: 120 })}
    <label>{T("Replace photos")}<input type="file" name="photos" accept="image/*" multiple /></label>
    {(l.type === "give" || l.type === "ask") && <label><input type="checkbox" name="anonymous" defaultChecked={l.anonymous} />{T("Incognito (Heyo Hithun): hide my name")}</label>}
    <button disabled={busy}>{T("Save changes")}</button>
    <p>{err}</p>
  </form>;
}
