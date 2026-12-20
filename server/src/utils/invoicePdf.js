import PDFDocument from "pdfkit";

const MARGIN = 48;
const PAGE_WIDTH = 595.28; // A4 width in points
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BRAND = "#2f6f6b";
const INK = "#1c1917";
const MUTED = "#78716c";
const LINE = "#e7e5e4";

const money = (n) => `INR ${(Number(n) || 0).toFixed(2)}`;
const str = (v) => (v === undefined || v === null ? "" : String(v));
const clip = (v, max) => {
  const s = str(v);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};
const pad = (n) => String(n).padStart(2, "0");

const displayDate = (v) => {
  if (!v) return "-";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

const stamp = () => {
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
};

function createDoc(res, filename, download) {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
  doc.on("error", (err) => {
    if (res.headersSent) res.destroy(err);
    else res.status(500).json({ message: "Failed to generate PDF" });
  });
  doc.pipe(res);
  return doc;
}

function drawBrand(doc) {
  doc.rect(0, 0, PAGE_WIDTH, 10).fill(BRAND);
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(17).text("Expense Management", MARGIN, 34);
  doc
    .fillColor(BRAND)
    .font("Helvetica-Bold")
    .fontSize(20)
    .text("INVOICE", MARGIN + CONTENT_WIDTH - 120, 33, { width: 120, align: "right" });
  doc.moveTo(MARGIN, 80).lineTo(PAGE_WIDTH - MARGIN, 80).strokeColor(LINE).lineWidth(1).stroke();
}

function drawBox(doc, x, y, width, title, rows) {
  const height = rows.length * 17 + 30;
  doc.roundedRect(x, y, width, height, 6).fillAndStroke("#fafaf9", LINE);
  doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8).text(str(title).toUpperCase(), x + 12, y + 10);

  rows.forEach(([label, value], i) => {
    const yy = y + 28 + i * 17;
    doc.fillColor(MUTED).font("Helvetica").fontSize(9).text(str(label), x + 12, yy, { width: width * 0.42 });
    doc
      .fillColor(INK)
      .font("Helvetica-Bold")
      .fontSize(9)
      .text(clip(value, 32), x + width * 0.44, yy, { width: width * 0.54 - 10 });
  });
  return height;
}

function drawTableHeader(doc, y, cols) {
  doc.rect(MARGIN, y, CONTENT_WIDTH, 24).fill("#f5f5f4");
  doc.fillColor("#57534e").font("Helvetica-Bold").fontSize(8.5);
  cols.forEach((c) => {
    doc.text(c.label, MARGIN + c.x, y + 8, { width: c.w, align: c.align || "left" });
  });
  doc.fillColor(INK).font("Helvetica").fontSize(8.5);
  return y + 24;
}

