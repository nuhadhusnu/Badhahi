import type { Metadata } from "next";
const API = "https://lmnlenuxmlesrqeclbgw.supabase.co/rest/v1/feed";
const KEY = "sb_publishable_pvlMyGAxc_MezBCqnk42Bg_znarQNwZ";
// Link previews (WhatsApp, Viber, Facebook) show the post's own title and photo.
// Reads the public feed only, so hidden or unapproved posts are never previewed.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return {};
  try {
    const res = await fetch(`${API}?id=eq.${id}&select=title,note,wants,island,photos`, { headers: { apikey: KEY }, cache: "no-store", signal: AbortSignal.timeout(4000) });
    const [post] = res.ok ? await res.json() : [];
    if (!post) return {};
    const title = `${post.title} · Badhahi`;
    const description = [post.island, post.note || post.wants].filter(Boolean).join(" · ").slice(0, 200);
    return { title, description, openGraph: { type: "website", siteName: "Badhahi", title, description, url: `/listing/${id}`, images: [post.photos[0] || "/og.png"] } };
  } catch { return {}; }
}
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
