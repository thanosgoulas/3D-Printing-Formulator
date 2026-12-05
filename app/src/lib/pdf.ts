import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import type { Result } from "./engine";
import { INTER_REGULAR, INTER_SEMIBOLD } from "./pdf-fonts";
import { resolveBlend, type Material } from "./materials";
import { f2 } from "./format";

type RGB = [number, number, number];
const INK: RGB = [17, 24, 39], MUTED: RGB = [107, 114, 128], RULE: RGB = [229, 231, 235], SOFT: RGB = [244, 246, 249], BRAND: RGB = [37, 99, 235];

// Code points the embedded Inter subset can draw. Anything else (Chinese, Japanese, Korean, Hindi, Cyrillic…)
// is drawn as a crisp picture of the text using the computer's own fonts, so names never come out blank.
const COVERED: [number, number][] = [[0x20, 0x7e], [0xa0, 0xac], [0xae, 0x148], [0x14a, 0x17f], [0x374, 0x376], [0x37a, 0x37f], [0x384, 0x38a], [0x38c, 0x38c],
  [0x38e, 0x3a1], [0x3a3, 0x3d7], [0x3dc, 0x3dd], [0x3f0, 0x3f6], [0x3f9, 0x3fa], [0x3fc, 0x3ff], [0x2013, 0x2014], [0x2018, 0x2019], [0x201c, 0x201d],
  [0x2022, 0x2022], [0x2026, 0x2026], [0x2030, 0x2030], [0x2032, 0x2033], [0x2070, 0x2070], [0x2074, 0x2079], [0x2080, 0x2089], [0x2122, 0x2122],
  [0x2190, 0x2190], [0x2192, 0x2192], [0x2211, 0x2212], [0x221a, 0x221a], [0x2248, 0x2248], [0x2264, 0x2265], [0x2713, 0x2713]];
export const pdfCanDraw = (s: string) => [...s].every(ch => { const c = ch.codePointAt(0)!; return COVERED.some(([a, b]) => c >= a && c <= b); });
const PT = 25.4 / 72; // mm per point
const SYS_FONTS = `"Segoe UI", "Yu Gothic UI", "Microsoft YaHei UI", "Malgun Gothic", "Nirmala UI", "Noto Sans", "Noto Sans CJK JP", sans-serif`;
/** Draw text that the PDF font can't, as an image. y is the text baseline (like doc.text). Returns the width used in mm. */
function rasterText(doc: jsPDF, s: string, x: number, y: number, sizePt: number, bold: boolean, color: RGB, maxWidth?: number, align: "left" | "right" = "left", truncate = false) {
  const k = 6; // pixels per point: sharp when printed
  const cv = document.createElement("canvas"); const g = cv.getContext("2d");
  if (!g) return 0;
  const f = `${bold ? 600 : 400} ${sizePt * k}px ${SYS_FONTS}`;
  g.font = f;
  if (truncate && maxWidth) { const maxPx = (maxWidth / PT) * k; if (g.measureText(s).width > maxPx) { while (s.length > 1 && g.measureText(s + "…").width > maxPx) s = [...s].slice(0, -1).join(""); s += "…"; } }
  const w = Math.ceil(g.measureText(s).width) + 2, h = Math.ceil(sizePt * k * 1.45);
  cv.width = Math.max(1, w); cv.height = h;
  g.font = f; g.fillStyle = `rgb(${color.join(",")})`; g.textBaseline = "alphabetic"; g.fillText(s, 1, Math.round(sizePt * k * 1.12));
  let wm = (w / k) * PT, hm = (h / k) * PT;
  if (maxWidth && wm > maxWidth) { hm *= maxWidth / wm; wm = maxWidth; }
  const left = align === "right" ? x - wm : x;
  try { doc.addImage(cv.toDataURL("image/png"), "PNG", left, y - hm * (1.12 / 1.45), wm, hm); } catch { /* ignore */ }
  return wm;
}

