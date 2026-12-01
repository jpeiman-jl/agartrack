"use client";

import { useEffect, useRef, useState } from "react";
import type Lenis from "lenis";
import { AgarwoodTree } from "@/components/marketing/agarwood-tree";

const chapters = [
  {
    year: "YEAR 00",
    title: "A beginning, measured in possibility.",
    eyebrow: "01 / SEEDLING",
    copy: "Every long cycle starts small. Aquilaria seedlings are established in a suitable site, with attention to soil, shade, and careful early watering.",
    stat: "~30–50 cm",
    statLabel: "illustrative height at planting"
  },
  {
    year: "YEAR 01—02",
    title: "Roots settle. The canopy finds its shape.",
    eyebrow: "02 / YOUNG TREE",
    copy: "Routine field care supports early growth. AgarTrack can bring periodic height, diameter, health, and photo updates together in one record.",
    stat: "~150 cm · ~2 cm",
    statLabel: "illustrative height · diameter"
  },
  {
    year: "YEAR 03—04",
    title: "Small changes become a visible pattern.",
    eyebrow: "03 / MATURING",
    copy: "Consistent measurements make a timeline useful: compare observations, review condition, and see how a tree changes across seasons.",
    stat: "Height + diameter",
    statLabel: "repeat field measurements"
  },
  {
    year: "YEAR 04—05",
    title: "An intervention, carefully recorded.",
    eyebrow: "04 / INOCULATION",
    copy: "Where appropriate, trained growers may inoculate a suitable tree. The date, method, and later observations belong in its history.",
    stat: "Method · date · follow-up",
    statLabel: "context matters"
  },
  {
    year: "AFTER INOCULATION",
    title: "Resin is a response—not a switch.",
    eyebrow: "05 / RESIN FORMATION",
    copy: "Agarwood resin develops through complex biological interactions. Its presence, distribution, and quality can vary; no single outcome is assured.",
    stat: "Natural variation",
    statLabel: "each tree follows its own path"
  },
  {
    year: "WHEN READY",
    title: "Value follows evidence, timing, and care.",
    eyebrow: "06 / HARVEST & VALUE",
    copy: "Harvest decisions depend on the tree, applicable rules, and market conditions. Any projection is an estimate, never a promise of returns.",
    stat: "No guaranteed returns",
    statLabel: "investments carry risk"
  },
  {
    year: "IN YOUR HANDS",
    title: "One scan opens a living record.",
    eyebrow: "07 / INVESTOR VIEW",
    copy: "A tree's QR page can bring its latest measurements, photos, and history into view—so updates are easier to follow from anywhere.",
    stat: "Field to dashboard",
    statLabel: "clear updates, tree by tree"
  }
];

const stickyHeaderOffset = 76;

