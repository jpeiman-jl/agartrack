"use client";

import { QRCodeSVG } from "qrcode.react";

type DemoQrProps = {
  publicUrl: string;
};

export function DemoQr({ publicUrl }: DemoQrProps) {
  return (
    <div className="home-demo-qr-card">
      <a aria-label="Open the public Bohol plot demo" className="home-demo-qr-code" href={publicUrl}>
        <QRCodeSVG
          aria-label="QR code for the public Bohol plot demo"
          bgColor="#ffffff"
          fgColor="#07100c"
          level="M"
          size={180}
          title="Scan to open the public Bohol plot demo"
          value={publicUrl}
        />
      </a>
      <div className="home-demo-qr-meta">
        <span>PUBLIC DEMO · BOHOL</span>
        <strong>Plot record / Batuan</strong>
        <a href={publicUrl}>Open sample QR page <span aria-hidden="true">↗</span></a>
      </div>
      <p className="home-demo-qr-url">{publicUrl}</p>
    </div>
  );
}