export interface PdfInput {
  result: Result; recipe: string; kind: "fwd" | "inv"; version: string; db: Material[];
  components: { name: string; density: number; value: number; ref_name: string; input_mode?: string; rel_mode?: string; anchor_mode?: string }[];
  target?: { value: string; mode: string };
}

/** Plain-language description of how each component was specified. */
function basisOf(c: PdfInput["components"][number]) {
  const m = c.rel_mode ?? c.input_mode ?? "", v = c.value;
  switch (m) {
    case "Primary": return `Primary · ${v} ${c.anchor_mode === "Volume (cm3)" ? "cm³" : "g"}`;
    case "Balance": return "Balance · solved";
    case "wt.% to Reference": return `${v} wt.% of ${c.ref_name}`;
    case "vol.% to Reference": return `${v} vol.% of ${c.ref_name}`;
    case "wt.% of Total Suspension": case "wt.% of Total": return `${v} wt.% of whole batch`;
    case "vol.% of Total Suspension": case "vol.% of Total": return `${v} vol.% of whole batch`;
    case "Independent Mass (g)": return `Fixed · ${v} g`;
    case "Independent Vol (cm3)": return `Fixed · ${v} cm³`;
    case "Mass (g)": return `${v} g`;
    case "Volume (cm3)": return `${v} cm³`;
    default: return m;
  }
}

