import { z } from "zod";

export const URGENCY_LEVELS = ["Critical", "High", "Medium", "Low"] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

export const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 1,
  High: 2,
  Medium: 3,
  Low: 4,
};

export const extractionSchema = z.object({
  language: z.string().min(1).max(40),
  location: z.string().trim().min(1).max(255).nullable(),
  people_count: z.number().int().min(0).max(100000).nullable(),
  injuries: z.string().trim().min(1).max(500).nullable(),
  resources_needed: z.array(z.string().trim().min(1).max(64)).max(15),
  urgency: z.enum(URGENCY_LEVELS),
  confidence: z.number().min(0).max(1),
  reason: z.string().trim().min(3).max(600),
});

export type TriageExtractionData = z.infer<typeof extractionSchema>;

export const singleTriageRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(3, "Message text must contain at least 3 characters")
    .max(4000, "Message text cannot exceed 4000 characters"),
  source_channel: z.enum(["MANUAL", "BULK", "VOICE", "REPLAY"]).optional().default("MANUAL"),
});

export const bulkTriageRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        text: z.string().trim().min(3).max(4000),
      })
    )
    .min(1, "At least one message is required")
    .max(50, "Bulk batches cannot exceed 50 messages per request"),
  source_channel: z.enum(["MANUAL", "BULK", "VOICE", "REPLAY"]).optional().default("BULK"),
});

export const verifyIncidentSchema = z.object({
  action_type: z.enum(["CONFIRM", "EDIT", "REJECT"]),
  edits: z
    .object({
      urgency: z.enum(URGENCY_LEVELS).optional(),
      location_verified: z.string().trim().min(1).max(255).nullable().optional(),
      latitude: z.number().min(-90).max(90).nullable().optional(),
      longitude: z.number().min(-180).max(180).nullable().optional(),
      people_count: z.number().int().min(0).max(100000).nullable().optional(),
      injuries_summary: z.string().trim().max(500).nullable().optional(),
      resources_needed: z.array(z.string().trim().min(1).max(64)).max(15).optional(),
      reason: z.string().trim().min(3).max(600).optional(),
    })
    .optional(),
  operator_note: z.string().trim().max(1000).optional(),
});

export const incidentsQuerySchema = z.object({
  urgency: z
    .string()
    .trim()
    .max(64)
    .optional()
    .refine(
      (val) =>
        !val ||
        val
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .every((item) => (URGENCY_LEVELS as readonly string[]).includes(item)),
      "Invalid urgency filter value"
    ),
  verification_status: z
    .enum(["PENDING_REVIEW", "CONFIRMED", "EDITED", "REJECTED"])
    .optional(),
  needs_human_verification: z.enum(["true", "false"]).optional(),
  status: z.enum(["OPEN", "IN_REVIEW", "RESOLVED", "REJECTED"]).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export const auditLogsQuerySchema = z.object({
  action_type: z.enum(["CONFIRM", "EDIT", "REJECT"]).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(25),
});

export const messagesQuerySchema = z.object({
  incident_id: z.string().uuid("Invalid UUID format for incident_id").optional(),
  batch_id: z.string().uuid("Invalid UUID format for batch_id").optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export const createReplaySessionSchema = z.object({
  speed_multiplier: z
    .number()
    .refine((n) => n === 1 || n === 2 || n === 5, "speed_multiplier must be 1, 2, or 5")
    .optional()
    .default(1),
  scenario_name: z.string().trim().min(1).max(80).optional(),
});

export const stepReplaySessionSchema = z.object({
  count: z.coerce.number().int().min(1).max(5).default(1),
});
