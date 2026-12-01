import Image from "next/image";
import Link from "next/link";
import { homeFaqs, homeFeatures, homeSteps } from "@/content/marketing";
import { DemoQr } from "@/components/marketing/demo-qr";
import { TestimonialsCarousel } from "@/components/marketing/testimonials-carousel";
import type { PublicBlogPost } from "@/lib/blog-api";

const demoPlotToken = "62a102f5-eace-43ce-b28f-d7c6aa872553";

function getDemoPlotUrls() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
    ?? process.env.NEXT_PUBLIC_FRONTEND_URL
    ?? "http://localhost:3000";
  const path = `/t/${demoPlotToken}`;
  return { publicUrl: new URL(path, siteUrl).toString() };
}

export function HomeSections({ posts }: { posts: PublicBlogPost[] }) {
  const demo = getDemoPlotUrls();

  return (
    <>
      <section aria-labelledby="how-title" className="home-how-section" id="how-it-works">
        <div className="home-section-heading">
          <p className="home-eyebrow"><span /> THE LONG VIEW</p>
          <h2 id="how-title">From a first step<br /><span>to a field update.</span></h2>
          <p className="home-section-intro">A simple way to understand the process. Real projects and outcomes vary.</p>
        </div>
        <div className="home-steps-track">
          {homeSteps.map((step) => (
            <article className="home-step-card" key={step.number}>
              <span className="home-step-number">{step.number}</span>
              <p>{step.label}</p>
              <h3>{step.title}</h3>
              <span className="home-step-rule" aria-hidden="true" />
              <p className="home-step-description">{step.description}</p>
            </article>
          ))}
        </div>
        <p className="home-section-footnote">Information is illustrative and does not constitute an offer or a promise of investment performance.</p>
      </section>

      <section aria-labelledby="features-title" className="home-features-section" id="features">
        <div className="home-section-heading">
          <p className="home-eyebrow"><span /> MADE FOR THE LONG GROW</p>
          <h2 id="features-title">A clearer view<br /><span>of every tree.</span></h2>
        </div>
        <div className="home-feature-grid">
          {homeFeatures.map((feature) => (
            <article className={`home-feature-card ${feature.className}`} key={feature.number}>
              <div className="home-feature-card-top">
                <span>{feature.number} / SYSTEM</span>
                <span aria-hidden="true">{feature.icon}</span>
              </div>
              <div className="home-feature-art" aria-hidden="true">
                <span /><span /><span /><i />
              </div>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
              <span className="home-feature-arrow" aria-hidden="true">↗</span>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="qr-title" className="home-qr-section" id="qr-demo">
        <div className="home-qr-copy">
          <p className="home-eyebrow"><span /> ONE SCAN, A WIDER VIEW</p>
          <h2 id="qr-title">The field,<br /><span>closer to you.</span></h2>
          <p>Try a public demo plot. Scan the code or open its page to explore the kind of non-sensitive progress information a QR record can share.</p>
          <div className="home-qr-points">
            <span><i /> Latest available measurements</span>
            <span><i /> Plot and tree progress</span>
            <span><i /> No investor or financial details</span>
          </div>
          <p className="home-qr-disclaimer">Demo record from sample data. The page shows illustrative project information.</p>
        </div>
        <div className="home-qr-visual">
          <div className="home-qr-orbit home-qr-orbit-one" aria-hidden="true" />
          <div className="home-qr-orbit home-qr-orbit-two" aria-hidden="true" />
          <DemoQr publicUrl={demo.publicUrl} />
          <span className="home-qr-coordinate" aria-hidden="true">9°43&apos; N · BOHOL</span>
        </div>
      </section>

      <section aria-labelledby="trust-title" className="home-trust-section" id="trust">
        <div className="home-trust-heading">
          <p className="home-eyebrow"><span /> TRANSPARENCY IN PRACTICE</p>
          <h2 id="trust-title">Clear records.<br /><span>Careful claims.</span></h2>
          <p>Visibility can support better conversations; it cannot remove agricultural, operational, or market risk.</p>
        </div>
        <div className="home-trust-content">
          <div className="home-sample-disclaimer">SAMPLE TESTIMONIALS · PLACEHOLDER CONTENT · REPLACE WITH VERIFIED FEEDBACK</div>
          <TestimonialsCarousel />
          <div className="home-trust-badges" aria-label="Product capabilities, not certifications">
            <div><span aria-hidden="true">⌖</span><strong>Field observations</strong><small>Recorded over time</small></div>
            <div><span aria-hidden="true">▦</span><strong>Public QR pages</strong><small>Limited public details</small></div>
            <div><span aria-hidden="true">◈</span><strong>Private investor view</strong><small>Role-based access</small></div>
          </div>
          <p className="home-certification-note">Certification and compliance badges are intentionally omitted until independently verified.</p>
        </div>
      </section>

      <section aria-labelledby="journal-title" className="home-journal-section" id="latest-posts">
        <div className="home-journal-heading">
          <div className="home-section-heading">
            <p className="home-eyebrow"><span /> FIELD JOURNAL</p>
            <h2 id="journal-title">Notes for<br /><span>the long view.</span></h2>
          </div>
          <p>Explore cultivation notes, tree-care context, and grounded perspectives on plantation investing.</p>
        </div>
        <div className="home-blog-grid">
          {posts.slice(0, 3).map((post, index) => (
            <article className="home-blog-card" key={post.id}>
              <Link aria-label={`Read ${post.title}`} className="home-blog-art" href={`/blog/${post.slug}`}>
                {post.cover_image_url ? <Image alt="" fill sizes="(max-width: 760px) 100vw, 33vw" src={post.cover_image_url} /> : <i aria-hidden="true" />}
                <span>0{index + 1}</span>
              </Link>
              <div className="home-blog-copy">
                <div><span>{post.tags[0] ?? "FIELD NOTES"}</span><small>{post.reading_time_minutes} min read</small></div>
                <h3><Link href={`/blog/${post.slug}`}>{post.title}</Link></h3>
                <p>{post.excerpt}</p>
                <Link className="home-blog-preview" href={`/blog/${post.slug}`}>READ ARTICLE ↗</Link>
              </div>
            </article>
          ))}
          {posts.length === 0 && (
            <div className="home-journal-unavailable">
              <p>Published journal posts will appear here.</p>
              <Link href="/blog">Visit the journal <span aria-hidden="true">↗</span></Link>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="faq-title" className="home-faq-section" id="faq">
        <div className="home-faq-heading">
          <p className="home-eyebrow"><span /> GOOD QUESTIONS</p>
          <h2 id="faq-title">Before you<br /><span>take the long view.</span></h2>
          <p>Understand how monitoring works—and what it can’t promise.</p>
        </div>
        <div className="home-faq-list">
          {homeFaqs.map((faq, index) => (
            <details className="home-faq-item" key={faq.question}>
              <summary><span>0{index + 1}</span>{faq.question}<i aria-hidden="true">+</i></summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="home-cta-title" className="home-final-cta" id="get-started">
        <div aria-hidden="true" className="home-final-glow" />
        <div className="home-final-content">
          <p className="home-eyebrow"><span /> STAY CLOSE TO WHAT GROWS</p>
          <h2 id="home-cta-title">A better view<br /><span>starts here.</span></h2>
          <p>Explore the field story, or sign in to follow the trees assigned to your account.</p>
          <div>
            <Link className="marketing-button" href="/journey-demo">Explore the journey <span aria-hidden="true">↗</span></Link>
            <Link className="home-final-login" href="/login">Investor login <span aria-hidden="true">↗</span></Link>
          </div>
          <small>Investments carry risk. Growth projections are estimates and are not guarantees.</small>
        </div>
      </section>
    </>
  );
}
