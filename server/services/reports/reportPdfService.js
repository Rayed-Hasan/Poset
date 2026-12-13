// =============================================================================
// Invoice & Report PDF Generation Service
// services/reports/reportPdfService.js
// =============================================================================

import PDFDocument from "pdfkit";
import { format } from "date-fns";

/**
 * Generate invoice PDF for a workspace billing event
 * 
 * @param {Object} params
 * @param {string} params.workspaceName
 * @param {string} params.workspaceId
 * @param {string} params.plan
 * @param {string} params.billingCycle
 * @param {number} params.amountPaise
 * @param {string} params.currency
 * @param {string} params.invoiceNumber
 * @param {Date} params.invoiceDate
 * @param {Date} params.dueDate
 * @param {Object} params.lineItems - Array of { description, quantity, unitPrice, total }
 * @param {Object} params.companyInfo - { name, address, gstin, email }
 * @param {Object} params.customerInfo - { name, email, address, gstin }
 * @returns {Promise<Buffer>}
 */
export async function generateInvoicePDF(params) {
  const {
    workspaceName,
    workspaceId,
    plan,
    billingCycle,
    amountPaise,
    currency = "INR",
    invoiceNumber,
    invoiceDate,
    dueDate,
    lineItems = [],
    companyInfo = {
      name: "poset Intelligence Private Limited",
      address: "Hyderabad, Telangana, India",
      gstin: "36AAACP1234A1Z5",
      email: "billing@poset.ai",
    },
    customerInfo = {},
  } = params;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 50,
        info: {
          Title: `Invoice ${invoiceNumber}`,
          Author: companyInfo.name,
          Subject: `Invoice for ${plan} plan (${billingCycle})`,
        },
      });

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // ========== HEADER ==========
      drawHeader(doc, companyInfo, invoiceNumber, invoiceDate, dueDate);

      // ========== CUSTOMER INFO ==========
      drawCustomerSection(doc, workspaceName, customerInfo);

      // ========== LINE ITEMS ==========
      drawLineItems(doc, lineItems, currency);

      // ========== TOTALS ==========
      drawTotals(doc, amountPaise, currency);

      // ========== TAX DETAILS ==========
      drawTaxDetails(doc, amountPaise, currency, companyInfo.gstin);

      // ========== FOOTER ==========
      drawFooter(doc, companyInfo);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Generate monthly AI report PDF
 */
export async function generateMonthlyReportPDF(params) {
  const {
    workspaceName,
    monthKey,
    plan,
    modelName,
    metrics,
    reportJson,
  } = params;

  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: "A4",
        margin: 50,
        info: {
          Title: `Monthly AI Report - ${workspaceName} - ${monthKey}`,
          Author: "poset AI",
          Subject: `Monthly Report for ${monthKey}`,
        },
      });

      const chunks = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // Cover page
      drawReportCover(doc, workspaceName, monthKey, plan, modelName);

      // New page for content
      doc.addPage();

      // Executive Summary
      drawSection(doc, "Executive Summary", reportJson.executive_summary);

      // KPI Snapshot
      drawKPISection(doc, metrics);

      // Channel Split
      drawChannelSplit(doc, metrics);

      // Top Intents
      drawTopIntents(doc, metrics);

      // Wins / Risks / Actions
      drawListSection(doc, "Wins", reportJson.wins);
      drawListSection(doc, "Risks", reportJson.risks);
      drawListSection(doc, "Recommended Actions", reportJson.recommended_actions);
      drawListSection(doc, "Cost Watchouts", reportJson.cost_watchouts);

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

export async function buildMonthlyReportPdf({ workspaceName, report, analytics }) {
  const metricsSnapshot = report.metrics_snapshot || {};

  return generateMonthlyReportPDF({
    workspaceName,
    monthKey: report.month_key,
    plan: report.plan,
    modelName: report.model_name,
    metrics: {
      ...metricsSnapshot,
      channel_split: analytics?.channels ?? metricsSnapshot.channel_split,
      top_intents: analytics?.top_intents ?? metricsSnapshot.top_intents,
    },
    reportJson: report.report_json,
  });
}

// =============================================================================
// Invoice Drawing Functions
// =============================================================================

