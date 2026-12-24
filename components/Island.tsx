"use client";
import { useState } from "react";
import { useT, useLang } from "@/lib/i18n";
import { useIslands, useIslandName, findIslands } from "@/lib/islands";
export default function Island({ value, onChange, all, icon }: { value: string; onChange: (v: string) => void; all?: boolean; icon?: React.ReactNode }) {
  const T = useT(), lang = useLang(), list = useIslands(), show = useIslandName();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const groups = open ? findIslands(list, q) : [];
  const pick = (v: string) => { onChange(v); setOpen(false); setQ(""); };
  return <>
    <button type="button" className={icon ? "pick-icon" : "pick"} aria-label={T("Island")} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      {icon ?? <span>{value ? show(value) : T(all ? "All islands" : "Island")}</span>}
    </button>
    {open && <div className="picker" role="dialog" aria-modal="true" aria-label={T("Island")} onKeyDown={e => e.key === "Escape" && setOpen(false)}>
      <div>
        <header>
          <input type="search" dir="auto" autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === "Enter" && e.preventDefault()} placeholder={T("Search atoll or island")} />
          <button type="button" aria-label={T("Cancel")} onClick={() => { setOpen(false); setQ(""); }}>✕</button>
        </header>
        <div className="list">
          {all && !q && <button type="button" aria-pressed={!value} onClick={() => pick("")}>{T("All islands")}</button>}
          {groups.map(g => <section key={g.code || g.name}>
            <h2>{lang === "dv" && g.dv ? g.dv : T(g.name)}{g.code && g.code !== "Male" && lang !== "dv" && <small> {g.code}</small>}</h2>
            {all && g.code && <button type="button" className="whole" aria-pressed={value === `atoll:${g.code}`} onClick={() => pick(`atoll:${g.code}`)}>
              {lang === "dv" ? (g.code === "Male" ? `${g.dv}ގެ ހުރިހާ ރަށެއް` : `${g.dv} އަތޮޅުގެ ހުރިހާ ރަށެއް`) : g.code === "Male" ? `All of ${g.name}` : `All of ${g.name} atoll`}</button>}
            {g.islands.map(i => <button type="button" key={i.name} aria-pressed={i.name === value} onClick={() => pick(i.name)}>{show(i.name)}</button>)}
          </section>)}
          {!groups.length && <p>{T("No islands found")}</p>}
        </div>
      </div>
    </div>}
  </>;
}
