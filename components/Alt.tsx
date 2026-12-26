"use client";
import { useState } from "react";
import { useT } from "@/lib/i18n";
// Optional fields for the same post in the other language (Dhivehi or English), hidden until asked for.
export default function Alt({ type, post }: { type: string; post?: any }) {
  const T = useT();
  const [open, setOpen] = useState(!!(post?.title_alt || post?.note_alt || post?.wants_alt));
  if (!open) return <button type="button" className="altopen" onClick={() => setOpen(true)}>+ {T("Add Dhivehi or English too (optional)")}</button>;
  return <fieldset className="alt">
    <legend>{T("Other language (optional)")}</legend>
    <input dir="auto" name="title_alt" maxLength={100} defaultValue={post?.title_alt || ""} placeholder={T("Title in Dhivehi or English")} />
    {type === "ask" && <textarea dir="auto" name="note_alt" maxLength={1000} defaultValue={post?.note_alt || ""} placeholder={T("Description in Dhivehi or English")} />}
    {type === "swap" && <input dir="auto" name="wants_alt" maxLength={200} defaultValue={post?.wants_alt || ""} placeholder={T("Looking for, in Dhivehi or English")} />}
  </fieldset>;
}
