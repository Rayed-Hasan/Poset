// =============================================================================
// Monthly Report PDF Builder
// server/services/reports/reportPdfService.js
// =============================================================================

import PDFDocument from "pdfkit";

const COLORS = {
  text: "#111827",
  muted: "#6B7280",
  border: "#E5E7EB",
  accent: "#1F2937",
  accentSoft: "#374151",
  chart: "#2563EB",
  chartFill: "#DBEAFE",
};

const PAGE_MARGIN = 48;

function formatMonthLabel(monthKey) {
  const [year, month] = String(monthKey).split("-").map(Number);
  if (!year || !month) return monthKey;
  const date = new Date(Date.UTC(year, month - 1, 1));
  return date.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

function toDisplayNumber(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "0";
  return numeric.toLocaleString("en-IN");
}

function ensureSpace(doc, height) {
  const bottom = doc.page.height - doc.page.margins.bottom;
  if (doc.y + height > bottom) {
    doc.addPage();
  }
}

function drawSectionTitle(doc, title) {
  doc
    .fontSize(13)
    .fillColor(COLORS.accent)
    .text(title, { align: "left" });
  doc.moveDown(0.4);
}

function drawKpiGrid(doc, metrics) {
  const kpis = [
    { label: "Conversations", value: toDisplayNumber(metrics.conversations_total) },
    { label: "Resolution rate", value: `${Number(metrics.resolution_rate) || 0}%` },
    { label: "Leads", value: toDisplayNumber(metrics.leads_total) },
    { label: "Hot leads", value: toDisplayNumber(metrics.hot_leads) },
    { label: "Converted leads", value: toDisplayNumber(metrics.converted_leads) },
    { label: "Lead conversion", value: `${Number(metrics.lead_conversion_rate) || 0}%` },
    { label: "Avg response (sec)", value: `${Number(metrics.avg_response_seconds) || 0}` },
    { label: "Automation success", value: `${Number(metrics.automation_success_rate) || 0}%` },
  ];

  const columnCount = 2;
  const columnGap = 16;
  const usableWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const columnWidth = (usableWidth - columnGap) / columnCount;
  const rowHeight = 36;
  const startY = doc.y;

  kpis.forEach((kpi, idx) => {
    const col = idx % columnCount;
    const row = Math.floor(idx / columnCount);
    const x = doc.page.margins.left + col * (columnWidth + columnGap);
    const y = startY + row * rowHeight;

    doc
      .fontSize(9)
      .fillColor(COLORS.muted)
      .text(kpi.label, x, y, { width: columnWidth });

    doc
      .fontSize(15)
      .fillColor(COLORS.text)
      .text(kpi.value, x, y + 12, { width: columnWidth });
  });

  doc.y = startY + Math.ceil(kpis.length / columnCount) * rowHeight + 6;
}

function drawLineChart(doc, { title, series, width = 480, height = 180 }) {
  ensureSpace(doc, height + 40);

  drawSectionTitle(doc, title);

  const x = doc.page.margins.left;
  const y = doc.y;
  const padding = 18;
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;

  doc.save();
  doc.rect(x, y, width, height).stroke(COLORS.border);

  const values = series.map((point) => Number(point.value) || 0);
  const maxValue = Math.max(...values, 1);

  const stepX = series.length > 1 ? innerWidth / (series.length - 1) : 0;

  const points = series.map((point, idx) => {
    const px = x + padding + stepX * idx;
    const py = y + padding + innerHeight - (Number(point.value) || 0) / maxValue * innerHeight;
    return { x: px, y: py };
  });

  if (points.length > 0) {
    doc
      .lineWidth(2)
      .strokeColor(COLORS.chart)
      .moveTo(points[0].x, points[0].y);

    points.slice(1).forEach((point) => {
      doc.lineTo(point.x, point.y);
    });

    doc.stroke();

    doc
      .lineWidth(0.5)
      .fillColor(COLORS.chartFill)
      .fillOpacity(0.25)
      .moveTo(points[0].x, y + height - padding);

    points.forEach((point) => {
      doc.lineTo(point.x, point.y);
    });

    doc
      .lineTo(points[points.length - 1].x, y + height - padding)
      .closePath()
      .fill();
  }

  doc
    .fillColor(COLORS.muted)
    .fontSize(8)
    .text(String(maxValue), x, y - 12, { width: 40 });

  const firstLabel = series[0]?.label || "";
  const lastLabel = series[series.length - 1]?.label || "";

  doc
    .fillColor(COLORS.muted)
    .fontSize(8)
    .text(firstLabel, x, y + height + 4, { width: 60 });

  doc
    .fillColor(COLORS.muted)
    .fontSize(8)
    .text(lastLabel, x + width - 60, y + height + 4, { width: 60, align: "right" });

  doc.restore();

  doc.y = y + height + 24;
}

function drawBarChart(doc, { title, data, width = 480, height = 180 }) {
  ensureSpace(doc, height + 40);

  drawSectionTitle(doc, title);

  const x = doc.page.margins.left;
  const y = doc.y;
  const padding = 18;
  const innerWidth = width - padding * 2;
  const innerHeight = height - padding * 2;

  doc.save();
  doc.rect(x, y, width, height).stroke(COLORS.border);

  const values = data.map((item) => Number(item.value) || 0);
  const maxValue = Math.max(...values, 1);
  const step = data.length > 0 ? innerWidth / data.length : innerWidth;
  const barWidth = step * 0.6;

  data.forEach((item, idx) => {
    const barHeight = (Number(item.value) || 0) / maxValue * innerHeight;
    const barX = x + padding + idx * step + (step - barWidth) / 2;
    const barY = y + padding + innerHeight - barHeight;

    doc
      .fillColor(COLORS.chart)
      .rect(barX, barY, barWidth, barHeight)
      .fill();

    doc
      .fillColor(COLORS.muted)
      .fontSize(8)
      .text(String(item.value || 0), barX, barY - 10, {
        width: barWidth,
        align: "center",
      });

    doc
      .fillColor(COLORS.muted)
      .fontSize(8)
      .text(String(item.label || ""), barX, y + height + 4, {
        width: barWidth,
        align: "center",
      });
  });

  doc.restore();

  doc.y = y + height + 24;
}

function drawNarrativeSection(doc, title, items) {
  const list = Array.isArray(items) ? items : [];

  drawSectionTitle(doc, title);

  if (list.length === 0) {
    doc.fontSize(10).fillColor(COLORS.muted).text("No entries.");
    doc.moveDown(0.6);
    return;
  }

  list.forEach((item) => {
    doc
      .fontSize(10)
      .fillColor(COLORS.text)
      .text(`- ${item}`);
  });

  doc.moveDown(0.4);
}

export async function buildMonthlyReportPdf({ workspaceName, report, analytics }) {
  const doc = new PDFDocument({ size: "A4", margin: PAGE_MARGIN });
  const chunks = [];

  doc.on("data", (chunk) => chunks.push(chunk));

  const done = new Promise((resolve, reject) => {
    doc.on("end", resolve);
    doc.on("error", reject);
  });

  const metrics = report.metrics_snapshot || {};
  const narrative = report.report_json || {};

  const monthLabel = formatMonthLabel(report.month_key);
  const planLabel = report.plan || "growth";
  const modelName = report.model_name || "openai/gpt-4o-mini";

  doc
    .fontSize(20)
    .fillColor(COLORS.text)
    .text("Monthly Business Review", { align: "left" });

  doc
    .fontSize(11)
    .fillColor(COLORS.muted)
    .text(`Workspace: ${workspaceName}`, { align: "left" });

  doc
    .fontSize(11)
    .fillColor(COLORS.muted)
    .text(`Month: ${monthLabel}`, { align: "left" });

  doc
    .fontSize(11)
    .fillColor(COLORS.muted)
    .text(`Plan: ${planLabel} | Model: ${modelName}`, { align: "left" });

  doc.moveDown(1.2);

  drawSectionTitle(doc, "KPI Summary");
  drawKpiGrid(doc, metrics);

  const conversationSeries = analytics?.series?.conversations || [];
  const leadSeries = analytics?.series?.leads || [];

  drawLineChart(doc, {
    title: "Daily conversations",
    series: conversationSeries,
  });

  drawLineChart(doc, {
    title: "Daily leads",
    series: leadSeries,
  });

  const channelRows = [
    { label: "Web", value: analytics?.channels?.web_widget ?? 0 },
    { label: "WhatsApp", value: analytics?.channels?.whatsapp ?? 0 },
    { label: "Instagram", value: analytics?.channels?.instagram ?? 0 },
  ];

  drawBarChart(doc, {
    title: "Channel split",
    data: channelRows,
  });

  const funnelRows = (analytics?.funnel?.stages || []).map((stage) => ({
    label: stage.stage,
    value: stage.count,
  }));

  if (funnelRows.length > 0) {
    drawBarChart(doc, {
      title: "Lead funnel",
      data: funnelRows,
    });
  }

  ensureSpace(doc, 120);
  drawSectionTitle(doc, "Executive summary");
  doc
    .fontSize(11)
    .fillColor(COLORS.text)
    .text(String(narrative.executive_summary || "Summary unavailable."));
  doc.moveDown(0.6);

  drawNarrativeSection(doc, "Wins", narrative.wins);
  drawNarrativeSection(doc, "Risks", narrative.risks);
  drawNarrativeSection(doc, "Recommended actions", narrative.recommended_actions);
  drawNarrativeSection(doc, "Cost watchouts", narrative.cost_watchouts);

  const topIntents = analytics?.top_intents || [];
  if (topIntents.length > 0) {
    drawSectionTitle(doc, "Top intents");
    topIntents.forEach((intent) => {
      const label = intent.intent || "Unknown";
      const count = Number(intent.count) || 0;
      doc
        .fontSize(10)
        .fillColor(COLORS.text)
        .text(`- ${label}: ${count}`);
    });
  }

  doc.end();

  await done;
  return Buffer.concat(chunks);
}