function drawHeader(doc, companyInfo, invoiceNumber, invoiceDate, dueDate) {
  // Company name
  doc.fontSize(24).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text(companyInfo.name, 50, 50);

  // Invoice label
  doc.fontSize(14).font("Helvetica").fillColor("#666666")
    .text("TAX INVOICE", 50, 80);

  // Invoice details (right aligned)
  const rightX = 450;
  doc.fontSize(10).font("Helvetica").fillColor("#333333");
  
  doc.text(`Invoice No: ${invoiceNumber}`, rightX, 50, { align: "right", width: 150 });
  doc.text(`Date: ${format(invoiceDate, "dd MMM yyyy")}`, rightX, 65, { align: "right", width: 150 });
  doc.text(`Due Date: ${format(dueDate, "dd MMM yyyy")}`, rightX, 80, { align: "right", width: 150 });

  // Separator line
  doc.moveTo(50, 110).lineTo(545, 110).strokeColor("#e0e0e0").strokeWidth(1).stroke();
}

function drawCustomerSection(doc, workspaceName, customerInfo) {
  let y = 130;
  
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text("Bill To:", 50, y);
  
  y += 20;
  doc.fontSize(11).font("Helvetica-Bold").fillColor("#333333")
    .text(workspaceName, 50, y);
  
  if (customerInfo.email) {
    y += 16;
    doc.fontSize(10).font("Helvetica").fillColor("#666666")
      .text(customerInfo.email, 50, y);
  }
  
  if (customerInfo.address) {
    y += 14;
    doc.fontSize(10).font("Helvetica").fillColor("#666666")
      .text(customerInfo.address, 50, y, { width: 250 });
  }
  
  if (customerInfo.gstin) {
    y += 14;
    doc.fontSize(10).font("Helvetica").fillColor("#666666")
      .text(`GSTIN: ${customerInfo.gstin}`, 50, y);
  }

  // Company GSTIN
  y = 130;
  doc.fontSize(10).font("Helvetica").fillColor("#666666")
    .text(`Our GSTIN: 36AAACP1234A1Z5`, 350, y, { align: "right", width: 150 });
}

function drawLineItems(doc, lineItems, currency) {
  let y = 220;
  
  // Table header
  const colX = [50, 100, 350, 430, 500];
  const colWidths = [50, 250, 80, 70, 50];
  
  doc.fontSize(9).font("Helvetica-Bold").fillColor("#ffffff");
  doc.rect(50, y, 500, 25).fill("#1a1a1a");
  
  doc.fillColor("#ffffff");
  doc.text("#", colX[0], y + 6, { width: colWidths[0], align: "left" });
  doc.text("Description", colX[1], y + 6, { width: colWidths[1], align: "left" });
  doc.text("Qty", colX[2], y + 6, { width: colWidths[2], align: "center" });
  doc.text("Unit Price", colX[3], y + 6, { width: colWidths[3], align: "right" });
  doc.text("Total", colX[4], y + 6, { width: colWidths[4], align: "right" });
  
  y += 30;
  
  // Table rows
  lineItems.forEach((item, index) => {
    const bgColor = index % 2 === 0 ? "#fafafa" : "#ffffff";
    doc.rect(50, y, 500, 25).fill(bgColor);
    
    doc.fillColor("#333333").fontSize(9).font("Helvetica");
    doc.text(String(index + 1), colX[0], y + 6, { width: colWidths[0], align: "left" });
    doc.text(item.description, colX[1], y + 6, { width: colWidths[1], align: "left" });
    doc.text(String(item.quantity), colX[2], y + 6, { width: colWidths[2], align: "center" });
    doc.text(formatCurrency(item.unitPrice, currency), colX[3], y + 6, { width: colWidths[3], align: "right" });
    doc.text(formatCurrency(item.total, currency), colX[4], y + 6, { width: colWidths[4], align: "right" });
    
    y += 28;
  });
  
  // Table border
  doc.rect(50, 220, 500, y - 220).strokeColor("#e0e0e0").stroke();
}

