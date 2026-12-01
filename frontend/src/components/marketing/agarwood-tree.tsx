"use client";

import { useState } from "react";

const hotspots = [
  {
    id: "canopy",
    label: "Leaves",
    detail: "Canopy health is one visible clue in a tree's wider field record.",
    left: "60%",
    top: "21%"
  },
  {
    id: "trunk",
    label: "Trunk",
    detail: "Repeat height and diameter measurements make change easier to follow.",
    left: "53%",
    top: "54%"
  },
  {
    id: "roots",
    label: "Roots",
    detail: "Soil, water, shade, and care all shape conditions below the canopy.",
    left: "47%",
    top: "83%"
  },
  {
    id: "resin",
    label: "Resin core",
    detail: "Resin formation is a biological response, not a guaranteed outcome.",
    left: "57%",
    top: "66%"
  }
];

type AgarwoodTreeProps = {
  stage: number;
};

export function AgarwoodTree({ stage }: AgarwoodTreeProps) {
  const [activeHotspot, setActiveHotspot] = useState<string | null>(null);

  return (
    <div className="journey-tree-visual" data-stage={stage}>
      <svg
        aria-label="An illustrated agarwood tree changes from seedling to a tracked investment"
        className="journey-tree-art"
        role="img"
        viewBox="0 0 600 700"
      >
        <defs>
          <radialGradient id="treeHalo">
            <stop offset="0%" stopColor="#10b981" stopOpacity=".24" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="treeBark" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#b17c42" />
            <stop offset="48%" stopColor="#654529" />
            <stop offset="100%" stopColor="#2b2118" />
          </linearGradient>
          <linearGradient id="treeLeaf" x1="0" x2="1" y1="1" y2="0">
            <stop offset="0%" stopColor="#0d704d" />
            <stop offset="100%" stopColor="#70d69d" />
          </linearGradient>
          <radialGradient id="resinGlow">
            <stop offset="0%" stopColor="#ffd879" stopOpacity=".95" />
            <stop offset="48%" stopColor="#f5b942" stopOpacity=".42" />
            <stop offset="100%" stopColor="#f5b942" stopOpacity="0" />
          </radialGradient>
          <filter height="180%" id="treeBlur" width="180%" x="-40%" y="-40%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
        </defs>
        <circle cx="300" cy="340" fill="url(#treeHalo)" r="260" />
        <ellipse cx="300" cy="634" fill="#050b08" opacity=".58" rx="164" ry="20" />
        <ellipse className="tree-orbit tree-orbit-one" cx="300" cy="350" fill="none" rx="219" ry="276" />
        <ellipse className="tree-orbit tree-orbit-two" cx="300" cy="350" fill="none" rx="254" ry="314" />
        <path className="tree-ground" d="M92 618 C190 604 398 604 508 618" />

        <g className="tree-roots">
          <path d="M300 558 C283 589 236 599 203 626" />
          <path d="M302 564 C321 595 360 599 392 628" />
          <path d="M292 571 C276 602 274 613 268 631" />
          <path d="M310 570 C332 591 338 609 345 630" />
        </g>

        <path className="tree-trunk-shadow" d="M300 577 C279 521 316 477 294 423 C273 373 315 328 299 278 C288 240 302 203 302 165" />
        <path className="tree-trunk" pathLength="1" d="M300 577 C279 521 316 477 294 423 C273 373 315 328 299 278 C288 240 302 203 302 165" />
        <path className="tree-trunk-highlight" d="M294 557 C283 510 308 474 289 427 C276 385 307 337 293 286" />

        <g className="tree-branches">
          <path d="M299 354 C256 332 228 300 197 264" />
          <path d="M301 316 C340 298 365 265 392 224" />
          <path d="M296 275 C268 248 247 218 237 184" />
          <path d="M301 244 C332 220 351 192 357 158" />
          <path d="M295 390 C257 380 230 360 210 337" />
          <path d="M305 376 C344 365 377 340 398 311" />
        </g>

        <g className="tree-canopy">
          <path d="M184 281 C140 269 130 225 160 204 C151 166 187 141 219 161 C247 126 293 141 299 176 C323 142 369 149 382 184 C419 174 448 206 432 240 C456 271 428 305 394 301 C377 333 334 329 315 305 C290 335 248 321 242 291 C220 307 195 301 184 281Z" fill="#0b3828" opacity=".7" />
          <g className="tree-leaves">
            <path d="M156 242 C120 217 137 177 175 184 C180 147 221 146 230 180 C261 163 291 189 277 218 C300 244 278 277 247 266 C225 294 188 278 190 250 C174 255 163 250 156 242Z" fill="url(#treeLeaf)" />
            <path d="M268 190 C258 151 294 128 318 155 C340 128 379 145 372 180 C411 182 420 224 385 237 C383 270 344 283 325 255 C294 268 267 240 281 214 C268 207 264 198 268 190Z" fill="url(#treeLeaf)" />
            <path d="M349 248 C361 214 404 211 414 244 C448 237 467 272 443 295 C452 327 418 350 392 329 C367 349 335 330 344 300 C323 282 329 257 349 248Z" fill="url(#treeLeaf)" />
            <path d="M183 301 C164 271 187 240 217 252 C237 224 274 240 270 272 C301 289 287 329 253 328 C238 356 197 346 198 316 C187 315 182 310 183 301Z" fill="url(#treeLeaf)" />
            <path d="M280 265 C280 230 318 212 340 239 C371 221 400 251 382 280 C397 307 369 338 339 321 C313 344 279 325 288 295 C270 287 269 274 280 265Z" fill="url(#treeLeaf)" />
          </g>
        </g>

        <g className="tree-diameter-ring">
          <ellipse cx="299" cy="435" rx="47" ry="15" />
          <ellipse cx="299" cy="435" rx="59" ry="22" />
        </g>

        <g className="tree-resin">
          <ellipse cx="302" cy="433" fill="url(#resinGlow)" filter="url(#treeBlur)" rx="40" ry="64" />
          <path d="M300 366 C285 390 315 400 299 423 C283 442 316 456 300 480 C291 494 305 505 301 520" />
          <path d="M300 412 C321 421 315 439 338 447" />
          <path d="M298 459 C280 469 281 486 264 497" />
          <path d="M301 389 C319 390 325 377 338 370" />
        </g>

        <g className="tree-seedling">
          <circle cx="300" cy="570" fill="#f5b942" r="8" />
          <path d="M300 563 C298 550 299 538 301 527" />
          <path d="M300 550 C285 546 280 538 280 530 C292 530 298 536 300 550Z" />
          <path d="M300 542 C308 528 316 526 323 528 C321 539 314 544 300 542Z" />
          <circle className="tree-seed-glow" cx="300" cy="566" r="36" />
        </g>

        <g className="tree-harvest-chip">
          <path d="M438 510 C454 484 483 472 504 485 C499 511 478 534 449 539Z" />
          <path d="M449 529 C463 509 479 496 495 489" />
          <circle cx="476" cy="513" r="3" />
        </g>
      </svg>

      <div aria-hidden={stage !== 6} className="journey-phone">
        <div className="journey-phone-notch" />
        <div className="journey-phone-header">
          <span>agartrack</span>
          <span className="journey-phone-live"><i /> FIELD UPDATE</span>
        </div>
        <div className="journey-phone-tree"><span>AT</span></div>
        <p className="journey-phone-label">DEMO TREE · AC-0241</p>
        <h3>Growing steadily</h3>
        <p className="journey-phone-subtitle">Latest field record · 12 May</p>
        <svg aria-label="Example tree growth chart" className="journey-phone-chart" role="img" viewBox="0 0 220 66">
          <path d="M2 57 C28 53 34 44 60 47 S94 37 112 39 S148 19 170 26 S198 11 218 6" fill="none" stroke="#10b981" strokeLinecap="round" strokeWidth="3" />
          <path d="M2 63H218" stroke="rgba(255,255,255,.12)" />
          <circle cx="112" cy="39" fill="#07100c" r="4" stroke="#f5b942" strokeWidth="2" />
        </svg>
        <div className="journey-phone-stats"><span>Height <b>148 cm</b></span><span>Health <b>Good</b></span></div>
        <div className="journey-phone-qr"><span>▦</span><small>SCAN TO EXPLORE</small></div>
      </div>

      <div aria-hidden={stage === 6} className="journey-hotspots" inert={stage === 6}>
        {hotspots.map((hotspot) => {
          const isOpen = activeHotspot === hotspot.id;
          return (
            <button
              aria-describedby={isOpen ? `hotspot-${hotspot.id}-tip` : undefined}
              aria-expanded={isOpen}
              aria-label={`Learn about ${hotspot.label.toLowerCase()}`}
              className={`journey-hotspot ${isOpen ? "is-open" : ""}`}
              key={hotspot.id}
              onClick={() => setActiveHotspot(isOpen ? null : hotspot.id)}
              style={{ left: hotspot.left, top: hotspot.top }}
              type="button"
            >
              <span aria-hidden="true" className="journey-hotspot-dot" />
              {isOpen && <span className="journey-hotspot-tip" id={`hotspot-${hotspot.id}-tip`} role="tooltip">{hotspot.detail}</span>}
            </button>
          );
        })}
      </div>
      <div aria-hidden="true" className="journey-art-caption"><span>FIG. 01</span><span>TAP A NODE · AQUILARIA</span></div>
    </div>
  );
}
