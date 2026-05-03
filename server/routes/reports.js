// =============================================================================
// Monthly Reports Routes
// routes/reports.js
// =============================================================================

import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateBody, validateParams, validateQuery } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";
import { requirePlanAtLeast } from "../middleware/planGuard.js";
import { getPreviousMonthKey } from "../services/reports/monthlyReportService.js";
import { getMonthlyReportAnalytics } from "../services/reports/reportAnalyticsService.js";
import { enqueueWorkspaceMonthlyReportJob } from "../services/reports/reportQueue.js";
import { buildMonthlyReportPdf } from "../services/reports/reportPdfService.js";
import { logger, getRequestId } from "../lib/logger.js";

const router = Router();

const MonthKeySchema = z
  .string()
  .regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/, "month_key must use YYYY-MM format");

const MonthlyListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(36).default(12),
});

const MonthKeyParamSchema = z.object({
  monthKey: MonthKeySchema,
});

const GenerateMonthlyReportSchema = z.object({
  month_key: MonthKeySchema.optional(),
  force: z.boolean().default(false),
});

const requireGrowthOrHigher = requirePlanAtLeast("growth", {
  featureName: "Monthly reports",
});

// =============================================================================
// GET /api/reports/monthly
// =============================================================================
router.get(
  "/monthly",
  verifyJWT,
  requireWorkspace,
  requireGrowthOrHigher,
  validateQuery(MonthlyListQuerySchema),
  async (req, res, next) => {
    try {
      const { limit } = req.query;

      const { data, error } = await supabaseAdmin
        .from("monthly_reports")
        .select(
          "id, month_key, plan, model_name, status, metrics_snapshot, report_json, generated_at, email_sent_at, error_message, created_at"
        )
        .eq("workspace_id", req.workspaceId)
        .order("month_key", { ascending: false })
        .limit(limit);

      if (error) {
        throw new AppError("Failed to fetch monthly reports.", 500);
      }

      return res.status(200).json({ data: data || [] });
    } catch (err) {
      return next(err);
    }
  }
);

// =============================================================================
// GET /api/reports/monthly/:monthKey
// =============================================================================
router.get(
  "/monthly/:monthKey",
  verifyJWT,
  requireWorkspace,
  requireGrowthOrHigher,
  validateParams(MonthKeyParamSchema),
  async (req, res, next) => {
    try {
      const { data, error } = await supabaseAdmin
        .from("monthly_reports")
        .select("*")
        .eq("workspace_id", req.workspaceId)
        .eq("month_key", req.params.monthKey)
        .maybeSingle();

      if (error) {
        throw new AppError("Failed to fetch monthly report.", 500);
      }

      if (!data) {
        throw new AppError("Monthly report not found.", 404, "NOT_FOUND");
      }

      return res.status(200).json({ data });
    } catch (err) {
      return next(err);
    }
  }
);

// =============================================================================
// GET /api/reports/monthly/:monthKey/analytics
// =============================================================================
router.get(
  "/monthly/:monthKey/analytics",
  verifyJWT,
  requireWorkspace,
  requireGrowthOrHigher,
  validateParams(MonthKeyParamSchema),
  async (req, res, next) => {
    try {
      const analytics = await getMonthlyReportAnalytics({
        workspaceId: req.workspaceId,
        monthKey: req.params.monthKey,
      });

      return res.status(200).json({ data: analytics });
    } catch (err) {
      if (err?.message === "Monthly report not found.") {
        return next(new AppError("Monthly report not found.", 404, "NOT_FOUND"));
      }
      return next(err);
    }
  }
);

// =============================================================================
// GET /api/reports/monthly/:monthKey/pdf
// =============================================================================
router.get(
  "/monthly/:monthKey/pdf",
  verifyJWT,
  requireWorkspace,
  requireGrowthOrHigher,
  validateParams(MonthKeyParamSchema),
  async (req, res, next) => {
    try {
      const { data: report, error } = await supabaseAdmin
        .from("monthly_reports")
        .select("*")
        .eq("workspace_id", req.workspaceId)
        .eq("month_key", req.params.monthKey)
        .maybeSingle();

      if (error) {
        throw new AppError("Failed to fetch monthly report.", 500);
      }

      if (!report) {
        throw new AppError("Monthly report not found.", 404, "NOT_FOUND");
      }

      if (report.status !== "completed") {
        throw new AppError("Monthly report is not ready for download.", 409, "REPORT_NOT_READY");
      }

      const { data: workspace, error: workspaceError } = await supabaseAdmin
        .from("workspaces")
        .select("name")
        .eq("id", req.workspaceId)
        .single();

      if (workspaceError) {
        throw new AppError("Failed to load workspace.", 500);
      }

      const analytics = await getMonthlyReportAnalytics({
        workspaceId: req.workspaceId,
        monthKey: req.params.monthKey,
      });

      const pdfBuffer = await buildMonthlyReportPdf({
        workspaceName: workspace?.name || "Workspace",
        report,
        analytics,
      });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="velora_report_${req.params.monthKey}.pdf"`
      );

      return res.status(200).send(pdfBuffer);
    } catch (err) {
      return next(err);
    }
  }
);

// =============================================================================
// POST /api/reports/monthly/generate
// =============================================================================
router.post(
  "/monthly/generate",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  requireGrowthOrHigher,
  validateBody(GenerateMonthlyReportSchema),
  async (req, res, next) => {
    try {
      const monthKey = req.body.month_key || getPreviousMonthKey();
      const force = Boolean(req.body.force);

      const job = await enqueueWorkspaceMonthlyReportJob({
        workspaceId: req.workspaceId,
        monthKey,
        force,
        requestedBy: req.user.id,
      });

      logger.info(
        {
          requestId: getRequestId(req),
          workspaceId: req.workspaceId,
          monthKey,
          force,
          jobId: job.id,
        },
        "[reports] Monthly report generation queued"
      );

      return res.status(202).json({
        data: {
          queued: true,
          month_key: monthKey,
          job_id: job.id,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
