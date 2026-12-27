"use client";
import { lines } from "@/lib/settings";
import DonorAdmin from "@/components/DonorAdmin";
import ProAdmin from "@/components/ProAdmin";
import HomemadeAdmin from "@/components/HomemadeAdmin";
import StoreAdmin from "@/components/StoreAdmin";
import TwoStep from "@/components/TwoStep";
import { ATOLLS, findIslands, type Isle } from "@/lib/islands";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { sb, me, CATS, shrinkBanner } from "@/lib/sb";
const TABS = ["Overview","Approvals","Notices","Donors","Stores","Users","Posts","Reports","Islands","Branding & Home"];
const COLS = "id,title,note,category,island,status,hidden,anonymous,photos,approved,title_alt,note_alt";
const FIELDS = [["home_banner_title","Banner title"],["home_banner_subtitle","Banner subtitle"],["home_banner_cta_text","Button text"],["home_banner_cta_link","Button link (/post or https://…)"],["announcement_bar","Announcement bar"],["home_banner_title_dv","Banner title (Dhivehi)"],["home_banner_subtitle_dv","Banner subtitle (Dhivehi)"],["home_banner_cta_text_dv","Button text (Dhivehi)"],["announcement_bar_dv","Announcement bar (Dhivehi)"]];

export default function Admin() {
  const [ok, setOk] = useState<boolean>();
  // "setup": no authenticator yet. "code": has one, not entered in this session.
  const [step, setStep] = useState<"setup" | "code" | "done">();
  const [backup, setBackup] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [uid, setUid] = useState("");
  const [stats, setStats] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [islands, setIslands] = useState<string[]>([]);
  const [s, setS] = useState<any>({});
  const [f, setF] = useState({ q: "", status: "", island: "", category: "", owner: "" });
  const [uq, setUq] = useState("");
  const [edit, setEdit] = useState<any>();
  const [name, setName] = useState("");
  const [atoll, setAtoll] = useState("");
  const [iq, setIq] = useState("");
  const [isles, setIsles] = useState<Isle[]>([]);
  const [msg, setMsg] = useState("");
  const [applying, setApplying] = useState(0);
  const [wanting, setWanting] = useState(0);
  const [notices, setNotices] = useState<any[]>([]);
  const [makers, setMakers] = useState<any[]>([]);
  useEffect(() => { if (ok) sb.from("pro_requests").select("user_id", { count: "exact", head: true }).eq("status", "pending").then(r => setWanting(r.count || 0)); }, [ok, users]);
  useEffect(() => { if (ok) sb.from("stores").select("id", { count: "exact", head: true }).eq("status", "pending").then(r => setApplying(r.count || 0)); }, [ok]);

  const load = useCallback(async () => {
    const [a, b, c, d, e, p] = await Promise.all([sb.rpc("admin_overview"), sb.rpc("admin_users"), sb.rpc("admin_report_list"),
      sb.from("islands").select().order("name"), sb.from("app_settings").select().maybeSingle(),
      // No owner_id here, so incognito posters stay private while being checked.
      sb.from("listings").select("id,type,title,title_alt,note,note_alt,category,condition,price,wants,wants_alt,landmark,handover,island,anonymous,photos").eq("approved", false).order("created_at")]);
    setNotices((await sb.from("notice_feed").select().order("created_at", { ascending: false }).limit(100)).data || []);
    setMakers((await sb.from("homemade_sellers").select().order("created_at")).data || []);
    const error = a.error || b.error || c.error || d.error || e.error || p.error;
    setPending(p.data || []);
    if (error) setMsg(`${error.message}. Have you run supabase/roles.sql?`);
    setStats(a.data || {}); setUsers(b.data || []); setReports(c.data || []); setIslands(d.data?.map(x => x.name) || []); setIsles(d.data || []); setS(e.data || {});
  }, []);
  const loadPosts = useCallback(async () => {
    let q = sb.from("listings").select(COLS);
    if (f.status === "active") q = q.neq("status", "done").eq("hidden", false);
    if (f.status === "completed") q = q.eq("status", "done");
    if (f.status === "hidden") q = q.eq("hidden", true);
    if (f.island) q = q.eq("island", f.island);
    if (f.category) q = q.eq("category", f.category);
    // A user's post list leaves out anonymous posts, so givers stay private.
    if (f.owner) q = q.eq("owner_id", f.owner).eq("anonymous", false);
    const term = f.q.replace(/[%_]/g, " ").trim();
    if (term) q = q.ilike("title", `%${term}%`);
    const r = await q.order("created_at", { ascending: false }).limit(100);
    setPosts(r.data || []);
  }, [f]);
  const enter = useCallback(async () => {
    const id = await me(); if (!id) return;
    setUid(id);
    if (!(await sb.rpc("is_admin_member")).data) return setOk(false);
    const { data, error } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) { setMsg(error.message); return setOk(false); }
    const next = data.currentLevel === "aal2" ? "done" : data.nextLevel === "aal2" ? "code" : "setup";
    setStep(next);
    const admin = next === "done" && !!(await sb.rpc("is_admin")).data;
    setOk(admin); if (admin) load();
  }, [load]);
  useEffect(() => { enter(); }, [enter]);
  useEffect(() => { if (ok) loadPosts(); }, [ok, loadPosts]);

  // Runs a change, reports the result, then refreshes. Asks first when a question is given.
  async function run(change: PromiseLike<{ error: any }>, done = "Saved") {
    const { error } = await change; setMsg(error ? error.message : done); await load(); await loadPosts();
  }
  const ask = (q: string, change: () => PromiseLike<{ error: any }>) => { if (confirm(q)) run(change(), "Done"); };

  async function removeAndBlock(id: string) {
    const { data, error } = await sb.from("notices").select("owner_id").eq("id", id).single();
    if (error) return { error };
    const b = await sb.from("blocked").insert({ user_id: data.owner_id });
    if (b.error && b.error.code !== "23505") return { error: b.error };
    return await sb.from("notices").delete().eq("id", id);
  }
  async function renameIsland(old: string) {
    const next = prompt(`New name for ${old}`, old)?.trim();
    if (next && next !== old) run(sb.from("islands").update({ name: next }).eq("name", old));
  }
  async function removeIsland(n: string) {
    const { count } = await sb.from("listings").select("id", { count: "exact", head: true }).eq("island", n);
    ask(count ? `${count} posts are linked to ${n}. They will have no island. Delete anyway?` : `Delete ${n}?`, () => sb.from("islands").delete().eq("name", n));
  }
  const saveSettings = (patch: object) => run(sb.from("app_settings").update(patch).eq("id", 1).select("id").single());
  async function uploadImage(field: string, file?: File) {
    if (!file) return;
    const blob = field === "logo_url" ? file : await shrinkBanner(file);   // the logo may be see-through, so it stays as it is
    const path = `${crypto.randomUUID()}.${blob.type.split("/")[1]}`;
    const { error } = await sb.storage.from("branding").upload(path, blob);
    if (error) return setMsg(error.message);
    saveSettings({ ...s, [field]: sb.storage.from("branding").getPublicUrl(path).data.publicUrl });
  }
  const image = (field: string, label: string) => <div className="box">
    <b>{label}</b>{(s[field] || field === "logo_url") && <img className="preview" src={s[field] || "/logo.png"} alt="" />}
    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => uploadImage(field, e.target.files?.[0])} />
    <input placeholder="Or paste an image URL, then Save" value={s[field] || ""} onChange={e => setS({ ...s, [field]: e.target.value })} />
    <button onClick={() => saveSettings({ [field]: null })}>{field === "logo_url" ? "Revert to default" : "Remove image"}</button>
  </div>;
  async function addSlides(files: File[]) {
    if (!files.length) return;
    setMsg("Uploading…");
    const urls: string[] = [];
    for (const file of files) {
      const blob = await shrinkBanner(file);
      const path = `${crypto.randomUUID()}.${blob.type.split("/")[1]}`;
      const { error } = await sb.storage.from("branding").upload(path, blob);
      if (error) { setMsg(`${file.name}: ${error.message}`); break; }
      urls.push(sb.storage.from("branding").getPublicUrl(path).data.publicUrl);
    }
    if (urls.length) saveSettings({ home_banner_image_url: [...lines(s.home_banner_image_url), ...urls].join("\n") });
  }
  const slides = () => <div className="box"><b>Home banner photos (slideshow)</b>
    {lines(s.home_banner_image_url).map(url => <div key={url}><img className="preview" src={url} alt="" />
      <button onClick={() => saveSettings({ home_banner_image_url: lines(s.home_banner_image_url).filter(x => x !== url).join("\n") || null })}>Remove photo</button></div>)}
    <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={e => { addSlides([...(e.target.files || [])]); e.target.value = ""; }} />
    <textarea placeholder="Or paste image URLs, one per line, then Save" value={s.home_banner_image_url || ""} onChange={e => setS({ ...s, home_banner_image_url: e.target.value })} />
  </div>;
  const select = (value: string, set: (v: string) => void, all: string, options: string[]) =>
    <select value={value} onChange={e => set(e.target.value)}><option value="">{all}</option>{options.map(o => <option key={o}>{o}</option>)}</select>;

  if (step === "setup" || step === "code") return <div className="admin"><h1>Admin</h1><TwoStep key={step} setup={step === "setup"} onDone={enter} /></div>;
  if (ok === undefined) return <p>{msg || "Loading…"}</p>;
  if (!ok) return <p>Admins only.</p>;
  return <div className="admin"><h1>Admin</h1>
    <div className="tabs">{TABS.map(t => <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}{t === "Users" && makers.some(m => m.status === "pending") && " 🧺"}{t === "Approvals" && pending.length > 0 && ` (${pending.length})`}{t === "Notices" && notices.length > 0 && ` (${notices.length})`}{t === "Stores" && applying > 0 && ` (${applying})`}{t === "Users" && wanting > 0 && ` (${wanting})`}</button>)}</div>
    <p role="status">{msg}</p>
    {backup ? <TwoStep setup onDone={() => { setBackup(false); setMsg("Backup authenticator added"); }} />
      : <button type="button" className="second" onClick={() => setBackup(true)}>Add a backup authenticator</button>}

    {tab === "Overview" && <><div className="stats">{Object.entries(stats).map(([k, v]) => <div className="box" key={k}><strong>{v}</strong><small>{k}</small></div>)}</div>
      <button onClick={() => setTab("Approvals")}>Check waiting posts ({pending.length})</button>
      <button onClick={() => setTab("Reports")}>Review pending reports ({reports.length})</button></>}

    {tab === "Approvals" && <>{!pending.length && <p>No posts waiting.</p>}{pending.map(p => <div className="box" key={p.id}>
      {p.photos.map((src: string) => <img className="preview" key={src} src={src} alt="" />)}<b dir="auto">{p.title}</b>{p.title_alt && <b dir="auto">{p.title_alt}</b>}
      <small>{[p.type, p.category, p.condition, p.price != null && `MVR ${p.price}`, p.island || "No island", p.anonymous && "Anonymous"].filter(Boolean).join(" · ")}</small>
      {[p.note, p.note_alt, p.wants && `Wants: ${p.wants}`, p.wants_alt && `Wants: ${p.wants_alt}`, p.landmark && `Pickup: ${p.landmark}`, p.handover].filter(Boolean).map(x => <p dir="auto" key={x}>{x}</p>)}
      <div className="acts"><button onClick={() => run(sb.from("listings").update({ approved: true }).eq("id", p.id).select("id").single(), "Approved")}>Approve</button>
        <button className="danger" onClick={() => ask(`Reject and delete "${p.title}"?`, () => sb.from("listings").delete().eq("id", p.id))}>Reject</button></div>
    </div>)}</>}

    {tab === "Notices" && <>{!notices.length && <p>No notices.</p>}{notices.map(n => <div className="box" key={n.id}>
      <b dir="auto">{n.title}</b><small>{[n.kind, n.owner_name, n.island, n.phone, n.event_date, new Date(n.created_at).toLocaleString()].filter(Boolean).join(" · ")}</small>{n.body && <p dir="auto">{n.body}</p>}
      <div className="acts"><button className="danger" onClick={() => ask(`Delete "${n.title}"?`, () => sb.from("notices").delete().eq("id", n.id))}>Delete</button>
        <button className="danger" onClick={() => ask(`Delete this notice and block ${n.owner_name}?`, () => removeAndBlock(n.id))}>Delete and block</button></div>
    </div>)}</>}

    {tab === "Donors" && <DonorAdmin />}

    {tab === "Stores" && <StoreAdmin onCount={setApplying} />}

    {tab === "Users" && <><ProAdmin users={users} onDone={load} /><HomemadeAdmin rows={makers} users={users} run={q => run(q, "Done")} /><input type="search" placeholder="Search name, contact or island" value={uq} onChange={e => setUq(e.target.value)} />
      {users.filter(u => `${u.name} ${u.contact} ${u.island}`.toLowerCase().includes(uq.toLowerCase())).map(u => <div className="box" key={u.id}>
        <b>{u.name}</b><small>{u.contact} · {u.island || "No island"} · Joined {new Date(u.joined).toLocaleDateString()} · {u.posts} posts · {u.blocked ? "Blocked" : "Active"} · {u.owner ? "Owner" : u.admin ? "Admin" : u.pro ? "Pro" : "Normal"}{makers.some(m => m.user_id === u.id && m.status === "approved") && " · 🧺 Homemade"}</small>
        <div className="acts"><button onClick={() => { setF({ q: "", status: "", island: "", category: "", owner: u.id }); setTab("Posts"); }}>Posts</button>
          {!u.admin && <button onClick={() => ask(u.pro ? `Make ${u.name} a normal user? Any store they have will close.` : `Make ${u.name} a Pro user? Their posts will skip approval.`, () => u.pro ? sb.from("pro_users").delete().eq("user_id", u.id) : sb.from("pro_users").insert({ user_id: u.id }))}>{u.pro ? "Remove Pro" : "Make Pro"}</button>}
          {(() => { const on = makers.some(m => m.user_id === u.id && m.status === "approved"); return <button onClick={() => ask(on ? `Remove the Homemade tag from ${u.name}? Their homemade posts will be hidden.` : `Give ${u.name} the Homemade tag? They can sell in the Homemade section.`, () => on ? sb.from("homemade_sellers").delete().eq("user_id", u.id) : sb.from("homemade_sellers").upsert({ user_id: u.id, status: "approved", reason: null }))}>{on ? "Remove Homemade" : "Give Homemade"}</button>; })()}
          {u.id !== uid && !u.owner && <>
            {(!u.admin || u.blocked) && <button onClick={() => ask(`${u.blocked ? "Unblock" : "Block"} ${u.name}?`, () => u.blocked ? sb.from("blocked").delete().eq("user_id", u.id) : sb.from("blocked").insert({ user_id: u.id }))}>{u.blocked ? "Unblock" : "Block"}</button>}
            {users.find(x => x.id === uid)?.owner && <button onClick={() => ask(`${u.admin ? "Remove admin from" : "Make admin:"} ${u.name}?`, () => u.admin ? sb.from("admins").delete().eq("user_id", u.id) : sb.from("admins").insert({ user_id: u.id }))}>{u.admin ? "Remove admin" : "Make admin"}</button>}</>}</div>
      </div>)}</>}

    {tab === "Posts" && <><input type="search" placeholder="Search titles" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
      {select(f.status, v => setF({ ...f, status: v }), "Any status", ["active","completed","hidden"])}
      {select(f.island, v => setF({ ...f, island: v }), "All islands", islands)}
      {select(f.category, v => setF({ ...f, category: v }), "All categories", CATS)}
      {f.owner && <button onClick={() => setF({ ...f, owner: "" })}>Show all users</button>}
      {posts.map(p => edit?.id === p.id ? <form className="box" key={p.id} onSubmit={e => { e.preventDefault();
          run(sb.from("listings").update({ title: edit.title, note: edit.note, title_alt: edit.title_alt || null, note_alt: edit.note_alt || null, category: edit.category, island: edit.island || null,
            hidden: edit.state === "hidden", ...(edit.state === "hidden" ? {} : { status: edit.state }) }).eq("id", p.id).select("id").single()); setEdit(undefined); }}>
          <input required maxLength={100} value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })} />
          <textarea maxLength={1000} placeholder="Description" value={edit.note || ""} onChange={e => setEdit({ ...edit, note: e.target.value })} />
          <input dir="auto" maxLength={100} placeholder="Title, other language" value={edit.title_alt || ""} onChange={e => setEdit({ ...edit, title_alt: e.target.value })} />
          <textarea dir="auto" maxLength={1000} placeholder="Description, other language" value={edit.note_alt || ""} onChange={e => setEdit({ ...edit, note_alt: e.target.value })} />
          <select value={edit.category} onChange={e => setEdit({ ...edit, category: e.target.value })}>{CATS.map(c => <option key={c}>{c}</option>)}</select>
          {select(edit.island || "", v => setEdit({ ...edit, island: v }), "No island", islands)}
          <select value={edit.state} onChange={e => setEdit({ ...edit, state: e.target.value })}>{[["open","Available"],["reserved","Unavailable"],["done","Completed"],["hidden","Hidden"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <div className="acts"><button>Save</button><button type="button" onClick={() => setEdit(undefined)}>Cancel</button></div>
        </form> : <div className="box" key={p.id}>{p.photos[0] && <img className="preview" src={p.photos[0]} alt="" />}
          <b>{p.title}</b><small>{p.category} · {p.island || "No island"} · {p.hidden ? "Hidden" : !p.approved ? "Waiting approval" : p.status}{p.anonymous && " · Anonymous"}</small>
          <div className="acts"><button onClick={() => setEdit({ ...p, state: p.hidden ? "hidden" : p.status })}>Edit</button>
            <button className="danger" onClick={() => ask(`Delete "${p.title}"?`, () => sb.from("listings").delete().eq("id", p.id))}>Delete</button></div>
        </div>)}</>}

    {tab === "Reports" && <>{!reports.length && <p>No reports.</p>}{reports.map(r => <div className="box" key={r.listing_id + r.reporter}>
      {r.photo && <img className="preview" src={r.photo} alt="" />}<b><Link href={`/listing/${r.listing_id}`}>{r.title}</Link></b><small>{r.note}</small>
      <p>{r.reason}</p><small>{r.by_name} · {new Date(r.created_at).toLocaleString()}</small>
      <div className="acts"><button onClick={() => run(sb.from("reports").delete().match({ listing_id: r.listing_id, reporter: r.reporter }), "Dismissed")}>Dismiss</button>
        <button className="danger" onClick={() => ask("Delete this post?", () => sb.rpc("admin_act", { l: r.listing_id, act: "remove" }))}>Delete post</button>
        <button className="danger" onClick={() => ask("Delete this post and block its owner?", () => sb.rpc("admin_act", { l: r.listing_id, act: "block" }))}>Delete and block</button></div>
    </div>)}</>}

    {tab === "Islands" && <><form className="acts" onSubmit={e => { e.preventDefault(); const n = name.trim(); if (!n || !atoll) return;
        run(sb.from("islands").insert({ name: atoll === "Male" ? n : `${atoll}. ${n}`, atoll })); setName(""); }}>
      <select required value={atoll} onChange={e => setAtoll(e.target.value)}><option value="">Atoll</option>{ATOLLS.map(a => <option key={a[0]} value={a[0]}>{a[1]}</option>)}</select>
      <input required maxLength={50} placeholder="New island name" value={name} onChange={e => setName(e.target.value)} /><button>Add island</button></form>
      <input type="search" placeholder="Search atoll or island" value={iq} onChange={e => setIq(e.target.value)} />
      {findIslands(isles, iq).map(g => <div key={g.code || g.name}><h2>{g.name}</h2>{g.islands.map(({ name: n }) => <div className="box" key={n}><b>{n}</b><div className="acts"><button onClick={() => renameIsland(n)}>Rename</button><button className="danger" onClick={() => removeIsland(n)}>Delete</button></div></div>)}</div>)}</>}

    {tab === "Branding & Home" && <>{image("logo_url", "Logo")}{slides()}
      <label><input type="checkbox" checked={s.home_banner_show ?? true} onChange={e => setS({ ...s, home_banner_show: e.target.checked })} />Show home banner</label>
      {FIELDS.map(([k, l]) => <label key={k}>{l}<input dir="auto" value={s[k] || ""} onChange={e => setS({ ...s, [k]: e.target.value })} /></label>)}
      <button onClick={() => saveSettings(s)}>Save</button></>}
  </div>;
}
