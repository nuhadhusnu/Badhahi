"use client";
import Bar from "@/components/Bar";
import Notify from "@/components/Notify";
import { useT, usePick } from "@/lib/i18n";
import Link from "next/link";
import { useEffect, useState } from "react";
import { sb, me } from "@/lib/sb";
export default function Inbox() {
  const T = useT();
  const pick = usePick();
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { me(); sb.from("inbox").select().then(r => setRows(r.data || [])); }, []);
  return <><Bar title="Messages" /><Notify />{!rows.length && <p>{T("No chats yet.")}</p>}
    {rows.map(r => <Link className="card" key={r.id} href={`/messages/${r.id}`}><div><b>{pick(r.title, r.title_alt)}</b><small>{T(r.other)}</small>{r.request === "pending" && <span className="status">{T(r.i_own ? "New request" : "Waiting for the owner to answer")}</span>}</div></Link>)}</>;
}
