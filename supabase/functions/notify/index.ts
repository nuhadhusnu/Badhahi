// Sends a phone notification when a reservation changes. Called only by the database (shared secret).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const PUBLIC_KEY = "BPvJtz4TvYPHrCd6ARpgBtHlGTHT_BFXQ2hTdIpyevREomDKK-yH6DqkSntlH6og-e0aLhid9YDWyOPN3m4fdu8";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async req => {
  const { data: key } = await db.from("push_keys").select().single();
  if (!key || req.headers.get("x-hook-secret") !== key.hook_secret) return new Response("no", { status: 401 });
  const { thread, request } = await req.json();
  const { data: t } = await db.from("threads").select("requester_id, qty, listings(owner_id, title, type)").eq("id", thread).single();
  if (!t) return new Response("gone");
  const l = t.listings as unknown as { owner_id: string; title: string; type: string };
  const toOwner = request === "pending" || request === "slip" || request === "completed";
  // Either side can cancel, so both are told.
  const who = request === "cancelled" ? [l.owner_id, t.requester_id] : [toOwner ? l.owner_id : t.requester_id];
  const body = {
    pending: l.type === "sell" ? "Someone wants to buy" : "Someone reserved",
    cancelled: "Order cancelled:", accepted: "Your request was accepted:", declined: "Your request was declined:",
    delivered: "Delivered. Tap Received to finish:", completed: "The buyer received", slip: "Transfer slip sent for", paid: "The seller received your payment for",
  }[request as "pending"];
  if (!body) return new Response("skip");
  const { data: subs } = await db.from("push_subs").select().in("user_id", who);
  webpush.setVapidDetails("https://badhahi.vercel.app", PUBLIC_KEY, key.private_key);
  const message = JSON.stringify({ title: "Badhahi", body: `${body} ${t.qty > 1 ? `${t.qty} × ` : ""}${l.title}`, url: `/messages/${thread}` });
  await Promise.all((subs || []).map(s => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message)
    .catch(async e => { if (e.statusCode === 404 || e.statusCode === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint); })));
  return new Response("ok");
});
