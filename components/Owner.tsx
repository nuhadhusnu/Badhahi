"use client";
import Act from "@/components/Act";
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
  return <>
    <Act icon="edit" label={T("Edit")} href={`/edit/${id}`} />
    {!soldOut && <Act icon={status === "open" ? "hide" : "show"} label={T(status === "open" ? "Unavailable" : "Available")} onClick={() => setStatus(status === "open" ? "reserved" : "open")} />}
    <Act icon="delete" label={T("Delete")} kind="danger" onClick={remove} />
    {err && <p>{T(err)}</p>}
  </>;
}
