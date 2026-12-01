"use client";

import { useState } from "react";
import { sampleTestimonials } from "@/content/marketing";

export function TestimonialsCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const testimonial = sampleTestimonials[activeIndex];

  function move(direction: -1 | 1) {
    setActiveIndex((index) => (index + direction + sampleTestimonials.length) % sampleTestimonials.length);
  }

  return (
    <div aria-label="Sample testimonial carousel" className="home-testimonial-carousel">
      <div aria-live="polite" className="home-testimonial-slide">
        <span className="home-testimonial-mark" aria-hidden="true">“</span>
        <article aria-label={`Sample testimonial ${activeIndex + 1} of ${sampleTestimonials.length}`} aria-roledescription="slide">
          <p>{testimonial.quote}</p>
          <div className="home-testimonial-person">
            <span aria-hidden="true">{testimonial.name.slice(0, 1)}</span>
            <div><strong>{testimonial.name}</strong><small>{testimonial.role}</small></div>
          </div>
        </article>
      </div>
      <div className="home-testimonial-controls">
        <span>0{activeIndex + 1} <i>/</i> 0{sampleTestimonials.length}</span>
        <div>
          <button aria-label="Previous sample testimonial" onClick={() => move(-1)} type="button">←</button>
          <button aria-label="Next sample testimonial" onClick={() => move(1)} type="button">→</button>
        </div>
      </div>
    </div>
  );
}
