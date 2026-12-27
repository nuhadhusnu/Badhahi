"use client";
import { useT } from "@/lib/i18n";
export const needsRules = (type: string, category: string) => type !== "ask" && (category === "Homemade" || category === "Food");
// Pop-up shown when someone picks Homemade or Food. They must agree before they can post there.
export default function FoodRules({ agree, cancel }: { agree: () => void; cancel: () => void }) {
  const T = useT();
  return <div className="modal" role="dialog" aria-modal="true" aria-labelledby="foodrules">
    <div className="box">
      <h2 id="foodrules">{T("Homemade and food rules")}</h2>
      <ul>{["Nothing illegal is allowed.",
        "My product meets the quality standards and the rules of the health and food authorities.",
        "Badhahi is not responsible for anything.",
        "If something happens, action will be taken without notice."].map(x => <li key={x}>{T(x)}</li>)}</ul>
      <button type="button" onClick={agree}>{T("I agree")}</button>
      <button type="button" className="second" onClick={cancel}>{T("Cancel")}</button>
    </div>
  </div>;
}