export function buildPdf(p: PdfInput): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.addFileToVFS("Inter-Regular.ttf", INTER_REGULAR); doc.addFont("Inter-Regular.ttf", "Inter", "normal");
  doc.addFileToVFS("Inter-SemiBold.ttf", INTER_SEMIBOLD); doc.addFont("Inter-SemiBold.ttf", "Inter", "bold");
  const W = 210, H = 297, M = 18, R = p.result;
  const font = (style: "normal" | "bold", size: number, color: RGB = INK) => { doc.setFont("Inter", style); doc.setFontSize(size); doc.setTextColor(...color); };
  /** Like doc.text in the current font, but falls back to a picture for characters the PDF font lacks. */
  const put = (text: string, x: number, y: number, o: { maxWidth?: number; align?: "left" | "right"; truncate?: boolean } = {}) => {
    if (pdfCanDraw(text)) { doc.text(text, x, y, { ...(o.maxWidth ? { maxWidth: o.maxWidth } : {}), ...(o.align ? { align: o.align } : {}) }); return; }
    const f = doc.getFont(), c = doc.getTextColor();
    const rgb: RGB = /^#?[0-9a-f]{6}$/i.test(c) ? [parseInt(c.slice(-6, -4), 16), parseInt(c.slice(-4, -2), 16), parseInt(c.slice(-2), 16)] : INK;
    rasterText(doc, text, x, y, doc.getFontSize(), f.fontStyle === "bold", rgb, o.maxWidth, o.align, o.truncate);
  };

  // ── Header: brand mark + app name | report label
  doc.setFillColor(...BRAND); doc.roundedRect(M, 14, 7, 7, 1.6, 1.6, "F");
  doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.45);
  doc.lines([[0, 2.1], [-1.9, 2.4], [5.2, 0], [-1.9, -2.4], [0, -2.1]], M + 2.4, 15.7, [1, 1], "S", true);
  font("bold", 9.5); doc.text("The 3D Printing Formulator", M + 9.5, 18.9);
  font("normal", 9, MUTED); doc.text("Formulation report", W - M, 18.9, { align: "right" });
  doc.setDrawColor(...RULE); doc.setLineWidth(0.3); doc.line(M, 25, W - M, 25);

  // ── Title + context line
  font("bold", 20);
  let titleLines: string[] = pdfCanDraw(p.recipe) ? doc.splitTextToSize(p.recipe, W - 2 * M) : [p.recipe];
  if (titleLines.length > 2) { titleLines = titleLines.slice(0, 2); let l = titleLines[1]; while (l.length > 1 && doc.getTextWidth(l + "…") > W - 2 * M) l = l.slice(0, -1); titleLines[1] = l + "…"; }
  titleLines.forEach((l, i) => put(l, M, 37 + i * 8, { maxWidth: W - 2 * M, truncate: true }));
  const shift = (titleLines.length - 1) * 8;
  const d = new Date(), date = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const primary = p.components.find(c => c.rel_mode === "Primary");
  const ctx = p.kind === "inv"
    ? `Inverse Solver  ·  Target ${p.target?.value} ${p.target?.mode} ${primary?.name ?? ""}  ·  ${date}, ${time}`
    : `Forward Formulator  ·  ${p.components.length} components  ·  ${date}, ${time}`;
  font("normal", 9.5, MUTED); put(ctx, M, 44 + shift, { maxWidth: W - 2 * M });

  // ── Key figures
  const tiles: { label: string; value: string; unit: string; sub?: string; accent?: boolean }[] = [
    { label: "Total mass", value: f2(R.total_mass), unit: "g" },
    { label: "Total volume", value: f2(R.total_volume), unit: "cm³" },
    { label: "Mixture density", value: R.theoretical_density.toFixed(3), unit: "g/cm³" },
  ];
  if (p.kind === "inv") tiles.push({ label: `Primary loading (${primary?.name ?? ""})`, value: f2(R.solids_loading_vol!), unit: "vol.%", sub: `${f2(R.solids_loading_wt!)} wt.%`, accent: true });
  const gap = 4, tw = (W - 2 * M - gap * (tiles.length - 1)) / tiles.length, ty = 51 + shift, th = 22;
  tiles.forEach((t, i) => {
    const x = M + i * (tw + gap);
    doc.setFillColor(...SOFT); doc.roundedRect(x, ty, tw, th, 2, 2, "F");
    font("normal", 8, MUTED); put(t.label, x + 4, ty + 6, { maxWidth: tw - 8 });
    font("bold", 15, t.accent ? BRAND : INK); doc.text(t.value, x + 4, ty + 14.5);
    const vw = doc.getTextWidth(t.value);
    font("normal", 8.5, MUTED); doc.text(t.unit, x + 4 + vw + 1.2, ty + 14.5);
    if (t.sub) { font("normal", 8, MUTED); doc.text(t.sub, x + 4, ty + 19.2); }
  });

  // ── Component table (with tick boxes for weighing out)
  // match by name: the result skips unfinished rows, so positions can differ
  const byName = new Map(p.components.map(c => [c.name, c] as const));
  const basis = R.rows.map(r => { const c = byName.get(r.name); return c ? basisOf(c) : ""; });
  const rows = R.rows.map((r) => ["", r.name, r.density.toFixed(3), f2(r.mass), f2(r.volume), f2(r.wt_pct), f2(r.vol_pct)]);
  autoTable(doc, {
    startY: ty + th + 9, margin: { left: M, right: M },
    head: [["", "Component", "Density\n(g/cm³)", "Mass\n(g)", "Volume\n(cm³)", "wt.%", "vol.%"]],
    body: rows,
    foot: [["", "Total", "", f2(R.total_mass), f2(R.total_volume), "100.00", "100.00"]],
    theme: "plain",
    styles: { font: "Inter", fontSize: 9.5, textColor: INK, cellPadding: { top: 2.6, bottom: 2.6, left: 2, right: 2 }, valign: "middle", halign: "right" },
    headStyles: { fontStyle: "bold", fontSize: 8, textColor: MUTED, valign: "bottom" },
    footStyles: { fontStyle: "bold", fontSize: 9.5 },
    columnStyles: { 0: { cellWidth: 8, halign: "center" }, 1: { halign: "left", cellWidth: "auto" }, 2: { cellWidth: 20 }, 3: { cellWidth: 22, fontStyle: "bold" }, 4: { cellWidth: 22 }, 5: { cellWidth: 17 }, 6: { cellWidth: 17 } },
    didParseCell: h => {
      if ((h.section === "head" || h.section === "foot") && h.column.index === 1) h.cell.styles.halign = "left";
      if (h.section === "body" && h.column.index === 1) { const raw = String(h.cell.raw); h.cell.text = [pdfCanDraw(raw) ? raw : " ", " "]; h.cell.styles.cellPadding = { top: 2.4, bottom: 2.4, left: 2, right: 2 }; }
    },
    didDrawCell: h => {
      const { x, y, width, height } = h.cell;
      if (h.section === "body" && h.column.index === 1) {
        const raw = String(h.cell.raw);
        if (!pdfCanDraw(raw)) { font("normal", 9.5, INK); put(raw, x + 2, y + 2.4 + 9.5 * PT * 0.95, { maxWidth: width - 4 }); }
        const b = basis[h.row.index];
        if (b && Number.isFinite(y + height)) { font("normal", 7.5, MUTED); put(String(b), x + 2, y + height - 3.1, { maxWidth: width - 4 }); }
      }
      if (h.section === "body" && h.column.index === 0) {
        doc.setDrawColor(156, 163, 175); doc.setLineWidth(0.3); doc.roundedRect(x + width / 2 - 1.9, y + height / 2 - 1.9, 3.8, 3.8, 0.6, 0.6, "S");
      }
      // horizontal rules
      if (h.column.index === 0) {
        doc.setDrawColor(...(h.section === "foot" ? INK : RULE)); doc.setLineWidth(h.section === "foot" || h.section === "head" ? 0.35 : 0.2);
        const yy = h.section === "foot" ? y : y + height; doc.line(M, yy, W - M, yy);
      }
    },
  });
  // @ts-expect-error added by the plugin
  let y: number = doc.lastAutoTable.finalY + 6;
  font("normal", 7.5, MUTED); doc.text("Tick each box as the component is weighed out.", M, y); y += 9;

  // ── Blend breakdowns
  const blends = R.rows.map(r => ({ r, b: resolveBlend(r.name, p.db) })).filter(x => x.b);
  for (const { r, b } of blends) {
    font("bold", 10.5); put(`Blend breakdown · ${r.name}`, M, y, { maxWidth: W - 2 * M }); y += 2;
    autoTable(doc, {
      startY: y, margin: { left: M, right: W / 2 }, theme: "plain",
      head: [["Monomer", "wt.% of blend", "Mass (g)"]],
      body: b!.map(x => [x.acronym, x.wt_pct.toFixed(1), f2(r.mass * x.wt_pct / 100)]),
      styles: { font: "Inter", fontSize: 9, textColor: INK, cellPadding: 1.8, halign: "right" },
      headStyles: { fontStyle: "bold", fontSize: 8, textColor: MUTED },
      columnStyles: { 0: { halign: "left" }, 2: { fontStyle: "bold" } },
      didParseCell: h => { if (h.column.index === 0) { h.cell.styles.halign = "left"; if (h.section === "body" && !pdfCanDraw(String(h.cell.raw))) h.cell.text = [" "]; } },
      didDrawCell: h => { if (h.column.index === 0 && h.section === "body" && !pdfCanDraw(String(h.cell.raw))) { font("normal", 9, INK); put(String(h.cell.raw), h.cell.x + 1.8, h.cell.y + h.cell.height / 2 + 1.1, { maxWidth: h.cell.width - 3.6 }); }
        if (h.column.index === 0 && h.section !== "foot") { doc.setDrawColor(...RULE); doc.setLineWidth(0.2); doc.line(M, h.cell.y + h.cell.height, W / 2, h.cell.y + h.cell.height); } },
    });
    // @ts-expect-error added by the plugin
    y = doc.lastAutoTable.finalY + 8;
  }

  // ── Note + footer
  font("normal", 8, MUTED);
  doc.text("Densities come from the materials database. Check them against your supplier's datasheet before critical use.", M, Math.max(y, 0) + 2, { maxWidth: W - 2 * M });
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i); doc.setDrawColor(...RULE); doc.setLineWidth(0.3); doc.line(M, H - 16, W - M, H - 16);
    font("normal", 7.5, MUTED);
    doc.text(`The 3D Printing Formulator v${p.version}  ·  © 2026 Dr Thanos Goulas`, M, H - 11);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 11, { align: "right" });
  }
  return doc.output("blob");
}
