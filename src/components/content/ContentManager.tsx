"use client";

import { useEffect, useRef, useState } from "react";
import { compressImageToDataURL } from "@/lib/image";
import { useContent } from "@/lib/content-context";
import { useAuth } from "@/lib/auth-context";
import { inputCls, labelCls } from "@/components/auth/ui";
import type {
  AnnouncementItem,
  BannerItem,
  CommitteeSeat,
  GalleryPhoto,
  PortalEvent,
} from "@/lib/types";

export type ContentKind = "events" | "gallery" | "committee" | "announcements" | "banners";

/* Each manager kind is guarded by its own permission: staff work
   ONLY on what the super admin granted them (owner's rule,
   2026-10-23). The Firestore rules enforce the same boundary. */
const KIND_PERM: Record<ContentKind, string> = {
  events: "manage_events",
  gallery: "manage_gallery",
  announcements: "post_announcements",
  banners: "manage_banners",
  committee: "manage_committee",
};

const KIND_META: Record<ContentKind, { title: string; blurb: string; addLabel: string }> = {
  events: {
    title: "Events",
    blurb: "Reunions, workshops, drives, upcoming and past.",
    addLabel: "Add event",
  },
  gallery: {
    title: "Gallery",
    blurb: "Photos of campus life, reunions and memories.",
    addLabel: "Add photo",
  },
  committee: {
    title: "Committee",
    blurb: "Leadership seats, who holds which position.",
    addLabel: "Add seat",
  },
  announcements: {
    title: "Announcements",
    blurb: "Notices published to all members.",
    addLabel: "Add announcement",
  },
  banners: {
    title: "Banners",
    blurb: "Homepage occasion banners, shown only between the dates you set.",
    addLabel: "Add banner",
  },
};

const btnDanger =
  "rounded-full border border-red-400/40 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-red-300 hover:bg-red-500/10";
const btnEdit =
  "rounded-full border border-ivory/15 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-muted hover:border-gold/40 hover:text-gold-2";
const btnPrimary =
  "rounded-full bg-gradient-to-r from-gold-deep via-gold to-gold-deep px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-ink disabled:opacity-60";

/** Today as "YYYY-MM-DD" in Asia/Dhaka (banner / announcement windows). */
function dhakaToday(at: Date = new Date()): string {
  return at.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

/** "2026-12-16" -> "16 Dec 2026" */
function formatDay(isoDay: string): string {
  const d = new Date(`${isoDay}T00:00:00+06:00`);
  return Number.isNaN(d.getTime())
    ? isoDay
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      });
}

function bannerStatus(b: BannerItem, today: string): "live" | "scheduled" | "ended" {
  if (today < b.showFrom) return "scheduled";
  if (today > b.showUntil) return "ended";
  return "live";
}

function PhotoPicker({
  value,
  onChange,
  maxDim,
  quality,
}: {
  value: string;
  onChange: (v: string) => void;
  maxDim: number;
  quality: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErr("Please choose an image file.");
      return;
    }
    setBusy(true);
    try {
      onChange(await compressImageToDataURL(file, maxDim, quality));
      setErr("");
    } catch {
      setErr("Could not process that image.");
    }
    setBusy(false);
  }

  return (
    <div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={onFile} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy}
        className="flex w-full items-center gap-4 rounded-xl border border-dashed border-ivory/20 bg-ink px-4 py-3 text-left transition-colors hover:border-gold/50 disabled:opacity-60"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="preview" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-gold/50" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-ink-3 text-xl text-gold-2">🖼️</span>
        )}
        <span className="text-xs text-muted">
          {busy ? "Processing…" : value ? <>Photo set ✓, <span className="text-gold-2 underline">tap to change</span></> : "Tap to upload a photo"}
        </span>
      </button>
      {err && <p className="mt-2 text-xs text-red-300">{err}</p>}
    </div>
  );
}

/* ------------------------------- forms -------------------------------- */

/** How many pictures one event may carry (kept modest: the pictures
    live inside the event document as data URLs). */
