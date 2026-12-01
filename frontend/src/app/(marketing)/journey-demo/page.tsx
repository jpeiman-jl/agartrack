import type { Metadata } from "next";
import Link from "next/link";
import { TreeJourney } from "@/components/marketing/tree-journey";

export const metadata: Metadata = {
  title: "The Agarwood Journey | AgarTrack",
  description: "Explore an illustrative, scroll-led journey from agarwood seedling to investor tree record."
};

export default function JourneyDemoPage() {
  return (
    <main id="main">
      <section className="journey-demo-intro">
        <div className="journey-demo-intro-grid" aria-hidden="true" />
        <div className="journey-demo-intro-content">
          <p className="journey-demo-kicker"><span /> AN INTERACTIVE FIELD STORY · 7 CHAPTERS</p>
          <h1>Time takes root.<br /><span>Every detail matters.</span></h1>
          <div className="journey-demo-intro-bottom">
            <p>Move through an illustrative agarwood journey—from a first seedling to a field record you can follow.</p>
            <span className="journey-scroll-invite"><i>↓</i> SCROLL TO EXPLORE</span>
          </div>
          <div aria-hidden="true" className="journey-demo-plus journey-demo-plus-one">+</div>
          <div aria-hidden="true" className="journey-demo-plus journey-demo-plus-two">+</div>
        </div>
      </section>
      <TreeJourney />
      <section className="journey-demo-end">
        <p className="journey-demo-kicker"><span /> FIELD TO SCREEN</p>
        <h2>A better view of what grows.</h2>
        <p>Explore how AgarTrack brings field measurements, photos, and tree histories into one clear place.</p>
        <div>
          <Link className="marketing-button" href="/about">How AgarTrack works <span aria-hidden="true">↗</span></Link>
          <Link className="journey-demo-login" href="/login">Investor login <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </main>
  );
}