function drawTotals(doc, amountPaise, currency) {
  let y = 220 + (30 * 10); // approximate position after line items
  const rightX = 450;
  
  doc.fontSize(11).font("Helvetica").fillColor("#333333");
  doc.text("Subtotal:", rightX, y, { align: "right", width: 100 });
  doc.text(formatCurrency(amountPaise, currency), rightX, y, { align: "right", width: 100 });
  
  // GST (18%)
  const gstAmount = Math.round(amountPaise * 0.18);
  y += 20;
  doc.text("GST (18%):", rightX, y, { align: "right", width: 100 });
  doc.text(formatCurrency(gstAmount, currency), rightX, y, { align: "right", width: 100 });
  
  // Total
  y += 20;
  doc.rect(400, y - 5, 150, 30).fill("#f5f5f5");
  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1a1a1a");
  doc.text("Total:", rightX, y + 5, { align: "right", width: 100 });
  doc.text(formatCurrency(amountPaise + gstAmount, currency), rightX + 100, y + 5, { align: "right", width: 50 });
}

function drawTaxDetails(doc, amountPaise, currency, gstin) {
  let y = 350;
  
  doc.fontSize(10).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text("Tax Details:", 50, y);
  
  y += 18;
  doc.fontSize(9).font("Helvetica").fillColor("#333333");
  
  const taxableValue = Math.round(amountPaise / 1.18);
  const gstAmount = amountPaise - taxableValue;
  const cgst = Math.round(gstAmount / 2);
  const sgst = gstAmount - cgst;
  
  const taxRows = [
    ["Taxable Value", formatCurrency(taxableValue, currency)],
    ["CGST (9%)", formatCurrency(cgst, currency)],
    ["SGST (9%)", formatCurrency(sgst, currency)],
    ["Total GST", formatCurrency(gstAmount, currency)],
  ];
  
  taxRows.forEach(([label, value]) => {
    doc.text(label, 50, y, { width: 200 });
    doc.text(value, 300, y, { width: 100, align: "right" });
    y += 16;
  });
  
  y += 10;
  doc.text(`Supplier GSTIN: ${gstin}`, 50, y);
}

function drawFooter(doc, companyInfo) {
  const pageHeight = doc.page.height;
  let y = pageHeight - 80;
  
  doc.fontSize(9).font("Helvetica").fillColor("#666666")
    .text("Thank you for your business!", 50, y, { align: "center", width: 500 });
  
  y += 16;
  doc.text(
    `${companyInfo.name} | ${companyInfo.address} | ${companyInfo.email}`,
    50, y, { align: "center", width: 500 }
  );
  
  y += 14;
  doc.text(
    "This is a computer-generated invoice. No signature required.",
    50, y, { align: "center", width: 500 }
  );
}

// =============================================================================
// Report Drawing Functions
// =============================================================================

function drawReportCover(doc, workspaceName, monthKey, plan, modelName) {
  // Title
  doc.fontSize(36).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text("Monthly AI Report", 50, 150, { align: "center", width: 500 });
  
  // Workspace
  doc.fontSize(20).font("Helvetica").fillColor("#333333")
    .text(workspaceName, 50, 220, { align: "center", width: 500 });
  
  // Month
  doc.fontSize(16).font("Helvetica").fillColor("#666666")
    .text(monthKey, 50, 260, { align: "center", width: 500 });
  
  // Plan & Model
  doc.fontSize(14).font("Helvetica").fillColor("#666666")
    .text(`${plan} Plan • ${modelName}`, 50, 300, { align: "center", width: 500 });
  
  // Generated date
  doc.fontSize(12).font("Helvetica").fillColor("#999999")
    .text(`Generated on ${format(new Date(), "dd MMM yyyy")}`, 50, 350, { align: "center", width: 500 });
}

function drawSection(doc, title, content) {
  doc.fontSize(16).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text(title, 50, doc.y + 10);
  
  if (content) {
    doc.fontSize(11).font("Helvetica").fillColor("#333333")
      .text(content, 50, doc.y + 10, { width: 500, align: "justify" });
  }
  
  doc.moveDown(1);
}

