/**
 * Cover for Visual Bypass: a grid of MedQuery radar shapes, one per cell,
 * like the report cover (each shape = one health question).
 * Run: npx tsx scripts/cover-visual-bypass.ts
 */
import fs from "node:fs";

const COLS = 8, ROWS = 5, S = 100;
const PAL = ["#e96bff", "#facc00", "#ff7a05", "#ff4d50", "#7a83ff", "#ffffff"];
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const out: string[] = [];
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++) {
    const x = c * S, y = r * S, cx = x + S / 2, cy = y + S / 2;
    const bg = PAL[(r * 3 + c * 2) % PAL.length];
    let fill = PAL[Math.floor(rnd() * PAL.length)];
    if (fill === bg) fill = PAL[(PAL.indexOf(bg) + 2) % PAL.length];
    out.push(`<rect x="${x}" y="${y}" width="${S}" height="${S}" fill="${bg}"/>`);
    // Like MedQuery: the 3 felt axes (0–5) are always on, plus 2–5 focus axes (0–3).
    // Only switched-on axes are drawn, so every shape is one question's polygon.
    const n = 3 + 2 + Math.floor(rnd() * 4), R = 38;
    const at = (i: number, k: number) => {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      return `${(cx + Math.cos(a) * R * k).toFixed(1)},${(cy + Math.sin(a) * R * k).toFixed(1)}`;
    };
    out.push(`<polygon points="${Array.from({ length: n }, (_, i) => at(i, 1)).join(" ")}" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="2 3" opacity=".5"/>`);
    const pts = Array.from({ length: n }, (_, i) =>
      at(i, i < 3 ? (1 + Math.floor(rnd() * 5)) / 5 : (1 + Math.floor(rnd() * 3)) / 3),
    );
    out.push(`<polygon points="${pts.join(" ")}" fill="${fill}" stroke="#000" stroke-width="2.5" stroke-linejoin="round"/>`);
    out.push(`<circle cx="${cx}" cy="${cy}" r="2.5" fill="#000"/>`);
  }
const lines = [
  ...Array.from({ length: COLS - 1 }, (_, i) => `<line x1="${(i + 1) * S}" y1="0" x2="${(i + 1) * S}" y2="${ROWS * S}"/>`),
  ...Array.from({ length: ROWS - 1 }, (_, i) => `<line x1="0" y1="${(i + 1) * S}" x2="${COLS * S}" y2="${(i + 1) * S}"/>`),
];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${COLS * S} ${ROWS * S}" width="${COLS * S}" height="${ROWS * S}">${out.join("")}<g stroke="#000" stroke-width="2">${lines.join("")}</g></svg>`;
fs.writeFileSync("public/covers/visual-bypass.svg", svg);
console.log("wrote public/covers/visual-bypass.svg", svg.length, "bytes");
