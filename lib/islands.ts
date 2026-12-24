"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sb";
import { useLang, useT } from "@/lib/i18n";
export type Isle = { name: string; atoll: string; name_dv?: string };
// North to south: code, name, traditional name, Dhivehi code.
export const ATOLLS = [
  ["HA","Haa Alifu","North Thiladhunmathi","ހއ"],["HDh","Haa Dhaalu","South Thiladhunmathi","ހދ"],["Sh","Shaviyani","North Miladhunmadulu","ށ"],
  ["N","Noonu","South Miladhunmadulu","ނ"],["R","Raa","North Maalhosmadulu","ރ"],["B","Baa","South Maalhosmadulu","ބ"],["Lh","Lhaviyani","Faadhippolhu","ޅ"],
  ["Male","Malé City","Male","މާލެ"],["K","Kaafu","Male Atoll","ކ"],["AA","Alifu Alifu","North Ari","އއ"],["ADh","Alifu Dhaalu","South Ari","އދ"],["V","Vaavu","Felidhu","ވ"],
  ["M","Meemu","Mulaku","މ"],["F","Faafu","North Nilandhe","ފ"],["Dh","Dhaalu","South Nilandhe","ދ"],["Th","Thaa","Kolhumadulu","ތ"],["L","Laamu","Hahdhunmathi","ލ"],
  ["GA","Gaafu Alifu","North Huvadhu","ގއ"],["GDh","Gaafu Dhaalu","South Huvadhu","ގދ"],["Gn","Gnaviyani","Fuvahmulah","ޏ"],["S","Seenu","Addu","ސ"],
];
let cache: Promise<Isle[]> | null = null;
export function useIslands() {
  const [list, setList] = useState<Isle[]>([]);
  useEffect(() => {
    cache ??= Promise.resolve(sb.from("islands").select().order("name")).then(r => { if (r.error) cache = null; return r.data || []; });
    cache.then(setList);
  }, []);
  return list;
}
// The stored name is "HDh. Nolhivaran"; Dhivehi mode shows the Thaana form.
export function useIslandName() {
  const list = useIslands(), lang = useLang(), T = useT();
  return (name?: string | null) => {
    const i = list.find(x => x.name === name), a = ATOLLS.find(x => x[0] === i?.atoll);
    if (lang !== "dv" || !i?.name_dv) return T(name);
    return !a || a[0] === "Male" ? i.name_dv : `${a[3]}. ${i.name_dv}`;
  };
}
const plain = (s: string) => s.toLowerCase().replace(/é/g, "e").replace(/['’.\s]/g, "");
// Typing an atoll (code, name or traditional name) lists all of its islands.
export function findIslands(list: Isle[], query: string) {
  const q = plain(query);
  const groups = [...ATOLLS, ["", "Other", "", ""]].map(([code, name, old, dv]) => {
    const whole = !q || plain(code) === q || (q.length > 1 && [name, old].some(s => plain(s).startsWith(q) || s.split(" ").some(w => plain(w) === q))) || plain(dv) === q;
    const islands = list.filter(i => (ATOLLS.some(a => a[0] === i.atoll) ? i.atoll : "") === code)
      .filter(i => whole || plain(i.name.replace(/^\w+\. /, "")).includes(q) || (i.name_dv || "").includes(query.trim()));
    return { code, name, dv, islands };
  });
  return groups.filter(g => g.islands.length);
}
