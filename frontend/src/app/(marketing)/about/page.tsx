import type { Metadata } from "next";
import { ContactForm } from "@/components/marketing/contact-form";
import { TreeRings } from "@/components/marketing/tree-rings";
import { aboutMilestones, aboutPrinciples, aboutTeam, agarwoodFacts } from "@/content/about";

export const metadata: Metadata = {
  title: "About AgarTrack | Rooted in the Long View",
  description: "Learn how AgarTrack brings field observations, tree histories, and QR records together for a clearer view of agarwood plantation progress."
};

export default function AboutPage() {
  return (
    <main className="about-page" id="main">
      <section aria-labelledby="about-title" className="about-hero">
        <div aria-hidden="true" className="about-hero-grid" />
        <div className="about-hero-copy">
          <p className="home-eyebrow"><span /> ABOUT AGARTRACK</p>
          <h1 id="about-title">Rooted in care.<br />Built for the <span>long view.</span></h1>
          <p>AgarTrack is a field-to-screen record for agarwood projects. We bring tree observations, photographs, and progress history together so people can follow what has been recorded—without confusing visibility with certainty.</p>
          <a className="about-text-link" href="#our-story">Explore our story <span aria-hidden="true">↓</span></a>
        </div>
        <TreeRings />
        <div aria-hidden="true" className="about-hero-coordinate">FIELD RECORD / LONG HORIZON</div>
      </section>

      <section aria-labelledby="story-title" className="about-story-section" id="our-story">
        <div className="about-section-intro">
          <p className="home-eyebrow"><span /> A STORY STILL GROWING</p>
          <h2 id="story-title">Built around<br /><span>what happens next.</span></h2>
          <p>AgarTrack is designed to make long-term field records easier to follow. These milestones are placeholders—not a published company history. Replace them with verified dates and details before launch.</p>
        </div>
        <ol className="about-timeline">
          {aboutMilestones.map((milestone) => (
            <li className="about-timeline-item" key={milestone.number}>
              <span className="about-timeline-index">{milestone.number}</span>
              <div>
                <p>{milestone.date} <span>· PLACEHOLDER</span></p>
                <h3>{milestone.title}</h3>
                <p className="about-timeline-description">{milestone.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="principles-title" className="about-principles-section">
        <div className="about-section-intro">
          <p className="home-eyebrow"><span /> OUR COMPASS</p>
          <h2 id="principles-title">A living system.<br /><span>Grounded principles.</span></h2>
        </div>
        <div className="about-principles-grid">
          <article className="about-principle-card about-mission-card">
            <span>WHY WE EXIST / 00</span>
            <h3>Mission</h3>
            <p>Make plantation progress easier to observe, understand, and discuss through useful field records and thoughtful technology.</p>
            <i aria-hidden="true">↗</i>
          </article>
          <article className="about-principle-card about-vision-card">
            <span>THE LONG VIEW / 01</span>
            <h3>Vision</h3>
            <p>A future where every tree has a traceable history—and every update is shared with the context it deserves.</p>
            <i aria-hidden="true">◎</i>
          </article>
          {aboutPrinciples.map((principle) => (
            <article className="about-principle-card about-value-card" key={principle.number}>
              <span>VALUE / {principle.number}</span>
              <h3>{principle.title}</h3>
              <p>{principle.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="agarwood-title" className="about-agarwood-section">
        <div className="about-section-intro">
          <p className="home-eyebrow"><span /> A TREE WITH A LONG STORY</p>
          <h2 id="agarwood-title">Understanding<br /><span>agarwood.</span></h2>
          <p>A little context for a complex crop. These are general descriptions, not forecasts or guarantees for any specific tree or project.</p>
        </div>
        <div className="about-facts-grid">
          {agarwoodFacts.map((fact, index) => (
            <article className="about-fact-card" key={fact.label}>
              <div className="about-fact-visual" aria-hidden="true">
                <span className="about-fact-number">0{index + 1}</span>
                <i className={`about-fact-mark about-fact-mark-${index + 1}`} />
              </div>
              <p>{fact.label}</p>
              <h3>{fact.title}</h3>
              <p className="about-fact-description">{fact.description}</p>
            </article>
          ))}
        </div>
        <p className="about-market-note">Agarwood and oud values vary substantially by species, grade, provenance, legality, and market conditions. No typical price or return is implied here.</p>
      </section>

      <section aria-labelledby="technology-title" className="about-technology-section">
        <div className="about-section-intro">
          <p className="home-eyebrow"><span /> FIELD DATA, MADE USEFUL</p>
          <h2 id="technology-title">From a field note<br /><span>to a clearer view.</span></h2>
          <p>The platform connects observations to the tree they describe—then presents the appropriate details to the right audience.</p>
        </div>
        <div aria-label="A field update becomes a private record and a limited public QR view" className="about-tech-flow">
          <article className="about-tech-node">
            <span>01 / FIELD</span>
            <i aria-hidden="true">⌖</i>
            <h3>Observe</h3>
            <p>Measurements, health notes, and dated photos from the field.</p>
          </article>
          <span aria-hidden="true" className="about-tech-connector">→</span>
          <article className="about-tech-node">
            <span>02 / RECORD</span>
            <i aria-hidden="true">▤</i>
            <h3>Organize</h3>
            <p>A history linked to a tree, plot, and authorized account.</p>
          </article>
          <span aria-hidden="true" className="about-tech-connector">→</span>
          <article className="about-tech-node">
            <span>03 / SHARE</span>
            <i aria-hidden="true">▦</i>
            <h3>Follow</h3>
            <p>Private investor views and a limited public QR record.</p>
          </article>
        </div>
        <p className="about-tech-footnote">Field records depend on the observations entered by the project team; AgarTrack does not independently verify every entry.</p>
      </section>

      <section aria-labelledby="team-title" className="about-team-section">
        <div className="about-section-intro">
          <p className="home-eyebrow"><span /> PEOPLE BEHIND THE RECORD</p>
          <h2 id="team-title">The team,<br /><span>in the field and beyond.</span></h2>
          <p>Team cards below are placeholders. Add verified names, current roles, approved photos, and consented biographies before publication.</p>
        </div>
        <div className="about-team-grid">
          {aboutTeam.map((member, index) => (
            <article className="about-team-card" key={member.role} tabIndex={0}>
              <div aria-hidden="true" className={`about-team-avatar about-team-avatar-${index + 1}`}><span>{member.initials}</span></div>
              <div className="about-team-copy">
                <span>{member.role} · PLACEHOLDER</span>
                <h3>{member.name}</h3>
                <p>{member.bio}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="stewardship-title" className="about-stewardship-section">
        <div className="about-stewardship-symbol" aria-hidden="true">
          <span /><span /><span /><i />
        </div>
        <div className="about-stewardship-copy">
          <p className="home-eyebrow"><span /> PLACE, PEOPLE, RESPONSIBILITY</p>
          <h2 id="stewardship-title">Growth is rooted<br /><span>in more than soil.</span></h2>
          <p>Responsible plantation practice is specific to its land and community. In the Philippines, conversations about local growers, land rights, biodiversity, and livelihoods should be grounded in project evidence—not broad promises.</p>
          <p>Aquilaria trade is subject to CITES requirements. <strong>Verify the exact species listing, permit obligations, and this wording with your legal team before publication or any transaction.</strong></p>
        </div>
      </section>

      <section aria-labelledby="contact-title" className="about-contact-section" id="contact">
        <div className="about-contact-intro">
          <p className="home-eyebrow"><span /> START A CONVERSATION</p>
          <h2 id="contact-title">Questions are<br /><span>part of the process.</span></h2>
          <p>Send a note to the AgarTrack team. We will use the details you provide to respond to this inquiry.</p>
          <p className="about-contact-note">This form is for general questions, not investment instructions or account support. Do not send passwords, payment details, or other sensitive information.</p>
        </div>
        <ContactForm />
      </section>
    </main>
  );
}
