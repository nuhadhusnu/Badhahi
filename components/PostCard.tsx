"use client";
import Link from "next/link";
import StoreLogo from "@/components/Logo";
import Thumb from "@/components/Thumb";
import Heart from "@/components/Heart";
import { useT, usePick } from "@/lib/i18n";
import { useIslandName } from "@/lib/islands";
import { label } from "@/lib/sb";
export const off = (i: any) => i.type === "sell" && i.old_price > i.price ? Math.round((1 - i.price / i.old_price) * 100) : 0;
// One post in a two-column list. The heart sits beside the link, not inside it.
export default function PostCard({ i, saved, toggle }: { i: any; saved: boolean; toggle: () => void }) {
  const T = useT();
  const isle = useIslandName();
  const drop = off(i);
  const pick = usePick();
  return <div className="post">
    <Link href={`/listing/${i.id}`} className={`card ${i.status}`}>
      {i.photos[0] ? <img className="thumb" src={i.photos[0]} alt="" loading="lazy" /> : <Thumb category={i.category} />}
      <div className="info">
        <div className="by"><small>{i.store_id && <StoreLogo src={i.store_logo} name={i.owner_name} size={20} />}<bdi>{i.anonymous ? T("Anonymous neighbor") : i.owner_name}</bdi>{i.trusted && <i className="trust" title={T("Trusted neighbour")} aria-label={T("Trusted neighbour")}>✓</i>}</small>
          {drop > 0 ? <span className="kind off" dir="ltr">{drop}% OFF</span> : <span className={`kind ${i.type}`}>{T(i.homemade ? "Homemade" : i.type)}</span>}</div>
        <b dir="auto">{pick(i.title, i.title_alt)}</b>
        {i.type === "sell" && <div className="prices"><strong>MVR {i.price}</strong>{drop > 0 && <s>MVR {i.old_price}</s>}{i.condition === "Brand new" && <span className="newtag">{T("New")}</span>}{i.preorder && <span className="newtag">{T("Pre-order")}</span>}</div>}
        {i.type === "swap" && <small>{T("Wants")}: <bdi>{pick(i.wants, i.wants_alt)}</bdi></small>}
        <small><bdi>{isle(i.island)}</bdi>{i.type === "sell" && i.qty > 1 && <>{i.island ? " · " : ""}{i.qty} {T("pieces left")}</>}</small>
        {i.status !== "open" && <span className="status">{T(label(i.type, i.status))}</span>}
      </div>
    </Link>
    <Heart on={saved} toggle={toggle} />
  </div>;
}
