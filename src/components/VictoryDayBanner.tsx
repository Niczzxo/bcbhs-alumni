"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Reveal from "./Reveal";

/**
 * Victory Day (16 December) greeting banner for the homepage.
 * Appears exactly at midnight when 16 Dec 2026 begins (Asia/Dhaka)
 * and hides itself after the end of 17 Dec 2026.
 */
const SHOW_FROM = new Date("2026-12-16T00:00:00+06:00").getTime();
const SHOW_UNTIL = new Date("2026-12-17T23:59:59+06:00").getTime();

export default function VictoryDayBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const check = () => {
      const now = Date.now();
      setVisible(now >= SHOW_FROM && now <= SHOW_UNTIL);
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);

  if (!visible) return null;

  return (
    <section id="vijoy-dibosh" className="relative py-14 sm:py-20">
      <div className="mx-auto w-full px-5 sm:px-10 lg:px-[3vw]">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-gold/25 bg-ink-2/80 shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
            {/* soft gold glow behind the greeting */}
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl"
            />
            <div className="relative grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-12">
              <div className="mx-auto w-full max-w-[420px] overflow-hidden rounded-2xl border border-gold/30 shadow-[0_16px_50px_rgba(0,0,0,0.5)]">
                <Image
                  src="/images/vijoy-dibosh-2026.jpg"
                  alt="মহান বিজয় দিবস - BCBHS Alumni"
                  width={1080}
                  height={1080}
                  className="h-auto w-full"
                  priority={false}
                />
              </div>

              <div className="text-center lg:text-left">
                <p className="text-xs font-semibold uppercase tracking-[0.4em] text-gold">
                  16 December
                </p>
                <h2 className="font-display mt-4 text-4xl font-bold leading-tight text-ivory sm:text-5xl">
                  মহান <span className="text-gold-2">বিজয় দিবস</span>
                </h2>
                <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg lg:mx-0">
                  শ্রদ্ধা ও কৃতজ্ঞতায় স্মরণ করি সকল শহীদ মুক্তিযোদ্ধাকে, যাঁদের
                  আত্মত্যাগে আমরা পেয়েছি স্বাধীন বাংলাদেশ।
                </p>
                <p className="mt-4 text-base font-semibold text-ivory sm:text-lg">
                  BCBHS Alumni পরিবারের পক্ষ থেকে সবাইকে বিজয় দিবসের শুভেচ্ছা। ❤️💚
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
