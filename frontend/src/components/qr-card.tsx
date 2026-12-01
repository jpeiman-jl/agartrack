"use client";

import { QRCodeSVG } from "qrcode.react";

export function QRCard({
  code,
  token,
  onRegenerate
}: {
  code: string;
  token: string;
  onRegenerate: () => void;
}) {
  const origin =
    typeof window === "undefined"
      ? process.env.NEXT_PUBLIC_FRONTEND_URL ?? "http://localhost:3000"
      : window.location.origin;
  const publicUrl = `${origin}/t/${token}`;

  function downloadSvg() {
    const svg = document.querySelector<SVGElement>(`[data-qr="${token}"] svg`);
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    downloadUrl(url, `${code}.svg`);
  }

  function downloadPng() {
    const svg = document.querySelector<SVGElement>(`[data-qr="${token}"] svg`);
    if (!svg) return;
    const source = new XMLSerializer().serializeToString(svg);
    const imageUrl = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 640;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(imageUrl);
        return;
      }
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        URL.revokeObjectURL(imageUrl);
        if (!blob) return;
        const pngUrl = URL.createObjectURL(blob);
        downloadUrl(pngUrl, `${code}.png`);
      }, "image/png");
    };
    image.src = imageUrl;
  }

  function downloadUrl(url: string, filename: string) {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <article className="qr-print-card flex flex-col items-center rounded-xl border border-stone-200 bg-white p-5 text-center">
      <div className="rounded-lg border border-stone-100 p-2" data-qr={token}>
        <QRCodeSVG value={publicUrl} size={160} level="M" />
      </div>
      <h3 className="mt-3 font-bold text-forest">{code}</h3>
      <a className="mt-1 break-all text-xs text-stone-500 underline" href={publicUrl} target="_blank" rel="noreferrer">Open public record</a>
      <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
        <button className="rounded-lg border px-3 py-2 text-sm" onClick={downloadPng}>PNG</button>
        <button className="rounded-lg border px-3 py-2 text-sm" onClick={downloadSvg}>SVG</button>
        <button className="rounded-lg border border-amber-300 px-3 py-2 text-sm text-amber-900" onClick={onRegenerate}>Regenerate token</button>
      </div>
    </article>
  );
}
