// Sends phone notifications: order changes, alerts and community notices. Called only by the database (shared secret).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const PUBLIC_KEY = "BPvJtz4TvYPHrCd6ARpgBtHlGTHT_BFXQ2hTdIpyevREomDKK-yH6DqkSntlH6og-e0aLhid9YDWyOPN3m4fdu8";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function send(privateKey: string, who: string[], text: string, url: string) {
  if (!who.length) return;
  const { data: subs } = await db.from("push_subs").select().in("user_id", who);
  webpush.setVapidDetails("https://badhahi.vercel.app", PUBLIC_KEY, privateKey);
  const message = JSON.stringify({ title: "Badhahi", body: text, url });
  await Promise.all((subs || []).map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message)
    .catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); })));
}

const HEADINGS = { blood: "Blood needed", lost: "Lost", found: "Found", event: "Event" };

// A community notice goes to every registered phone, and by email once an email service is set up.
async function announce(privateKey: string, id: string) {
  const { data: n } = await db.from("notices").select("title, body, kind, island, phone, blood_type").eq("id", id).single();
  if (!n) return;
  const heading = `${HEADINGS[n.kind as "blood"]}${n.island ? ` · ${n.island}` : ""}`;
  webpush.setVapidDetails("https://badhahi.vercel.app", PUBLIC_KEY, privateKey);
  const message = JSON.stringify({ title: heading, body: n.title, url: n.kind === "blood" ? "/notices?kind=blood" : "/notices" });
  // Donors of the type needed get their own message.
  const special = JSON.stringify({ title: `🩸 Your blood type ${n.blood_type} is needed`, body: `${n.title}${n.island ? ` · ${n.island}` : ""}`, url: "/notices?kind=blood" });
  for (let from = 0; ; from += 500) {
    const { data: phones } = await db.rpc("notice_phones", { n: id }).range(from, from + 499);
    await Promise.all((phones || []).map((s: { endpoint: string; p256dh: string; auth: string; match: boolean }) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, s.match ? special : message, { urgency: "high", TTL: 86400 })
        .catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); })));
    if ((phones?.length || 0) < 500) break;
  }
  // Keys are kept in Supabase (Edge Functions > Secrets), never in the code.
  const apiKey = Deno.env.get("BREVO_API_KEY"), sender = Deno.env.get("MAIL_FROM");
  if (!apiKey || !sender) return;
  const { data: people } = await db.rpc("notice_emails", { n: id }).range(0, 299);   // the free plan sends 300 a day
  const text = [`${heading}`, n.title, n.body, n.phone && `Phone: ${n.phone}`, "https://badhahi.vercel.app/notices",
    "You get this because you have a Badhahi account."].filter(Boolean).join("\n\n");
  for (let i = 0; i < (people?.length || 0); i += 50) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST", headers: { "api-key": apiKey, "content-type": "application/json" },
      // One message each, so nobody sees another person's address.
      body: JSON.stringify({ sender: { name: "Badhahi", email: sender }, subject: `${heading}: ${n.title}`, textContent: text,
        messageVersions: people!.slice(i, i + 50).map((p: { email: string }) => ({ to: [{ email: p.email }] })) }),
    });
    if (!res.ok) { console.log("email failed", res.status, await res.text()); break; }
  }
}

Deno.serve(async req => {
  const { data: key } = await db.from("push_keys").select().single();
  if (!key || req.headers.get("x-hook-secret") !== key.hook_secret) return new Response("no", { status: 401 });
  const { thread, request, kind, id } = await req.json();
  // New post matching someone's alert, or a community notice.
  if (kind === "alert") {
    const { data: l } = await db.from("listings").select("title").eq("id", id).single();
    const { data: who } = await db.rpc("alert_targets", { l: id });
    if (l) await send(key.private_key, (who || []).map(x => x.user_id), `New post for your alert: ${l.title}`, `/listing/${id}`);
    return new Response("ok");
  }
  if (kind === "notice") {
    await announce(key.private_key, id);
    return new Response("ok");
  }
  const { data: t } = await db.from("threads").select("requester_id, qty, listings(owner_id, title, type)").eq("id", thread).single();
  if (!t) return new Response("gone");
  const l = t.listings as unknown as { owner_id: string; title: string; type: string };
  const toOwner = request === "pending" || request === "slip" || request === "completed";
  // Either side can cancel, so both are told.
  const who = request === "cancelled" ? [l.owner_id, t.requester_id] : [toOwner ? l.owner_id : t.requester_id];
  const body = {
    pending: l.type === "sell" ? "Someone wants to buy" : "Someone reserved",
    cancelled: "Order cancelled:", accepted: "Your request was accepted:", declined: "Your request was declined:",
    delivered: "Delivered. Tap Received to finish:", completed: "The buyer received", slip: "Transfer slip sent for", paid: "The seller received your payment for", boat: "Boat details added for",
  }[request as "pending"];
  if (!body) return new Response("skip");
  await send(key.private_key, who, `${body} ${t.qty > 1 ? `${t.qty} × ` : ""}${l.title}`, `/messages/${thread}`);
  return new Response("ok");
});
