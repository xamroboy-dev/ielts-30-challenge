import { supabase } from "@/lib/supabase";

type RGB = [number, number, number];
type State = "done" | "part" | "none";

const RED: RGB = [166, 58, 43];
const DARK: RGB = [21, 23, 22];
const COLORS: Record<State, { solid: RGB; light: RGB; text: RGB }> = {
  done: { solid: [46, 125, 70], light: [236, 247, 238], text: [255, 255, 255] },
  part: { solid: [242, 196, 48], light: [255, 249, 227], text: [21, 23, 22] },
  none: { solid: [190, 55, 45], light: [253, 238, 236], text: [255, 255, 255] },
};
const LABEL: Record<State, string> = { done: "Bajarildi", part: "Chala", none: "Bajarilmadi" };

// PDF shrifti taniydigan belgilar
const clean = (v: unknown) =>
  String(v ?? "")
    .replace(/ʻ/g, "‘")
    .replace(/ʼ/g, "’")
    .replace(/\r/g, "")
    .replace(/[^\n\x20-\x7E\u00A0-\u00FF‘’“”–—…•]/g, "?");

// Grammar sahifasidagi filtr: PDF'dan tushib qolgan keraksiz qatorlar
function isJunk(s: string) {
  if (!s) return true;
  if (/^\[PDF:.*\]$/i.test(s) || /^\[.*—\s*\d+-kun\]$/i.test(s)) return true;
  if (/^---\s*\d+-bet\s*---$/i.test(s)) return true;
  if (/^(\d+(\.\d+)?\s+){4,}\d+(\.\d+)?/.test(s)) return true;
  if ((s.match(/[=[\]{}|%~^\\<>`]/g) ?? []).length >= 2) return true;
  return (s.match(/[^A-Za-z0-9\u0400-\u04FF\s.,!?'"()\-:;/]/g) ?? []).length >= 3;
}
const sentences = (notes: string | null) =>
  (notes ?? "").split(/\r?\n/).map((s) => s.trim()).filter((s) => !isJunk(s)).slice(0, 6);

const ratio = (done: number, total: number): State =>
  total > 0 && done >= total ? "done" : done > 0 ? "part" : "none";

export async function downloadDayReport(day: number) {
  const [g, v, c, j] = await Promise.all([
    supabase.from("grammar_units").select("*").eq("day_number", day).order("unit_number"),
    supabase.from("vocabulary_words").select("*").eq("day_number", day).order("id"),
    supabase.from("challenge_days").select("*").eq("day_number", day).maybeSingle(),
    supabase.from("journey").select("done").eq("id", 1).maybeSingle(),
  ]);
  const error = g.error || v.error || c.error || j.error;
  if (error) throw new Error(error.message);

  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const units = g.data ?? [];
  const words = v.data ?? [];
  const info = c.data;
  const phrases: { phrase: string; meaning: string }[] = info?.episode_phrases ?? [];

  const unitsDone = units.filter((u) => u.is_completed).length;
  const wordsDone = words.filter((w) => w.learned).length;
  const written = units.reduce((sum, u) => sum + sentences(u.notes).length, 0);
  const target = units.length * 6;
  const watched = !!info?.episode_watched;
  const percent = Math.round(
    ((unitsDone / Math.max(1, units.length) + wordsDone / Math.max(1, words.length) + (watched ? 1 : 0)) / 3) * 100
  );
  const finishedAt: string | undefined = j.data?.done?.[day];

  const doc = new jsPDF();
  const endY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // sarlavha
  doc.setFillColor(...DARK);
  doc.rect(0, 0, 210, 38, "F");
  doc.setFillColor(...RED);
  doc.rect(0, 38, 210, 2.5, "F");
  doc.setTextColor(244, 240, 230);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("IELTSroutine", 14, 17);
  doc.setFontSize(12);
  doc.text(`${day}-kun hisoboti`, 14, 28);
  doc.setFontSize(26);
  doc.text(`${percent}%`, 196, 20, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(finishedAt ? `Tugatilgan: ${finishedAt}` : "Hali to‘liq tugatilmagan", 196, 29, { align: "right" });

  // ranglar izohi
  (["done", "part", "none"] as State[]).forEach((s, i) => {
    const x = 14 + i * 34;
    doc.setFillColor(...COLORS[s].solid);
    doc.roundedRect(x, 46, 4, 4, 1, 1, "F");
    doc.setTextColor(...DARK);
    doc.text(LABEL[s], x + 6, 49.3);
  });

  let y = 60;

  // kun qaydi: eng tepada
  if (info?.journal_note?.trim()) {
    const paper: RGB = [247, 241, 230];
    autoTable(doc, {
      startY: y - 4,
      margin: { left: 14, right: 14 },
      head: [["Kun qaydi"]],
      body: [[clean(info.journal_note)]],
      theme: "plain",
      styles: { fillColor: paper, textColor: DARK, cellPadding: { top: 3, bottom: 3, left: 7, right: 5 } },
      headStyles: { textColor: RED, fontSize: 12, fontStyle: "bold" },
      bodyStyles: { fontSize: 11 },
      didDrawCell: (d) => {
        doc.setFillColor(...RED);
        doc.rect(d.cell.x, d.cell.y, 1.5, d.cell.height, "F");
      },
    });
    y = endY() + 13;
  }

  // oxirgi ustun har doim "Holat" va rangli bo'ladi
  const table = (title: string, head: string[], rows: { cells: string[]; state: State }[], widths: Record<number, number>) => {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }
    doc.setFillColor(...RED);
    doc.rect(14, y - 4.5, 2, 6, "F");
    doc.setTextColor(...DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(clean(title), 19, y);

    const last = head.length;
    autoTable(doc, {
      startY: y + 4,
      margin: { left: 14, right: 14 },
      rowPageBreak: "avoid",
      head: [[...head, "Holat"]],
      body: rows.length
        ? rows.map((r) => [...r.cells.map(clean), LABEL[r.state]])
        : [[{ content: "Ma’lumot yo‘q", colSpan: last + 1 }]],
      theme: "grid",
      styles: { fontSize: 9.5, cellPadding: 3, overflow: "linebreak", valign: "middle", lineColor: [220, 216, 206], textColor: DARK },
      headStyles: { fillColor: DARK, textColor: [244, 240, 230] },
      columnStyles: {
        ...Object.fromEntries(Object.entries(widths).map(([k, w]) => [k, { cellWidth: w }])),
        [last]: { cellWidth: 27, halign: "center", fontStyle: "bold" },
      },
      didParseCell: (d) => {
        if (d.section !== "body" || !rows.length) return;
        const color = COLORS[rows[d.row.index].state];
        const status = d.column.index === last;
        d.cell.styles.fillColor = status ? color.solid : color.light;
        if (status) d.cell.styles.textColor = color.text;
      },
    });
    y = endY() + 13;
  };

  table("Umumiy natija", ["Vazifa", "Natija"], [
    { cells: ["Grammatika unitlari", `${unitsDone} / ${units.length}`], state: ratio(unitsDone, units.length) },
    { cells: ["Yozilgan gaplar", `${written} / ${target}`], state: ratio(written, target) },
    { cells: ["Yodlangan so‘zlar", `${wordsDone} / ${words.length}`], state: ratio(wordsDone, words.length) },
    { cells: ["Serial", watched ? "Ko‘rildi" : "Ko‘rilmadi"], state: watched ? "done" : phrases.length ? "part" : "none" },
  ], { 0: 90 });

  table("Grammatika", ["#", "Mavzu", "Tuzilgan gaplar"],
    units.map((u) => {
      const list = sentences(u.notes);
      const state: State = u.is_completed && list.length >= 6 ? "done" : u.is_completed || list.length ? "part" : "none";
      return {
        cells: [String(u.unit_number), u.title, list.map((s, i) => `${i + 1}. ${s}`).join("\n") || "—"],
        state,
      };
    }),
    { 0: 10, 1: 45 });

  table("Lug‘at", ["#", "So‘z", "Tarjima", "Misol"],
    words.map((w, i) => ({
      cells: [String(i + 1), w.word, w.translation, w.example ?? ""],
      state: (w.learned ? "done" : w.review_count > 0 || w.correct_streak > 0 ? "part" : "none") as State,
    })),
    { 0: 10, 1: 35, 2: 40 });

  table(`Serial: ${info?.episode_title || "nomi yozilmagan"}`, ["Ibora", "Ma’nosi"],
    phrases.map((p) => ({ cells: [p.phrase, p.meaning], state: (watched ? "done" : "part") as State })),
    { 0: 75 });

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(130);
    doc.text(`IELTSroutine · ${day}-kun`, 14, 290);
    doc.text(`${p} / ${pages}`, 196, 290, { align: "right" });
  }

  doc.save(`IELTSroutine-${day}-kun.pdf`);
}