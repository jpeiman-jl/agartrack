"use client";

import { useEffect, useRef, useState } from "react";

const rings = [
  { radius: 78, length: 490 },
  { radius: 65, length: 408 },
  { radius: 52, length: 327 },
  { radius: 39, length: 245 },
  { radius: 26, length: 164 }
];

export function TreeRings() {
  const graphicRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const graphic = graphicRef.current;
    if (!graphic) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setIsVisible(true);
      observer.disconnect();
    }, { threshold: 0.3 });
    observer.observe(graphic);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      aria-label="Illustration of annual tree rings, with each ring representing another season of growth"
      className={`about-rings ${isVisible ? "is-visible" : ""}`}
      ref={graphicRef}
      role="img"
    >
      <svg aria-hidden="true" fill="none" viewBox="0 0 200 200">
        <circle className="about-rings-orbit" cx="100" cy="100" r="94" />
        {rings.map((ring, index) => (
          <circle
            className={`about-rings-layer about-rings-layer-${index + 1}`}
            cx="100"
            cy="100"
            key={ring.radius}
            r={ring.radius}
            strokeDasharray={ring.length}
            strokeDashoffset={ring.length}
          />
        ))}
        <path className="about-rings-trunk" d="M100 144V79m0 29c-19 0-30-10-30-25 17 0 28 8 30 25Zm0-17c0-18 12-29 30-29 0 17-11 27-30 29Z" />
        <circle className="about-rings-core" cx="100" cy="100" r="5" />
      </svg>
      <span>GROWTH, RECORDED OVER TIME</span>
    </div>
  );
}