export function TreeJourney() {
  const sectionRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => setReducedMotion(mediaQuery.matches);
    updateMotionPreference();
    mediaQuery.addEventListener("change", updateMotionPreference);
    return () => mediaQuery.removeEventListener("change", updateMotionPreference);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const scene = sceneRef.current;
    if (!section || !scene || reducedMotion) return;

    let cancelled = false;
    let disposeAnimation = () => {};
    const loadAnimation = async () => {
      const [{ default: Lenis }, { gsap }, { ScrollTrigger }] = await Promise.all([
        import("lenis"),
        import("gsap"),
        import("gsap/ScrollTrigger")
      ]);
      if (cancelled) return;

      gsap.registerPlugin(ScrollTrigger);
      const lenis = new Lenis({ autoRaf: false, smoothWheel: true });
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      scene.style.setProperty("--journey-progress", "0");
      scene.style.setProperty("--tree-trunk-offset", "1");
      scene.style.setProperty("--tree-resin-opacity", "0");

      const context = gsap.context(() => {
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.6,
            onUpdate: ({ progress }) => {
              setActiveIndex(Math.round(progress * (chapters.length - 1)));
            }
          }
        });
        timeline.to(scene, { "--journey-progress": 1, duration: 1, ease: "none" }, 0);
        timeline.to(scene, { "--tree-trunk-offset": 0, duration: 0.18, ease: "none" }, 0);
        timeline.to(scene, { "--tree-resin-opacity": 1, duration: 0.57, ease: "none" }, 0.43);
      }, section);
      ScrollTrigger.refresh();

      disposeAnimation = () => {
        context.revert();
        gsap.ticker.remove(raf);
        lenis.destroy();
        if (lenisRef.current === lenis) lenisRef.current = null;
      };
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void loadAnimation();
    }, { rootMargin: "160px" });
    observer.observe(section);

    return () => {
      cancelled = true;
      observer.disconnect();
      disposeAnimation();
    };
  }, [reducedMotion]);

  function navigateToChapter(index: number) {
    setActiveIndex(index);
    const section = sectionRef.current;
    if (!section) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      document.getElementById(`journey-chapter-${index}`)?.scrollIntoView({ behavior: "auto", block: "center" });
      return;
    }

    const scrollRange = section.offsetHeight - window.innerHeight;
    const target = window.scrollY + section.getBoundingClientRect().top + scrollRange * (index / (chapters.length - 1));
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { duration: 1.15 });
    } else {
      window.scrollTo({ top: target, behavior: "smooth" });
    }
  }

  return (
    <section
      aria-label="Agarwood growth journey"
      className="journey-scroll-track"
      id="tree-journey"
      ref={sectionRef}
      style={{ height: `calc(${chapters.length * 100}svh + ${stickyHeaderOffset}px)` }}
    >
      <div className="journey-sticky-scene" ref={sceneRef}>
        <div className="journey-scene-top">
          <span>AGARWOOD · A LONG VIEW</span>
          <span><i /> SCROLL TO EXPLORE</span>
        </div>
        <div className="journey-scene-grid">
          <div className="journey-illustration-column">
            <div className="journey-illustration-heading">
              <p>ONE TREE. MANY SEASONS.</p>
              <span>FIELD NOTES / 001</span>
            </div>
            <AgarwoodTree stage={activeIndex} />
          </div>

          <div className="journey-story-column">
            <nav aria-label="Growth journey chapters" className="journey-timeline">
              {chapters.map((chapter, index) => (
                <button
                  aria-current={activeIndex === index ? "step" : undefined}
                  aria-label={`Go to chapter ${index + 1}: ${chapter.year.toLowerCase()}, ${chapter.eyebrow.split(" / ")[1]}`}
                  className={activeIndex === index ? "is-active" : ""}
                  key={chapter.eyebrow}
                  onClick={() => navigateToChapter(index)}
                  type="button"
                >
                  <span className="journey-timeline-dot"><i /></span>
                  <span className="journey-timeline-label">{chapter.year}</span>
                </button>
              ))}
            </nav>

            <div className="journey-copy-stage">
              {chapters.map((chapter, index) => (
                <article
                  aria-hidden={!reducedMotion && activeIndex !== index}
                  className={`journey-chapter-copy ${activeIndex === index ? "is-active" : ""}`}
                  id={`journey-chapter-${index}`}
                  key={chapter.eyebrow}
                >
                  <p className="journey-chapter-eyebrow">{chapter.eyebrow}</p>
                  <h2>{chapter.title}</h2>
                  <p className="journey-chapter-description">{chapter.copy}</p>
                  <div className="journey-chapter-stat">
                    <span>{chapter.stat}</span>
                    <small>{chapter.statLabel}</small>
                  </div>
                </article>
              ))}
            </div>

            <div className="journey-scene-controls">
              <span>0{activeIndex + 1} <i>/</i> 07</span>
              <div><span style={{ width: `${((activeIndex + 1) / chapters.length) * 100}%` }} /></div>
              <span>{chapters[activeIndex].year}</span>
            </div>
            <p className="journey-risk-note">Illustrative information only. Growth timelines vary by species, site, and care.</p>
          </div>
        </div>
        <div aria-hidden="true" className="journey-scene-corner">AT / GROWTH SYSTEM</div>
      </div>
    </section>
  );
}
