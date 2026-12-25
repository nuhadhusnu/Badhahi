"use client";
import Link from "next/link";
import { useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
export default function Owner({ id, status, soldOut }: { id: string; status: string; soldOut?: boolean }) {
  const T = useT();
  const [err, setErr] = useState("");
  async function setStatus(s: string) {
    const { error } = await sb.from("listings").update({ status: s, chosen: null }).eq("id", id).select("id").single();
    if (error) setErr(error.message); else location.reload();
  }
  async function remove() {
    if (!confirm(T("Delete this post and its chats? This cannot be undone."))) return;
    const { error } = await sb.from("listings").delete().eq("id", id).select("id").single();
    if (error) setErr(error.message); else location.assign("/profile");
  }
  return <div className="owner">
    <Link className="cta" href={`/edit/${id}`}>{T("Edit post")}</Link>
    {!soldOut && <button onClick={() => setStatus(status === "open" ? "reserved" : "open")}>{T(status === "open" ? "Mark unavailable" : "Mark available")}</button>}
    <button className="danger" onClick={remove}>{T("Delete post")}</button>
    <p>{err}</p>
  </div>;
}
