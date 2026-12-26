"use client";
import Bar from "@/components/Bar";
import { useLang } from "@/lib/i18n";

// [English, Dhivehi] for every line.
const RULES: { title: [string, string]; lines: [string, string][] }[] = [
  { title: ["Be kind and honest", "ހެޔޮ ގޮތުގައި، ތެދުވެރިކަމާއެކު"], lines: [
    ["Treat neighbours with respect. No insults, threats or harassment.", "އެންމެންނަށް އިޙްތިރާމްކުރައްވާ. ހުތުރު ބަސްބުނުމާއި، ބިރުދެއްކުމާއި، ގޯނާކުރުން މަނާ."],
    ["Post real photos and say the true condition of the item.", "އެއްޗެހީގެ އަސްލު ފޮޓޯ ލައްވާ، ހާލަތު ތެދަށް ލިޔުއްވާ."],
  ] },
  { title: ["Not allowed", "މަނާ ތަކެތި"], lines: [
    ["Drugs, alcohol, tobacco and vapes", "މަސްތުވާތަކެތި، ރާ، ދުންފަތުގެ ބާވަތްތައް އަދި ވޭޕް"],
    ["Pork products and idols", "އޫރުމަހުގެ ބާވަތްތަކާއި ބުދު"],
    ["Nudity, sexual content and material against Islam", "ބަރަހަނާ އަދި ފާހިޝް ތަކެތި، އިސްލާމްދީނާ ޚިލާފު ތަކެތި"],
    ["Weapons and explosives", "ހަތިޔާރާއި ގޮވާ ތަކެތި"],
    ["Stolen or fake goods, and fake documents", "ވައްކަންކޮށްގެން ހޯދި ނުވަތަ ނަކަލު ތަކެތި، އަދި އޮޅުވާލާ ލިޔުންތައް"],
    ["Turtle shell, black coral and other protected wildlife", "ކަހަނބު، އެންދެރި އަދި ހިމާޔަތްކުރެވޭ ދިރޭ ތަކެތި"],
    ["Medicines", "ބޭސް"],
  ] },
  { title: ["Stay safe", "ރައްކާތެރިވެލައްވާ"], lines: [
    ["Meet in a public place. Children should bring an adult.", "އާންމު ތަނެއްގައި ބައްދަލުކުރައްވާ. ކުޑަކުދިން ބޮޑު މީހަކާއެކު ދާންވާނެ."],
    ["Check the item before you pay. Check your bank app, not only the slip.", "ފައިސާ ދެއްކުމުގެ ކުރިން އެއްޗެހި ޗެކްކުރައްވާ. ސްލިޕުގެ އިތުރުން ބޭންކް އެޕް ބައްލަވާ."],
    ["Never share passwords or one-time codes.", "ޕާސްވޯޑާއި އޯޓީޕީ ކޯޑު އެއްވެސް މީހަކާ ހިއްސާ ނުކުރައްވާ."],
  ] },
  { title: ["Your information", "ތިޔަބޭފުޅާގެ މައުލޫމާތު"], lines: [
    ["ID and business documents are seen only by Badhahi admins.", "އައިޑީ އާއި ވިޔަފާރީގެ ލިޔުންތައް ފެންނާނީ ބަދަހީގެ އެޑްމިނުންނަށް އެކަނި."],
    ["Heyo Hithun hides your name from other users, not from admins.", "ހެޔޮ ހިތުން އިން ނަން ފޮރުވޭނީ އެހެން ޔޫޒަރުންނަށް، އެޑްމިނުންނަކަށް ނޫން."],
  ] },
  { title: ["If a rule is broken", "ގަވާއިދާ ޚިލާފުވެއްޖެނަމަ"], lines: [
    ["Tap Report on the post. Admins can remove posts and block accounts.", "ޕޯސްޓްގައިވާ ރިޕޯޓަށް ފިތާލައްވާ. އެޑްމިނުންނަށް ޕޯސްޓް ނައްޓާލައި، އެކައުންޓް ބްލޮކްކުރެވޭނެ."],
    ["Badhahi connects neighbours. Each deal is between the two of you.", "ބަދަހިން ކުރަނީ އަވަށްޓެރިން ގުޅުވައިދިނުން. ކޮންމެ މުޢާމަލާތަކީ ދެފަރާތުގެ މެދުގައި ވާ ކަމެއް."],
    ["If a problem arises, we will look into it. But Badhahi is not responsible for any loss, damage or dispute.", "މައްސަލައެއް ދިމާވެއްޖެނަމަ، އަޅުގަނޑުމެން ބަލާނަމެވެ. ނަމަވެސް ލިބޭ އެއްވެސް ގެއްލުމަކަށް، ނުވަތަ ދިމާވާ ހަމަނުޖެހުމަކަށް ބަދަހި ޒިންމާއެއް ނުވާނެވެ."],
  ] },
];

export default function Rules() {
  const dv = useLang() === "dv" ? 1 : 0;
  return <><Bar title="Community rules" />
    {RULES.map(r => <section className="box rules" key={r.title[0]}><h2>{r.title[dv]}</h2><ul>{r.lines.map(l => <li key={l[0]}>{l[dv]}</li>)}</ul></section>)}</>;
}