function drawKPISection(doc, metrics) {
  doc.fontSize(16).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text("KPI Snapshot", 50, doc.y + 10);
  
  const kpis = [
    ["Conversations", metrics.conversations_total?.toLocaleString() || "—"],
    ["Resolution Rate", `${metrics.resolution_rate || "—"}%`],
    ["Leads Generated", metrics.leads_total?.toLocaleString() || "—"],
    ["Hot Leads", metrics.hot_leads?.toLocaleString() || "—"],
    ["Converted Leads", metrics.converted_leads?.toLocaleString() || "—"],
    ["Lead Conversion", `${metrics.lead_conversion_rate || "—"}%`],
    ["Avg Response", `${metrics.avg_response_seconds || "—"} sec`],
    ["Automation Success", `${metrics.automation_success_rate || "—"}%`],
  ];
  
  const y = doc.y + 15;
  kpis.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 50 + col * 270;
    const rowY = y + row * 40;
    
    doc.fontSize(10).font("Helvetica").fillColor("#666666")
      .text(label, x, rowY, { width: 150 });
    doc.fontSize(14).font("Helvetica-Bold").fillColor("#1a1a1a")
      .text(value, x, rowY + 18, { width: 150 });
  });
  
  doc.y = y + 100;
}

function drawChannelSplit(doc, metrics) {
  doc.fontSize(16).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text("Channel Split", 50, doc.y + 20);
  
  const channels = metrics.channel_split || {};
  const total = (channels.web_widget || 0) + (channels.whatsapp || 0) + (channels.instagram || 0);
  
  if (total > 0) {
    const items = [
      ["Web Widget", channels.web_widget, ((channels.web_widget / total) * 100).toFixed(1) + "%"],
      ["WhatsApp", channels.whatsapp, ((channels.whatsapp / total) * 100).toFixed(1) + "%"],
      ["Instagram", channels.instagram, ((channels.instagram / total) * 100).toFixed(1) + "%"],
    ];
    
    drawSimpleTable(doc, ["Channel", "Conversations", "Percentage"], items);
  }
}

function drawTopIntents(doc, metrics) {
  doc.fontSize(16).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text("Top Intents", 50, doc.y + 20);
  
  const intents = metrics.top_intents || [];
  if (intents.length > 0) {
    const items = intents.map((intent, i) => [
      String(i + 1),
      intent.intent,
      intent.count.toLocaleString(),
    ]);
    drawSimpleTable(doc, ["#", "Intent", "Count"], items);
  } else {
    doc.fontSize(11).font("Helvetica").fillColor("#666666")
      .text("No intent data available for this period.", 50, doc.y + 10);
  }
}

function drawListSection(doc, title, items) {
  doc.fontSize(14).font("Helvetica-Bold").fillColor("#1a1a1a")
    .text(title, 50, doc.y + 15);
  
  if (items && items.length > 0) {
    items.forEach((item, i) => {
      doc.fontSize(11).font("Helvetica").fillColor("#333333")
        .text(`${i + 1}. ${item}`, 70, doc.y + 8, { width: 460 });
    });
  } else {
    doc.fontSize(11).font("Helvetica").fillColor("#666666")
      .text("None", 70, doc.y + 8);
  }
  
  doc.moveDown(1);
}

function drawSimpleTable(doc, headers, rows) {
  const colWidths = [200, 150, 150];
  const startX = 50;
  let y = doc.y + 10;
  
  // Header
  doc.fontSize(10).font("Helvetica-Bold").fillColor("#ffffff");
  doc.rect(startX, y, 500, 25).fill("#1a1a1a");
  headers.forEach((header, i) => {
    doc.fillColor("#ffffff").text(header, startX + colWidths.slice(0, i).reduce((a, b) => a + b, 0) + 5, y + 6, { width: colWidths[i] });
  });
  y += 30;
  
  // Rows
  rows.forEach((row, rowIndex) => {
    const bgColor = rowIndex % 2 === 0 ? "#fafafa" : "#ffffff";
    doc.rect(startX, y, 500, 22).fill(bgColor);
    doc.fillColor("#333333").fontSize(9).font("Helvetica");
    row.forEach((cell, i) => {
      doc.text(String(cell), startX + colWidths.slice(0, i).reduce((a, b) => a + b, 0) + 5, y + 4, { width: colWidths[i] });
    });
    y += 25;
  });
  
  // Border
  doc.rect(startX, y - rows.length * 25 - 25, 500, rows.length * 25 + 25).strokeColor("#e0e0e0").stroke();
  
  doc.y = y + 15;
}

function formatCurrency(paise, currency = "INR") {
  const amount = paise / 100;
  if (currency === "INR") {
    return `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}
