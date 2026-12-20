/**
 * Generates product cover artwork as SVG so the demo catalog has consistent,
 * category-specific thumbnails and previews without relying on stock photos.
 */

export type CoverKind = "ui-kits" | "website-templates" | "source-code" | "icons-illustrations" | "e-books" | "presentations" | "fonts" | "3d-assets";

interface Palette {
  bg: [string, string];
  surface: string;
  ink: string;
  accent: string;
  soft: string;
}

const palettes: Palette[] = [
  { bg: ["#1d1b4b", "#3b2d8f"], surface: "#ffffff", ink: "#1d1b4b", accent: "#ff7a59", soft: "#e8e6ff" },
  { bg: ["#0f3d3e", "#1f7a6d"], surface: "#f7fbf9", ink: "#0f3d3e", accent: "#ffc94d", soft: "#d8efe8" },
  { bg: ["#ffe3d3", "#ffb59a"], surface: "#ffffff", ink: "#3a1d12", accent: "#5b3df5", soft: "#fff1ea" },
  { bg: ["#0c1222", "#1e2a4a"], surface: "#151d33", ink: "#e6ecff", accent: "#4de1c1", soft: "#24304f" },
  { bg: ["#e9f0ff", "#c9d8ff"], surface: "#ffffff", ink: "#16224a", accent: "#ff4f8b", soft: "#eef3ff" },
  { bg: ["#2b1331", "#6a2c70"], surface: "#fff8fb", ink: "#2b1331", accent: "#f9c74f", soft: "#f4e3ef" },
  { bg: ["#f4efe6", "#e4d8c3"], surface: "#fffdf8", ink: "#2d2a26", accent: "#e4572e", soft: "#efe7d8" },
  { bg: ["#06283d", "#1363df"], surface: "#ffffff", ink: "#06283d", accent: "#47b5ff", soft: "#dff3ff" },
];

const W = 1200;
const H = 900;

