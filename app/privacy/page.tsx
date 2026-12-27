"use client";
import Bar from "@/components/Bar";
import { useLang } from "@/lib/i18n";

// [English, Dhivehi] for every line. Keep in step with what the app really stores.
const POLICY: { title: [string, string]; lines: [string, string][] }[] = [
  { title: ["What we collect", "އަޅުގަނޑުމެން އެއްކުރާ މައުލޫމާތު"], lines: [
    ["Your email address, display name, island and landmark.", "އީމެއިލް އެޑްރެސް، ނަން، ރަށާއި ފާހަގަވާ ތަން."],
    ["Your posts, photos, messages, orders, reports and saved items.", "ޕޯސްޓް، ފޮޓޯ، މެސެޖު، އޯޑަރު، ރިޕޯޓް އަދި ސޭވްކުރި ތަކެތި."],
    ["If you sell: bank account details and transfer slips.", "ވިއްކާނަމަ: ބޭންކް އެކައުންޓްގެ މައުލޫމާތާއި ޓްރާންސްފަރ ސްލިޕް."],
    ["Your alert words, ratings you give, community notices and boat details.", "އެލާޓް ލަފްޒުތައް، ދެއްވާ ރޭޓިންގ، މުޖުތަމަޢުގެ އިޢުލާން އަދި ބޯޓު ފޮނުވުމުގެ ތަފްޞީލް."],
    ["If you apply for Pro or a store: ID and business registration copies.", "ޕްރޯ ނުވަތަ ފިހާރައަކަށް އެދޭނަމަ: އައިޑީ އާއި ވިޔަފާރި ރަޖިސްޓްރީގެ ކޮޕީ."],
  ] },
  { title: ["Who can see it", "ފެންނާނީ ކާކަށް"], lines: [
    ["Posts and their photos are public. Your name shows unless you use Heyo Hithun.", "ޕޯސްޓާއި ފޮޓޯ އާންމުކޮށް ފެންނާނެ. ހެޔޮ ހިތުން ބޭނުން ނުކުރާނަމަ ނަން ފެންނާނެ."],
    ["Blood requests are sent to everyone by phone notification.", "ލޭ ބޭނުންވާ އިޢުލާން ހުރިހާ މީހުންނަށް ފޯނު ނޮޓިފިކޭޝަނުން ދާނެ."],
    ["If you join the blood donor list, signed-in people can see your name, phone number, island, blood type and last donation date. You can remove yourself at any time.", "ލޭދޭ މީހުންގެ ލިސްޓުގައި ބައިވެރިވެއްޖެނަމަ، ލޮގިންވެފައިވާ މީހުންނަށް ތިބާގެ ނަން، ފޯނު ނަންބަރު، ރަށް، ލޭގެ ގުރޫޕް އަދި އެންމެ ފަހުން ލޭ ދިން ތާރީޚް ފެންނާނެ. ކޮންމެ ވަގުތެއްގައި ވެސް ލިސްޓުން ނަން ނެގޭނެ."],
    ["A phone number in a community notice is shown to everyone signed in.", "އިޢުލާނުގައިވާ ފޯނު ނަންބަރު ވަންނަ ހުރިހާ މީހުންނަށް ފެންނާނެ."],
    ["Chats and slips are for the two people in that chat.", "ޗެޓާއި ސްލިޕް ފެންނާނީ އެ ޗެޓްގައިވާ ދެމީހުންނަށް."],
    ["Your bank account is shown to a buyer whose request you accept.", "ބޭންކް އެކައުންޓް ފެންނާނީ ތިޔަބޭފުޅާ އެދުން ޤަބޫލުކުރާ ފަރާތަށް."],
    ["Admins can see your email, island, posts, reports and applications.", "އެޑްމިނުންނަށް އީމެއިލް، ރަށް، ޕޯސްޓް، ރިޕޯޓް އަދި އެޕްލިކޭޝަން ފެންނާނެ."],
  ] },
  { title: ["Where it is kept", "ރައްކާކުރެވޭ ތަން"], lines: [
    ["Data is stored with Supabase in Singapore. The app runs on Vercel.", "މައުލޫމާތު ރައްކާކުރެވެނީ ސިންގަޕޫރުގައި ސުޕަބޭސްގައި. އެޕް ހިންގަނީ ވާސެލްގައި."],
    ["Sign-in uses Google. Phone notifications go through your browser's service.", "ވަންނަނީ ގޫގުލް މެދުވެރިކޮށް. ފޯނު ނޮޓިފިކޭޝަން ދަނީ ބްރައުޒަރުގެ ހިދުމަތް މެދުވެރިކޮށް."],
    ["Your phone keeps your language, island and sign-in.", "ބަހާއި، ރަށާއި، ލޮގިން ފޯނުގައި ރައްކާކުރެވޭނެ."],
  ] },
  { title: ["Your choices", "ތިޔަބޭފުޅާގެ އިޚްތިޔާރު"], lines: [
    ["You can edit or delete your posts and remove your bank accounts.", "ޕޯސްޓް ބަދަލުކުރެވޭނެ، ފޮހެލެވޭނެ. ބޭންކް އެކައުންޓް ނައްޓާލެވޭނެ."],
    ["To delete your account, photos or documents, contact us.", "އެކައުންޓް، ފޮޓޯ ނުވަތަ ލިޔުން ފޮހެލުމަށް އަޅުގަނޑުމެންނާ ގުޅުއްވާ."],
    ["Contact: nuhad.mohamedsax@gmail.com", "ގުޅޭނެ އީމެއިލް: nuhad.mohamedsax@gmail.com"],
  ] },
];

export default function Privacy() {
  const dv = useLang() === "dv" ? 1 : 0;
  return <><Bar title="Privacy policy" />
    {POLICY.map(r => <section className="box rules" key={r.title[0]}><h2>{r.title[dv]}</h2><ul>{r.lines.map(l => <li key={l[0]}>{l[dv]}</li>)}</ul></section>)}</>;
}
