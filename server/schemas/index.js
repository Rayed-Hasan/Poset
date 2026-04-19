// =============================================================================
// Zod Validation Schemas
// =============================================================================

import { z } from "zod";

// --- Reusable primitives ---
const uuid = z.string().uuid("Must be a valid UUID.");

// =============================================================================
// Param Schemas
// =============================================================================

export const UUIDParamSchema = z.object({
  id: uuid,
});

export const BotIdParamSchema = z.object({
  botId: uuid,
});

// =============================================================================
// Workspace Schemas
// =============================================================================

export const CreateWorkspaceSchema = z.object({
  name: z
    .string()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(255, "Workspace name must be at most 255 characters.")
    .trim(),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters.")
    .max(100, "Slug must be at most 100 characters.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase alphanumeric with hyphens only (e.g., 'my-company')."
    ),
  primary_channel: z.enum(["widget", "whatsapp", "both"]).optional(),
  signup_source: z.string().max(100).optional(),
});

const OnboardingStepsSchema = z.object({
  bot_created: z.boolean().optional(),
  kb_uploaded: z.boolean().optional(),
  widget_customized: z.boolean().optional(),
  widget_installed: z.boolean().optional(),
  whatsapp_connected: z.boolean().optional(),
});

export const UpdateWorkspaceSchema = z.object({
  name: z
    .string()
    .min(2)
    .max(255)
    .trim()
    .optional(),
  settings: z.record(z.unknown()).optional(),
  onboarding_completed: z.boolean().optional(),
  onboarding_steps_completed: OnboardingStepsSchema.optional(),
});

export const InviteMemberSchema = z.object({
  email: z.string().email("Must be a valid email address."),
  role: z.enum(["admin", "member", "viewer"]).default("member"),
});

// =============================================================================
// Bot Schemas
// =============================================================================

export const CreateBotSchema = z.object({
  name: z
    .string()
    .min(1, "Bot name is required.")
    .max(255, "Bot name must be at most 255 characters.")
    .trim(),
  persona_prompt: z
    .string()
    .min(10, "Persona prompt must be at least 10 characters.")
    .max(5000, "Persona prompt must be at most 5000 characters.")
    .trim(),
  fallback_message: z
    .string()
    .max(1000)
    .trim()
    .optional(),
  widget_config: z.record(z.unknown()).optional(),
});

export const UpdateBotSchema = z.object({
  name: z.string().min(1).max(255).trim().optional(),
  persona_prompt: z.string().min(10).max(5000).trim().optional(),
  fallback_message: z.string().max(1000).trim().optional(),
  widget_config: z.record(z.unknown()).optional(),
  is_active: z.boolean().optional(),
  guardrails: z.object({
    never: z.array(z.string()).optional().default([]),
    always: z.array(z.string()).optional().default([]),
    escalate_topics: z.array(z.string()).optional().default([]),
  }).optional(),
});

// =============================================================================
// Message Schemas
// =============================================================================

const MessageHistoryItem = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(5000),
});

export const DashboardMessageSchema = z.object({
  message: z
    .string()
    .min(1, "Message is required.")
    .max(2000, "Message must be at most 2000 characters.")
    .trim(),
  bot_id: uuid,
  conversation_id: uuid.optional(),
  conversation_history: z.array(MessageHistoryItem).max(20).optional().default([]),
});

export const WidgetMessageSchema = z.object({
  message: z
    .string()
    .min(1, "Message is required.")
    .max(2000, "Message must be at most 2000 characters.")
    .trim(),
  visitor_id: z.string().min(1).max(255),
  conversation_history: z.array(MessageHistoryItem).max(20).optional().default([]),
});

// =============================================================================
// Knowledge Base Schemas
// =============================================================================

export const CreateKnowledgeSchema = z.object({
  bot_id: uuid,
  question: z
    .string()
    .min(1, "Question is required.")
    .max(500, "Question must be at most 500 characters.")
    .trim(),
  answer: z
    .string()
    .min(1, "Answer is required.")
    .max(2000, "Answer must be at most 2000 characters.")
    .trim(),
});