function hash(value: string) {
  let h = 2166136261;
  for (const char of value) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let state = seed || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function frame(p: Palette, body: string, title: string, label: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg[0]}"/><stop offset="1" stop-color="${p.bg[1]}"/></linearGradient>
  <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="24" stdDeviation="28" flood-color="#000" flood-opacity="0.28"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
<circle cx="${W - 120}" cy="110" r="220" fill="${p.accent}" opacity="0.18"/>
<circle cx="90" cy="${H - 60}" r="160" fill="${p.surface}" opacity="0.08"/>
${body}
<g font-family="Inter, Segoe UI, Helvetica, Arial, sans-serif">
  <rect x="64" y="${H - 132}" rx="18" width="${Math.min(760, 40 + title.length * 22)}" height="76" fill="${p.surface}" opacity="0.96"/>
  <text x="92" y="${H - 84}" font-size="34" font-weight="700" fill="${p.ink}">${esc(title)}</text>
  <rect x="${W - 64 - (label.length * 13 + 40)}" y="64" rx="22" width="${label.length * 13 + 40}" height="44" fill="${p.accent}"/>
  <text x="${W - 64 - (label.length * 13 + 40) / 2}" y="93" font-size="20" font-weight="700" fill="#fff" text-anchor="middle" letter-spacing="1">${esc(label)}</text>
</g>
</svg>`;
}

function windowChrome(p: Palette, x: number, y: number, w: number, h: number, inner: string) {
  return `<g filter="url(#shadow)"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${p.surface}"/></g>
<rect x="${x}" y="${y}" width="${w}" height="48" rx="22" fill="${p.soft}"/>
<rect x="${x}" y="${y + 30}" width="${w}" height="18" fill="${p.soft}"/>
<circle cx="${x + 30}" cy="${y + 24}" r="7" fill="#ff5f57"/><circle cx="${x + 54}" cy="${y + 24}" r="7" fill="#febc2e"/><circle cx="${x + 78}" cy="${y + 24}" r="7" fill="#28c840"/>
${inner}`;
}

function uiKit(p: Palette, r: () => number) {
  const x = 150, y = 150, w = 900, h = 560;
  let inner = "";
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const cx = x + 40 + col * 210;
      const cy = y + 80 + row * 150;
      const kind = Math.floor(r() * 4);
      inner += `<rect x="${cx}" y="${cy}" width="190" height="130" rx="16" fill="${p.soft}"/>`;
      if (kind === 0) inner += `<rect x="${cx + 24}" y="${cy + 46}" width="142" height="40" rx="20" fill="${p.accent}"/>`;
      if (kind === 1) inner += `<rect x="${cx + 24}" y="${cy + 40}" width="70" height="36" rx="18" fill="${p.ink}" opacity=".85"/><circle cx="${cx + 76}" cy="${cy + 58}" r="14" fill="#fff"/><rect x="${cx + 24}" y="${cy + 90}" width="120" height="10" rx="5" fill="${p.ink}" opacity=".2"/>`;
      if (kind === 2) inner += `<circle cx="${cx + 50}" cy="${cy + 64}" r="26" fill="${p.accent}" opacity=".85"/><rect x="${cx + 88}" y="${cy + 48}" width="80" height="12" rx="6" fill="${p.ink}" opacity=".6"/><rect x="${cx + 88}" y="${cy + 70}" width="56" height="10" rx="5" fill="${p.ink}" opacity=".25"/>`;
      if (kind === 3) inner += `<rect x="${cx + 24}" y="${cy + 30}" width="142" height="30" rx="8" fill="#fff" stroke="${p.ink}" stroke-opacity=".2"/><rect x="${cx + 24}" y="${cy + 74}" width="96" height="30" rx="8" fill="${p.ink}" opacity=".9"/>`;
    }
  }
  return windowChrome(p, x, y, w, h, inner);
}

function websiteTemplate(p: Palette, r: () => number) {
  const x = 140, y = 130, w = 920, h = 600;
  const heroH = 220 + Math.floor(r() * 40);
  let inner = `<rect x="${x + 40}" y="${y + 76}" width="120" height="18" rx="9" fill="${p.ink}"/>`;
  for (let i = 0; i < 4; i++) inner += `<rect x="${x + 520 + i * 90}" y="${y + 80}" width="64" height="10" rx="5" fill="${p.ink}" opacity=".35"/>`;
  inner += `<rect x="${x + 40}" y="${y + 120}" width="${w - 80}" height="${heroH}" rx="18" fill="${p.soft}"/>
<rect x="${x + 80}" y="${y + 170}" width="360" height="30" rx="8" fill="${p.ink}"/>
<rect x="${x + 80}" y="${y + 212}" width="300" height="30" rx="8" fill="${p.ink}" opacity=".8"/>
<rect x="${x + 80}" y="${y + 262}" width="260" height="12" rx="6" fill="${p.ink}" opacity=".3"/>
<rect x="${x + 80}" y="${y + 296}" width="150" height="42" rx="21" fill="${p.accent}"/>
<rect x="${x + 520}" y="${y + 150}" width="320" height="${heroH - 60}" rx="16" fill="${p.accent}" opacity=".25"/>`;
  for (let i = 0; i < 3; i++) {
    const cx = x + 40 + i * 286;
    inner += `<rect x="${cx}" y="${y + 150 + heroH}" width="266" height="${h - heroH - 180}" rx="14" fill="${p.soft}"/><rect x="${cx + 22}" y="${y + 174 + heroH}" width="40" height="40" rx="10" fill="${p.accent}" opacity=".8"/><rect x="${cx + 22}" y="${y + 230 + heroH}" width="180" height="12" rx="6" fill="${p.ink}" opacity=".5"/>`;
  }
  return windowChrome(p, x, y, w, h, inner);
}

function sourceCode(p: Palette, r: () => number) {
  const dark: Palette = { ...p, surface: "#111827", soft: "#1f2937" };
  const x = 150, y = 140, w = 900, h = 580;
  const colors = [p.accent, "#7dd3fc", "#c4b5fd", "#86efac", "#fca5a5", "#e5e7eb"];
  let inner = `<rect x="${x}" y="${y + 48}" width="200" height="${h - 48}" fill="#0b1220"/>`;
  for (let i = 0; i < 9; i++) inner += `<rect x="${x + 28}" y="${y + 84 + i * 44}" width="${80 + r() * 90}" height="12" rx="6" fill="#94a3b8" opacity="${i === 2 ? 0.9 : 0.35}"/>`;
  for (let line = 0; line < 13; line++) {
    let cx = x + 240 + (line % 4 === 0 ? 0 : 36 * (1 + Math.floor(r() * 2)));
    inner += `<text x="${x + 214}" y="${y + 96 + line * 36}" font-family="monospace" font-size="16" fill="#475569">${line + 1}</text>`;
    const tokens = 2 + Math.floor(r() * 4);
    for (let t = 0; t < tokens; t++) {
      const tw = 30 + r() * 110;
      inner += `<rect x="${cx}" y="${y + 84 + line * 36}" width="${tw}" height="14" rx="7" fill="${colors[Math.floor(r() * colors.length)]}" opacity=".9"/>`;
      cx += tw + 14;
    }
  }
  return windowChrome(dark, x, y, w, h, inner);
}

function icons(p: Palette, r: () => number) {
  let body = "";
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = 170 + col * 172;
      const cy = 150 + row * 150;
      const shape = Math.floor(r() * 5);
      body += `<rect x="${cx - 60}" y="${cy - 55}" width="120" height="110" rx="26" fill="${p.surface}" opacity=".95"/>`;
      if (shape === 0) body += `<circle cx="${cx}" cy="${cy}" r="28" fill="none" stroke="${p.ink}" stroke-width="8"/><circle cx="${cx}" cy="${cy}" r="9" fill="${p.accent}"/>`;
      if (shape === 1) body += `<path d="M${cx - 30} ${cy + 22} L${cx} ${cy - 30} L${cx + 30} ${cy + 22} Z" fill="${p.accent}" stroke="${p.ink}" stroke-width="6" stroke-linejoin="round"/>`;
      if (shape === 2) body += `<rect x="${cx - 28}" y="${cy - 28}" width="56" height="56" rx="14" fill="none" stroke="${p.ink}" stroke-width="8"/><path d="M${cx - 12} ${cy} l10 10 l18 -20" fill="none" stroke="${p.accent}" stroke-width="8" stroke-linecap="round"/>`;
      if (shape === 3) body += `<path d="M${cx} ${cy + 28} C ${cx - 48} ${cy - 4}, ${cx - 20} ${cy - 44}, ${cx} ${cy - 16} C ${cx + 20} ${cy - 44}, ${cx + 48} ${cy - 4}, ${cx} ${cy + 28} Z" fill="${p.accent}"/>`;
      if (shape === 4) body += `<path d="M${cx - 30} ${cy} h60 M${cx} ${cy - 30} v60" stroke="${p.ink}" stroke-width="9" stroke-linecap="round"/><circle cx="${cx + 22}" cy="${cy - 22}" r="9" fill="${p.accent}"/>`;
    }
  }
  return body;
}

function ebook(p: Palette, r: () => number) {
  const tilt = -6 + r() * 4;
  return `<g transform="rotate(${tilt} 600 420)" filter="url(#shadow)">
  <rect x="420" y="120" width="380" height="540" rx="12" fill="${p.surface}"/>
  <rect x="420" y="120" width="28" height="540" fill="${p.accent}"/>
  <rect x="490" y="200" width="250" height="26" rx="6" fill="${p.ink}"/>
  <rect x="490" y="240" width="200" height="26" rx="6" fill="${p.ink}" opacity=".8"/>
  <rect x="490" y="300" width="160" height="10" rx="5" fill="${p.ink}" opacity=".35"/>
  <circle cx="610" cy="470" r="${80 + r() * 20}" fill="${p.accent}" opacity=".85"/>
  <rect x="540" y="440" width="140" height="60" rx="30" fill="${p.soft}" opacity=".9"/>
  <rect x="490" y="600" width="120" height="10" rx="5" fill="${p.ink}" opacity=".35"/>
</g>
<g transform="rotate(${tilt + 10} 860 460)" opacity=".9"><rect x="760" y="230" width="260" height="380" rx="10" fill="${p.soft}"/><rect x="800" y="290" width="170" height="14" rx="7" fill="${p.ink}" opacity=".3"/><rect x="800" y="320" width="140" height="14" rx="7" fill="${p.ink}" opacity=".3"/></g>`;
}

function presentation(p: Palette, r: () => number) {
  let body = `<g filter="url(#shadow)"><rect x="160" y="140" width="880" height="500" rx="18" fill="${p.surface}"/></g>
<rect x="220" y="200" width="300" height="34" rx="8" fill="${p.ink}"/>
<rect x="220" y="250" width="240" height="14" rx="7" fill="${p.ink}" opacity=".35"/>`;
  const bars = 6;
  for (let i = 0; i < bars; i++) {
    const bh = 60 + r() * 220;
    body += `<rect x="${600 + i * 66}" y="${580 - bh}" width="44" height="${bh}" rx="10" fill="${i % 2 ? p.accent : p.ink}" opacity="${i % 2 ? 0.9 : 0.75}"/>`;
  }
  body += `<circle cx="350" cy="450" r="110" fill="${p.soft}"/><path d="M350 450 L350 340 A110 110 0 0 1 455 480 Z" fill="${p.accent}"/>`;
  for (let i = 0; i < 4; i++) body += `<rect x="${160 + i * 228}" y="680" width="196" height="110" rx="12" fill="${p.surface}" opacity="${i === 0 ? 1 : 0.55}"/>`;
  return body;
}

function font(p: Palette, r: () => number, title: string) {
  const glyph = esc(title.charAt(0).toUpperCase() + title.charAt(1).toLowerCase());
  const serif = r() > 0.5;
  const family = serif ? "Georgia, 'Times New Roman', serif" : "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";
  return `<text x="600" y="520" font-family="${family}" font-size="420" font-weight="800" fill="${p.surface}" text-anchor="middle">${glyph}</text>
<text x="600" y="640" font-family="${family}" font-size="44" fill="${p.surface}" opacity=".8" text-anchor="middle" letter-spacing="6">ABCDEFGHIJKLM 0123456789</text>`;
}

function threeD(p: Palette, r: () => number) {
  let body = "";
  const cubes = [
    [600, 380, 150],
    [380, 520, 90],
    [820, 540, 110],
    [470, 250, 60],
  ];
  for (const [cx, cy, s] of cubes) {
    const size = s * (0.85 + r() * 0.3);
    body += `<g filter="url(#shadow)">
<path d="M${cx} ${cy - size} L${cx + size} ${cy - size / 2} L${cx} ${cy} L${cx - size} ${cy - size / 2} Z" fill="${p.surface}"/>
<path d="M${cx - size} ${cy - size / 2} L${cx} ${cy} L${cx} ${cy + size} L${cx - size} ${cy + size / 2} Z" fill="${p.accent}"/>
<path d="M${cx + size} ${cy - size / 2} L${cx} ${cy} L${cx} ${cy + size} L${cx + size} ${cy + size / 2} Z" fill="${p.ink}" opacity=".85"/></g>`;
  }
  return body;
}

export function coverSvg(kind: CoverKind, title: string, variant = 0): string {
  const seed = hash(`${title}:${variant}`);
  const r = rng(seed);
  const p = palettes[(hash(title) + variant) % palettes.length]!;
  const labels: Record<CoverKind, string> = {
    "ui-kits": "UI KIT",
    "website-templates": "TEMPLATE",
    "source-code": "SOURCE CODE",
    "icons-illustrations": "ICONS",
    "e-books": "E-BOOK",
    presentations: "SLIDES",
    fonts: "FONT",
    "3d-assets": "3D",
  };
  const body = {
    "ui-kits": () => uiKit(p, r),
    "website-templates": () => websiteTemplate(p, r),
    "source-code": () => sourceCode(p, r),
    "icons-illustrations": () => icons(p, r),
    "e-books": () => ebook(p, r),
    presentations: () => presentation(p, r),
    fonts: () => font(p, r, title),
    "3d-assets": () => threeD(p, r),
  }[kind]();
  return frame(p, body, variant === 0 ? title : `${title} — preview ${variant}`, labels[kind]);
}
