"use client";

import QRCode from "qrcode";

export function productUrl(productId: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/p/${productId}`;
}

export function qrDataUrl(url: string, size = 300): Promise<string> {
  return QRCode.toDataURL(url, { width: size, margin: 1 });
}

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/** 5x5cm-proportioned sticker: QR code + SKU + name, as a standalone SVG string (spec §4.7). */
export async function stickerSvg(url: string, sku: string, name: string): Promise<string> {
  const qrSvgString = await QRCode.toString(url, { type: "svg", margin: 1 });
  const doc = new DOMParser().parseFromString(qrSvgString, "image/svg+xml");
  const root = doc.documentElement;
  const viewBox = root.getAttribute("viewBox");
  const [, , vbWidthStr, vbHeightStr] = viewBox
    ? viewBox.split(" ")
    : [0, 0, root.getAttribute("width"), root.getAttribute("height")];
  const vbWidth = Number(vbWidthStr);
  const vbHeight = Number(vbHeightStr);
  const fontSize = vbWidth * 0.09;
  const textBlockHeight = fontSize * 3;
  const totalHeight = vbHeight + textBlockHeight;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vbWidth} ${totalHeight}">
    <rect width="${vbWidth}" height="${totalHeight}" fill="#fff" />
    <g>${root.innerHTML}</g>
    <text x="${vbWidth / 2}" y="${vbHeight + fontSize * 1.3}" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="${fontSize}">${escapeXml(sku)}</text>
    <text x="${vbWidth / 2}" y="${vbHeight + fontSize * 2.6}" text-anchor="middle" font-family="sans-serif" font-size="${fontSize * 0.8}">${escapeXml(name)}</text>
  </svg>`;
}

/** Same sticker, rasterized to PNG (spec §4.7 "download SVG/PNG"). */
export async function stickerPngBlob(url: string, sku: string, name: string): Promise<Blob> {
  const size = 600;
  const qrImg = await loadImage(await qrDataUrl(url, size));

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size + 120;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not supported");

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(qrImg, 0, 0, size, size);
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.font = "bold 32px sans-serif";
  ctx.fillText(truncate(ctx, sku, size - 20), size / 2, size + 45);
  ctx.font = "24px sans-serif";
  ctx.fillText(truncate(ctx, name, size - 20), size / 2, size + 85);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Failed to render sticker");
  return blob;
}

function truncate(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(out + "…").width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + "…";
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