function drawTableRow(doc, y, cols, row, index) {
  cols.forEach((c) => {
    const raw = c.key === "#" ? index + 1 : row[c.key];
    doc
      .fillColor(INK)
      .font(c.bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(8.5)
      .text(clip(raw, c.max || 30), MARGIN + c.x, y + 7, { width: c.w, align: c.align || "left" });
  });
  doc.moveTo(MARGIN, y + 24).lineTo(PAGE_WIDTH - MARGIN, y + 24).strokeColor(LINE).lineWidth(0.7).stroke();
  return y + 25;
}

function ensureSpace(doc, y, cols, invoiceNo, needed = 30) {
  if (y + needed <= 735) return y;
  doc.addPage();
  drawBrand(doc);
  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(8)
    .text(`Invoice ${invoiceNo} — continued`, MARGIN, 89, { width: CONTENT_WIDTH, align: "right" });
  return drawTableHeader(doc, 104, cols);
}

function drawTotals(doc, y, rows) {
  const width = 230;
  const x = PAGE_WIDTH - MARGIN - width;
  const height = rows.length * 18 + 16;
  doc.roundedRect(x, y, width, height, 6).fillAndStroke("#fafaf9", LINE);

  rows.forEach(([label, value], i) => {
    const yy = y + 10 + i * 18;
    const isLast = i === rows.length - 1;
    doc.fillColor(MUTED).font("Helvetica").fontSize(9).text(str(label), x + 12, yy, { width: width * 0.45 });
    doc
      .fillColor(INK)
      .font(isLast ? "Helvetica-Bold" : "Helvetica")
      .fontSize(isLast ? 10 : 9)
      .text(clip(value, 20), x + width * 0.43, yy, { width: width * 0.5 - 10, align: "right" });
  });
  return y + height;
}

function drawFooter(doc, note) {
  const y = 768;
  doc.moveTo(MARGIN, y - 12).lineTo(PAGE_WIDTH - MARGIN, y - 12).strokeColor(LINE).stroke();
  doc.fillColor(MUTED).font("Helvetica").fontSize(8).text(note, MARGIN, y, { width: CONTENT_WIDTH, align: "center" });
}

function sectionTitle(doc, y, title) {
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(11).text(title, MARGIN, y);
  return y + 20;
}

export function sendExpenseInvoicePdf(res, { expense, budget, user, status, download = false }) {
  const doc = createDoc(res, `invoice-${expense._id}.pdf`, download);
  const invoiceNo = `INV-${String(expense._id).slice(-8).toUpperCase()}-${stamp()}`;
  const half = (CONTENT_WIDTH - 16) / 2;

  drawBrand(doc);
  drawBox(doc, MARGIN, 100, half, "Billed by", [
    ["Name", user?.name || "-"],
    ["Email", user?.email || "-"],
    ["Record type", "Personal expense"],
  ]);
  drawBox(doc, MARGIN + half + 16, 100, half, "Invoice details", [
    ["Invoice no.", invoiceNo],
    ["Issue date", displayDate(new Date())],
    ["Expense date", displayDate(expense.date)],
    ["Budget", budget?.name || "-"],
  ]);

  let y = sectionTitle(doc, 224, "Expense details");
  const cols = [
    { label: "#", key: "#", x: 0, w: 30, max: 4, align: "center" },
    { label: "Description", key: "description", x: 30, w: 220, max: 34 },
    { label: "Date", key: "date", x: 250, w: 80, max: 12 },
    { label: "Method", key: "method", x: 330, w: 75, max: 13 },
    { label: "Amount", key: "amount", x: 405, w: 94, max: 14, align: "right", bold: true },
  ];
  y = drawTableHeader(doc, y, cols);
  y = drawTableRow(
    doc,
    y,
    cols,
    {
      description: expense.description ? `${expense.category} — ${expense.description}` : expense.category,
      date: displayDate(expense.date),
      method: expense.paymentMethod,
      amount: money(expense.amount),
    },
    0
  );

  y = drawTotals(doc, y + 18, [
    ["Subtotal", money(expense.amount)],
    ["Total paid", money(expense.amount)],
  ]);

  y = sectionTitle(doc, y + 24, "Budget snapshot");
  const budgetBoxRows = [
    ["Budget amount", money(status?.budgetAmount ?? budget?.amount ?? 0)],
    ["Spent so far", money(status?.spent ?? 0)],
    ["Remaining", money(status?.remaining ?? 0)],
    ["Used", `${Number(status?.percentUsed || 0).toFixed(2)}%`],
  ];
  drawBox(doc, MARGIN, y, half, "Budget status", budgetBoxRows);

  drawFooter(doc, "Generated by Expense Management. This is a personal expense record, not a tax invoice.");
  doc.end();
}

export function sendReportInvoicePdf(res, { expenses, user, filters = {}, budgets = [], download = false }) {
  const doc = createDoc(res, `expense-report-${stamp()}.pdf`, download);
  const invoiceNo = `RPT-${Date.now().toString(36).toUpperCase().slice(-6)}-${stamp()}`;
  const half = (CONTENT_WIDTH - 16) / 2;
  const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const budgetName = filters.budgetId
    ? budgets.find((b) => String(b._id) === String(filters.budgetId))?.name || "-"
    : "All budgets";

  drawBrand(doc);
  drawBox(doc, MARGIN, 100, half, "Billed by", [
    ["Name", user?.name || "-"],
    ["Email", user?.email || "-"],
    ["Report type", "Expense summary"],
  ]);
  drawBox(doc, MARGIN + half + 16, 100, half, "Report details", [
    ["Report no.", invoiceNo],
    ["Generated", displayDate(new Date())],
    ["Transactions", String(expenses.length)],
    ["Total spent", money(total)],
  ]);

  let y = sectionTitle(doc, 224, "Report filters");
  const filterBoxRows = [
    ["Budget", budgetName],
    ["Category", filters.category || "All categories"],
    ["From", displayDate(filters.from)],
    ["To", displayDate(filters.to)],
  ];
  y += drawBox(doc, MARGIN, y, CONTENT_WIDTH, "Applied filters", [
    [filterBoxRows[0][0], filterBoxRows[0][1]],
    [filterBoxRows[1][0], filterBoxRows[1][1]],
  ]) + 8;
  y += drawBox(doc, MARGIN, y, CONTENT_WIDTH, "Date range", [
    [filterBoxRows[2][0], filterBoxRows[2][1]],
    [filterBoxRows[3][0], filterBoxRows[3][1]],
  ]) + 16;

  y = sectionTitle(doc, y, "Expense records");
  const cols = [
    { label: "Date", key: "date", x: 0, w: 68, max: 12 },
    { label: "Category", key: "category", x: 68, w: 72, max: 12 },
    { label: "Description", key: "description", x: 140, w: 135, max: 20 },
    { label: "Budget", key: "budget", x: 275, w: 78, max: 12 },
    { label: "Method", key: "method", x: 353, w: 65, max: 11 },
    { label: "Amount", key: "amount", x: 418, w: 81, max: 14, align: "right", bold: true },
  ];
  y = drawTableHeader(doc, y, cols);

  expenses.forEach((e, i) => {
    y = ensureSpace(doc, y, cols, invoiceNo);
    y = drawTableRow(
      doc,
      y,
      cols,
      {
        date: displayDate(e.date),
        category: e.category || "-",
        description: e.description || "-",
        budget: e.budget?.name || "-",
        method: e.paymentMethod || "-",
        amount: money(e.amount),
      },
      i
    );
  });

  if (y > 620) {
    doc.addPage();
    drawBrand(doc);
    y = 104;
  }

  y = drawTotals(doc, y + 18, [
    ["Transactions", String(expenses.length)],
    ["Average expense", money(expenses.length ? total / expenses.length : 0)],
    ["Total spent", money(total)],
  ]);

  const byCategory = new Map();
  for (const e of expenses) {
    const key = e.category || "Other";
    const prev = byCategory.get(key) || { total: 0, count: 0 };
    prev.total += Number(e.amount || 0);
    prev.count += 1;
    byCategory.set(key, prev);
  }
  const top = Array.from(byCategory.entries())
    .map(([category, v]) => ({ category, ...v }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  if (top.length) {
    y = sectionTitle(doc, y + 22, "Category summary");
    const catCols = [
      { label: "Category", key: "category", x: 0, w: 200, max: 28 },
      { label: "Transactions", key: "count", x: 200, w: 120, max: 10, align: "right" },
      { label: "Total", key: "total", x: 320, w: 179, max: 18, align: "right", bold: true },
    ];
    y = drawTableHeader(doc, y, catCols);
    top.forEach((c, i) => {
      y = ensureSpace(doc, y, catCols, invoiceNo);
      y = drawTableRow(doc, y, catCols, { ...c, total: money(c.total) }, i);
    });
  }

  drawFooter(doc, "Generated by Expense Management. Figures are based on expenses recorded in this account.");
  doc.end();
}
