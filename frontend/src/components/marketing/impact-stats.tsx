"use client";

import { useEffect, useRef, useState } from "react";
import type { PublicImpactStats } from "@/content/marketing";

type ImpactStatsProps = {
  stats: PublicImpactStats;
  isLive: boolean;
};

const labels: Array<{ key: keyof PublicImpactStats; label: string; suffix: string }> = [
  { key: "trees_monitored", label: "Trees monitored", suffix: "+" },
  { key: "plots", label: "Plantation plots", suffix: "" },
  { key: "investors", label: "Investors", suffix: "" },
  { key: "photos_recorded", label: "Photo records", suffix: "" }
];

export function ImpactStats({ stats, isLive }: ImpactStatsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [values, setValues] = useState<PublicImpactStats>({
    trees_monitored: 0,
    plots: 0,
    investors: 0,
    photos_recorded: 0
  });

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let startedAt = 0;
    const duration = reducedMotion ? 0 : 1100;

    const update = (timestamp: number) => {
      if (!startedAt) startedAt = timestamp;
      const progress = duration === 0 ? 1 : Math.min(1, (timestamp - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 4;
      setValues({
        trees_monitored: Math.round(stats.trees_monitored * eased),
        plots: Math.round(stats.plots * eased),
        investors: Math.round(stats.investors * eased),
        photos_recorded: Math.round(stats.photos_recorded * eased)
      });
      if (progress < 1) frame = window.requestAnimationFrame(update);
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      frame = window.requestAnimationFrame(update);
    }, { threshold: 0.25 });
    observer.observe(section);

    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [stats]);

  return (
    <section aria-labelledby="impact-title" className="home-impact-section" id="impact" ref={sectionRef}>
      <div className="home-section-heading">
        <p className="home-eyebrow"><span /> FIELD SIGNALS</p>
        <h2 id="impact-title">A living record,<br /><span>counted over time.</span></h2>
        <p className="home-section-intro">A few aggregate measures from the AgarTrack system. No investor-identifying information is included.</p>
      </div>
      <div aria-label="Public AgarTrack aggregate statistics" className="home-impact-grid">
        {labels.map(({ key, label, suffix }, index) => (
          <div className="home-impact-stat" key={key}>
            <span className="home-impact-index">0{index + 1}</span>
            <p>{label}</p>
            <strong aria-label={`${stats[key].toLocaleString()} ${label.toLowerCase()}`} aria-live="off">
              {values[key].toLocaleString()}{suffix}
            </strong>
          </div>
        ))}
      </div>
      <p className={`home-impact-source ${isLive ? "is-live" : ""}`}>
        <span aria-hidden="true" />{isLive ? "LIVE AGGREGATE COUNTS · REFRESHED PERIODICALLY" : "ILLUSTRATIVE DEMO VALUES · LIVE COUNTS TEMPORARILY UNAVAILABLE"}
      </p>
    </section>
  );
}
