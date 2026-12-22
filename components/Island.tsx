"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useT } from "@/lib/i18n";
export default function Island({ value, onChange, all }: { value: string; onChange: (v: string) => void; all?: boolean }) {
  const T = useT();
  const [list, setList] = useState<string[]>([]);
  useEffect(() => { sb.from("islands").select().order("name").then(r => setList(r.data?.map(x => x.name) || [])); }, []);
  return <select aria-label={T("Island")} required={!all} value={value} onChange={e => onChange(e.target.value)}>
    <option value="">{T(all ? "All islands" : "Island")}</option>
    {(value && !list.includes(value) ? [value, ...list] : list).map(n => <option key={n} value={n}>{T(n)}</option>)}
  </select>;
}
