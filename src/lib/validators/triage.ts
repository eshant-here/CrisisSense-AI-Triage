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
