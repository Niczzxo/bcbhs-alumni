"use client";

import { useEffect, useState } from "react";
import Reveal from "./Reveal";
import { useContent } from "@/lib/content-context";
import type { BannerItem } from "@/lib/types";

/**
 * Homepage occasion banners (owner, 2026-12-16), managed from the
 * dashboard Banners section. Each banner shows only between its
 * showFrom and showUntil Dhaka days (inclusive), then removes itself,
 * so occasions never need a code change again.
 */
function dhakaToday(at: Date): string {
  return at.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

function BannerCard({ banner }: { banner: BannerItem }) {
  return (
    <Reveal>
      <div className="relative overflow-hidden rounded-3xl border border-gold/25 bg-ink-2/80 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        {/* soft gold glow behind the greeting */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl"
        />
        <div className="relative grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-12">
          <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-gold/30 shadow-[0_16px_50px_rgba(0,0,0,0.5)]">
            {/* data URL uploaded from the dashboard, natural aspect kept */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={banner.image} alt={banner.title} className="h-auto w-full" />
          </div>

          <div className="text-center lg:text-left">
            {banner.eyebrow && (
              <p className="text-xs font-semibold uppercase tracking-[0.4em] text-gold">
                {banner.eyebrow}
              </p>
            )}
            <h2 className="font-display mt-4 text-4xl font-bold leading-tight text-ivory sm:text-5xl">
              {banner.title}
            </h2>
            {banner.body && (
              <p className="mx-auto mt-5 max-w-xl whitespace-pre-line text-base leading-relaxed text-muted sm:text-lg lg:mx-0">
                {banner.body}
              </p>
            )}
          </div>
        </div>
      </div>
    </Reveal>
  );
}

export default function HomeBanners() {
  const { banners } = useContent();
  /* Dhaka today, read on the client after mount (Cache Components
     forbids clock reads during prerender) and re-checked so a banner
     appears at midnight without a refresh. */
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const check = () => setToday(dhakaToday(new Date()));
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);

  if (today === null) return null;
  const active = banners
    .filter((b) => b.showFrom <= today && today <= b.showUntil)
    .sort(
      (a, b) =>
        a.showFrom.localeCompare(b.showFrom) ||
        a.createdAt.localeCompare(b.createdAt),
    );
  if (active.length === 0) return null;

  return (
    <section id="banners" className="relative py-14 sm:py-20">
      <div className="mx-auto w-full space-y-8 px-5 sm:px-10 lg:px-[3vw]">
        {active.map((b) => (
          <BannerCard key={b.id} banner={b} />
        ))}
      </div>
    </section>
  );
}