const MAX_EVENT_IMAGES = 5;

function EventForm({ initial, onDone }: { initial?: PortalEvent; onDone: () => void }) {
  const { addEvent, updateEvent } = useContent();
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [imgErr, setImgErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [f, setF] = useState({
    title: initial?.title ?? "",
    date: initial?.date ?? "",
    venue: initial?.venue ?? "",
    description: initial?.description ?? "",
    upcoming: initial?.upcoming ?? true,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])].filter((x) => x.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return;
    setImgBusy(true);
    try {
      const room = MAX_EVENT_IMAGES - images.length;
      const added: string[] = [];
      for (const file of files.slice(0, room)) {
        added.push(await compressImageToDataURL(file, 900, 0.72));
      }
      setImages((p) => [...p, ...added]);
      setImgErr(files.length > room ? `Only ${MAX_EVENT_IMAGES} pictures per event, the rest were skipped.` : "");
    } catch {
      setImgErr("Could not process one of those images.");
    }
    setImgBusy(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.title.trim() || !f.date) return;
    setBusy(true);
    const payload = { ...f, images };
    if (initial) await updateEvent(initial.id, payload);
    else await addEvent(payload);
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className={labelCls}>Title *</label><input className={inputCls} value={f.title} onChange={set("title")} placeholder="Grand Reunion 2026" /></div>
      <div><label className={labelCls}>Date *</label><input type="date" className={inputCls} value={f.date} onChange={set("date")} /></div>
      <div><label className={labelCls}>Venue</label><input className={inputCls} value={f.venue} onChange={set("venue")} placeholder="BCBHS School Field" /></div>
      <div className="sm:col-span-2"><label className={labelCls}>Description</label><textarea className={inputCls} rows={3} value={f.description} onChange={set("description")} /></div>
      <div className="sm:col-span-2">
        <label className={labelCls}>Event pictures (up to {MAX_EVENT_IMAGES})</label>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
        {images.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-3">
            {images.map((src, i) => (
              <span key={i} className="group relative block h-20 w-20 overflow-hidden rounded-xl ring-1 ring-gold/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Event picture ${i + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setImages((p) => p.filter((_, j) => j !== i))}
                  aria-label={`Remove picture ${i + 1}`}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-[11px] font-bold text-white transition-colors hover:bg-red-600"
                >
                  ×
                </button>
                {i === 0 && (
                  <span className="absolute bottom-0 inset-x-0 bg-black/60 py-0.5 text-center text-[9px] font-bold uppercase tracking-wider text-gold-2">Cover</span>
                )}
              </span>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={imgBusy || images.length >= MAX_EVENT_IMAGES}
          className="flex w-full items-center gap-4 rounded-xl border border-dashed border-ivory/20 bg-ink px-4 py-3 text-left transition-colors hover:border-gold/50 disabled:opacity-60"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-ink-3 text-xl text-gold-2">🖼️</span>
          <span className="text-xs text-muted">
            {imgBusy
              ? "Processing…"
              : images.length >= MAX_EVENT_IMAGES
                ? `Maximum ${MAX_EVENT_IMAGES} pictures added`
                : images.length
                  ? <>Add more pictures, <span className="text-gold-2 underline">tap to choose</span> ({images.length}/{MAX_EVENT_IMAGES})</>
                  : "Tap to upload pictures, you can choose several at once"}
          </span>
        </button>
        {imgErr && <p className="mt-2 text-xs text-red-300">{imgErr}</p>}
      </div>
      <label className="flex cursor-pointer items-center gap-3 sm:col-span-2">
        <input type="checkbox" checked={f.upcoming} onChange={() => setF((p) => ({ ...p, upcoming: !p.upcoming }))} className="h-4 w-4 accent-[#d4a94e]" />
        <span className="text-sm text-ivory/90">Upcoming event</span>
      </label>
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : initial ? "Save changes" : "Add event"}</button>
        <button type="button" onClick={onDone} className={btnEdit}>Cancel</button>
      </div>
    </form>
  );
}

function GalleryForm({ initial, onDone }: { initial?: GalleryPhoto; onDone: () => void }) {
  /* Adding supports picking many photos at once (owner's rule,
     2026-10-23, same as events); editing stays a single-photo form. */
  return initial ? (
    <GalleryEditForm initial={initial} onDone={onDone} />
  ) : (
    <GalleryAddForm onDone={onDone} />
  );
}

function GalleryEditForm({ initial, onDone }: { initial: GalleryPhoto; onDone: () => void }) {
  const { updatePhoto } = useContent();
  const [busy, setBusy] = useState(false);
  const [src, setSrc] = useState(initial.src ?? "");
  const [caption, setCaption] = useState(initial.caption ?? "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!src || !caption.trim()) return;
    setBusy(true);
    await updatePhoto(initial.id, { src, caption });
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div><label className={labelCls}>Photo *</label><PhotoPicker value={src} onChange={setSrc} maxDim={1024} quality={0.8} /></div>
      <div><label className={labelCls}>Caption *</label><input className={inputCls} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Reunion 2024, grand gathering" /></div>
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : "Save changes"}</button>
        <button type="button" onClick={onDone} className={btnEdit}>Cancel</button>
      </div>
    </form>
  );
}

/** How many photos one gallery upload batch may carry. */
const MAX_GALLERY_BATCH = 10;

function GalleryAddForm({ onDone }: { onDone: () => void }) {
  const { addPhoto } = useContent();
  const [busy, setBusy] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [imgErr, setImgErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [srcs, setSrcs] = useState<string[]>([]);
  const [caption, setCaption] = useState("");

  async function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])].filter((x) => x.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return;
    setImgBusy(true);
    try {
      const room = MAX_GALLERY_BATCH - srcs.length;
      const added: string[] = [];
      for (const file of files.slice(0, room)) {
        added.push(await compressImageToDataURL(file, 1024, 0.8));
      }
      setSrcs((p) => [...p, ...added]);
      setImgErr(files.length > room ? `Up to ${MAX_GALLERY_BATCH} photos per batch, the rest were skipped. Add the remaining ones in another batch.` : "");
    } catch {
      setImgErr("Could not process one of those images.");
    }
    setImgBusy(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!srcs.length || !caption.trim()) return;
    setBusy(true);
    for (const src of srcs) {
      await addPhoto({ src, caption: caption.trim() });
    }
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div>
        <label className={labelCls}>Photos * (up to {MAX_GALLERY_BATCH} at once)</label>
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
        {srcs.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-3">
            {srcs.map((src, i) => (
              <span key={i} className="relative block h-20 w-20 overflow-hidden rounded-xl ring-1 ring-gold/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Selected photo ${i + 1}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setSrcs((p) => p.filter((_, j) => j !== i))}
                  aria-label={`Remove photo ${i + 1}`}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-[11px] font-bold text-white transition-colors hover:bg-red-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={imgBusy || srcs.length >= MAX_GALLERY_BATCH}
          className="flex w-full items-center gap-4 rounded-xl border border-dashed border-ivory/20 bg-ink px-4 py-3 text-left transition-colors hover:border-gold/50 disabled:opacity-60"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-ink-3 text-xl text-gold-2">🖼️</span>
          <span className="text-xs text-muted">
            {imgBusy
              ? "Processing…"
              : srcs.length >= MAX_GALLERY_BATCH
                ? `Maximum ${MAX_GALLERY_BATCH} photos in this batch`
                : srcs.length
                  ? <>Add more photos, <span className="text-gold-2 underline">tap to choose</span> ({srcs.length}/{MAX_GALLERY_BATCH})</>
                  : "Tap to upload photos, you can choose several at once"}
          </span>
        </button>
        {imgErr && <p className="mt-2 text-xs text-red-300">{imgErr}</p>}
      </div>
      <div><label className={labelCls}>Caption * (same caption for all photos in this batch)</label><input className={inputCls} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Reunion 2024, grand gathering" /></div>
      <div className="flex gap-3">
        <button type="submit" disabled={busy || !srcs.length} className={btnPrimary}>{busy ? "Adding…" : `Add ${srcs.length || ""} photo${srcs.length === 1 ? "" : "s"}`}</button>
        <button type="button" onClick={onDone} className={btnEdit}>Cancel</button>
      </div>
    </form>
  );
}

function CommitteeForm({ initial, onDone }: { initial?: CommitteeSeat; onDone: () => void }) {
  const { addSeat, updateSeat } = useContent();
  const [busy, setBusy] = useState(false);
  const [photoURL, setPhotoURL] = useState(initial?.photoURL ?? "");
  const [f, setF] = useState({
    role: initial?.role ?? "",
    name: initial?.name ?? "",
    batch: initial?.batch ?? "",
    note: initial?.note ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.role.trim() || !f.name.trim()) return;
    setBusy(true);
    const data = { ...f, photoURL: photoURL || undefined };
    if (initial) await updateSeat(initial.id, data);
    else await addSeat(data);
    setBusy(false);
    onDone();
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div><label className={labelCls}>Position *</label><input className={inputCls} value={f.role} onChange={set("role")} placeholder="President" /></div>
      <div><label className={labelCls}>Name *</label><input className={inputCls} value={f.name} onChange={set("name")} placeholder="Full name" /></div>
      <div><label className={labelCls}>Batch</label><input className={inputCls} value={f.batch} onChange={set("batch")} placeholder="2015" /></div>
      <div><label className={labelCls}>Photo</label><PhotoPicker value={photoURL} onChange={setPhotoURL} maxDim={512} quality={0.78} /></div>
      <div className="sm:col-span-2"><label className={labelCls}>Note</label><textarea className={inputCls} rows={2} value={f.note} onChange={set("note")} placeholder="What this seat is responsible for…" /></div>
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : initial ? "Save changes" : "Add seat"}</button>
        <button type="button" onClick={onDone} className={btnEdit}>Cancel</button>
      </div>
    </form>
  );
}

function AnnouncementForm({ initial, onDone }: { initial?: AnnouncementItem; onDone: () => void }) {
  const { addAnnouncement, updateAnnouncement } = useContent();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  /* Owner, 2026-12-16: how long the announcement stays. Empty = forever. */
  const [expiresAt, setExpiresAt] = useState(initial?.expiresAt ?? "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setBusy(true);
    setErr("");
    const payload = { title, body, expiresAt: expiresAt || null };
    try {
      if (initial) await updateAnnouncement(initial.id, payload);
      else await addAnnouncement(payload);
      onDone();
    } catch {
      setErr("Could not save the announcement. Please try again.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <div><label className={labelCls}>Title *</label><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title" /></div>
      <div><label className={labelCls}>Body *</label><textarea className={inputCls} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write the announcement…" /></div>
      <div>
        <label className={labelCls}>Show until (optional)</label>
        <input type="date" className={inputCls} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        <p className="mt-1.5 text-xs text-muted">
          How long this announcement stays on the homepage. After this date it hides
          itself automatically. Leave empty to keep it forever.
        </p>
      </div>
      {err && <p className="text-xs text-red-300">{err}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={busy} className={btnPrimary}>{busy ? "Saving…" : initial ? "Save changes" : "Publish"}</button>
        <button type="button" onClick={onDone} className={btnEdit}>Cancel</button>
      </div>
    </form>
  );
}

/* Homepage occasion banner (owner, 2026-12-16): image + greeting text,
   shown on the homepage only between the two dates (inclusive). */
function BannerForm({ initial, onDone }: { initial?: BannerItem; onDone: () => void }) {
  const { addBanner, updateBanner } = useContent();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [image, setImage] = useState(initial?.image ?? "");
  const [f, setF] = useState({
    eyebrow: initial?.eyebrow ?? "",
    title: initial?.title ?? "",
    body: initial?.body ?? "",
    showFrom: initial?.showFrom ?? dhakaToday(),
    showUntil:
      initial?.showUntil ?? dhakaToday(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!image || !f.title.trim() || !f.showFrom || !f.showUntil) return;
    if (f.showUntil < f.showFrom) {
      setErr("The end date can't be before the start date.");
      return;
    }
    setBusy(true);
    setErr("");
    const payload = {
      image,
      eyebrow: f.eyebrow.trim(),
      title: f.title.trim(),
      body: f.body.trim(),
      showFrom: f.showFrom,
      showUntil: f.showUntil,
    };
    try {
      if (initial) await updateBanner(initial.id, payload);
      else await addBanner(payload);
      onDone();
    } catch {
      setErr(
        "Could not save the banner. Please try again. (First banner ever? The Firestore rules update may still be pending.)",
      );
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className={labelCls}>Banner image *</label><PhotoPicker value={image} onChange={setImage} maxDim={1080} quality={0.8} /></div>
      <div><label className={labelCls}>Small line above title</label><input className={inputCls} value={f.eyebrow} onChange={set("eyebrow")} placeholder="16 December" /></div>
      <div><label className={labelCls}>Title *</label><input className={inputCls} value={f.title} onChange={set("title")} placeholder="মহান বিজয় দিবস" /></div>
      <div className="sm:col-span-2"><label className={labelCls}>Greeting text</label><textarea className={inputCls} rows={3} value={f.body} onChange={set("body")} placeholder="BCBHS Alumni পরিবারের পক্ষ থেকে সবাইকে শুভেচ্ছা।" /></div>
      <div>
        <label className={labelCls}>Show from *</label>
        <input type="date" className={inputCls} value={f.showFrom} onChange={set("showFrom")} />
        <p className="mt-1.5 text-xs text-muted">Appears on the homepage at midnight starting this date.</p>
      </div>
      <div>
        <label className={labelCls}>Show until *</label>
        <input type="date" className={inputCls} value={f.showUntil} onChange={set("showUntil")} />
        <p className="mt-1.5 text-xs text-muted">Last day on the homepage, then it removes itself.</p>
      </div>
      {err && <p className="text-xs text-red-300 sm:col-span-2">{err}</p>}
      <div className="flex gap-3 sm:col-span-2">
        <button type="submit" disabled={busy || !image} className={btnPrimary}>{busy ? "Saving…" : initial ? "Save changes" : "Add banner"}</button>
        <button type="button" onClick={onDone} className={btnEdit}>Cancel</button>
      </div>
    </form>
  );
}

/* ------------------------------ manager ------------------------------- */

export default function ContentManager({ kind }: { kind: ContentKind }) {
  const meta = KIND_META[kind];
  const { hasPermission } = useAuth();
  const {
    events, gallery, committee, announcements, banners, loading,
    removeEvent, removePhoto, removeSeat, removeAnnouncement, removeBanner,
  } = useContent();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  /* Dhaka today for banner/announcement status, read after mount. */
  const [today, setToday] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client clock read
    setToday(dhakaToday());
  }, []);

  const items =
    kind === "events" ? events
    : kind === "gallery" ? gallery
    : kind === "committee" ? committee
    : kind === "banners" ? [...banners].sort((a, b) => b.showFrom.localeCompare(a.showFrom))
    : announcements;

  const remove =
    kind === "events" ? removeEvent
    : kind === "gallery" ? removePhoto
    : kind === "committee" ? removeSeat
    : kind === "banners" ? removeBanner
    : removeAnnouncement;

  const labelOf = (it: { id: string }): string => {
    if (kind === "events") return (it as PortalEvent).title;
    if (kind === "gallery") return (it as GalleryPhoto).caption;
    if (kind === "committee") {
      const s = it as CommitteeSeat;
      return `${s.role}, ${s.name}`;
    }
    if (kind === "banners") return (it as BannerItem).title;
    return (it as AnnouncementItem).title;
  };

  /* Date-window line under the title (banners + announcements). */
  const metaOf = (it: { id: string }): React.ReactNode => {
    if (!today) return null;
    if (kind === "banners") {
      const b = it as BannerItem;
      const status = bannerStatus(b, today);
      return (
        <>
          <span
            className={
              status === "live"
                ? "mr-2 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink"
                : "mr-2 rounded-full border border-ivory/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted"
            }
          >
            {status === "live" ? "Live now" : status === "scheduled" ? "Scheduled" : "Ended"}
          </span>
          {formatDay(b.showFrom)} to {formatDay(b.showUntil)}
        </>
      );
    }
    if (kind === "announcements") {
      const a = it as AnnouncementItem;
      if (!a.expiresAt) return null;
      return today > a.expiresAt
        ? `Ended ${formatDay(a.expiresAt)}, hidden from the homepage`
        : `Shows until ${formatDay(a.expiresAt)}`;
    }
    return null;
  };

  const editingItem = editingId ? items.find((it) => it.id === editingId) ?? null : null;

  /* Permission gate (owner's rule, 2026-10-23): without the grant for
     this kind, the manager is a lock note, not a read-only peek. */
  if (!hasPermission(KIND_PERM[kind])) {
    return (
      <div className="rounded-3xl border border-ivory/10 bg-ink-2 p-6 sm:p-8">
        <h3 className="font-display text-xl font-bold text-ivory">{meta.title}</h3>
        <p className="mt-3 rounded-2xl border border-gold/25 bg-gold/5 px-4 py-3 text-sm text-gold-2">
          🔒 The super admin has not given you access to {meta.title} yet. Staff can only
          work on the sections the super admin grants them.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-ivory/10 bg-ink-2 p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-bold text-ivory">{meta.title}</h3>
          <p className="mt-1 text-xs text-muted">{meta.blurb} · {items.length} item{items.length === 1 ? "" : "s"}</p>
        </div>
        {!adding && !editingId && (
          <button onClick={() => setAdding(true)} className={btnPrimary}>
            + {meta.addLabel}
          </button>
        )}
      </div>

      {(adding || editingItem) && (
        <div className="mt-6 rounded-2xl border border-gold/25 bg-ink p-5 sm:p-6">
          {kind === "events" && (
            <EventForm initial={editingItem as PortalEvent | undefined} onDone={() => { setAdding(false); setEditingId(null); }} />
          )}
          {kind === "gallery" && (
            <GalleryForm initial={editingItem as GalleryPhoto | undefined} onDone={() => { setAdding(false); setEditingId(null); }} />
          )}
          {kind === "committee" && (
            <CommitteeForm initial={editingItem as CommitteeSeat | undefined} onDone={() => { setAdding(false); setEditingId(null); }} />
          )}
          {kind === "announcements" && (
            <AnnouncementForm initial={editingItem as AnnouncementItem | undefined} onDone={() => { setAdding(false); setEditingId(null); }} />
          )}
          {kind === "banners" && (
            <BannerForm initial={editingItem as BannerItem | undefined} onDone={() => { setAdding(false); setEditingId(null); }} />
          )}
        </div>
      )}

      <div className="mt-6 space-y-3">
        {items.length === 0 && !adding && (
          <p className="rounded-2xl border border-dashed border-ivory/15 p-6 text-center text-sm text-muted">
            {loading ? "Loading…" : "Nothing here yet, add the first one."}
          </p>
        )}
        {items.map((it) => (
          <div key={it.id} className="flex items-center gap-4 rounded-2xl border border-ivory/10 bg-ink px-4 py-3">
            {kind === "gallery" && (it as GalleryPhoto).src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(it as GalleryPhoto).src} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : kind === "banners" && (it as BannerItem).image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(it as BannerItem).image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : kind === "committee" && (it as CommitteeSeat).photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={(it as CommitteeSeat).photoURL} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ivory/90">{labelOf(it)}</p>
              {metaOf(it) && <p className="mt-1 text-xs text-muted">{metaOf(it)}</p>}
            </div>
            <button onClick={() => { setAdding(false); setEditingId(it.id); }} className={btnEdit}>Edit</button>
            <button
              onClick={() => { if (window.confirm(`Delete "${labelOf(it)}"?`)) remove(it.id); }}
              className={btnDanger}
            >
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
