// =============================================================================
// Audit Log Routes — View security-sensitive events
// routes/auditLogs.js
// =============================================================================

import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabaseClient.js";
import { verifyJWT, requireWorkspace, requireRole } from "../middleware/auth.js";
import { validateQuery } from "../middleware/validate.js";
import { AppError } from "../middleware/errorHandler.js";

const router = Router();

const AuditLogQuerySchema = z.object({
  action: z.string().max(100).optional(),
  resource_type: z.string().max(50).optional(),
  resource_id: z.string().uuid().optional(),
  user_id: z.string().uuid().optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

// =============================================================================
// GET /api/audit-logs — List audit events (admin only)
// =============================================================================
router.get(
  "/",
  verifyJWT,
  requireWorkspace,
  requireRole("admin"),
  validateQuery(AuditLogQuerySchema),
  async (req, res, next) => {
    try {
      const {
        action,
        resource_type,
        resource_id,
        user_id,
        from,
        to,
        page,
        limit,
      } = req.query;

      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("audit_logs")
        .select(
          "id, action, resource_type, resource_id, metadata, ip_address, created_at, user_id, users ( id, email, full_name )",
          { count: "exact" }
        )
        .eq("workspace_id", req.workspaceId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (action) query = query.eq("action", action);
      if (resource_type) query = query.eq("resource_type", resource_type);
      if (resource_id) query = query.eq("resource_id", resource_id);
      if (user_id) query = query.eq("user_id", user_id);
      if (from) query = query.gte("created_at", from);
      if (to) query = query.lte("created_at", to);

      const { data, error, count } = await query;

      if (error) {
        throw new AppError("Failed to fetch audit logs.", 500);
      }

      return res.status(200).json({
        data: data ?? [],
        total: count ?? 0,
        page,
        limit,
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
