import { z } from 'zod';

import type { LocalSlot, Slot } from '@/lib/rewards/catalog';
import type { PatternColors } from '@/lib/rewards/palettes';

export const FEEDBACK_KINDS = ['styles', 'general'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_LAYOUTS = ['mobile', 'desktop'] as const;
export type FeedbackLayout = (typeof FEEDBACK_LAYOUTS)[number];

export const FEEDBACK_STYLE_PARTS = [
  { id: 'keyboard', label: 'Keyboard' },
  { id: 'tiles', label: 'Tiles' },
  { id: 'board', label: 'Board' },
  { id: 'theme', label: 'Theme' },
  { id: 'banner', label: 'Banner' },
  { id: 'frame', label: 'Frame' },
  { id: 'text', label: 'Text / names' },
  { id: 'buttons', label: 'Buttons / UI' },
] as const;

export type FeedbackStylePart = (typeof FEEDBACK_STYLE_PARTS)[number]['id'];
const STYLE_PART_IDS = FEEDBACK_STYLE_PARTS.map((p) => p.id) as [FeedbackStylePart, ...FeedbackStylePart[]];

export const FEEDBACK_VISIBILITY_ISSUES = [
  { id: 'too-dark', label: 'Too dark' },
  { id: 'too-bright', label: 'Too bright' },
  { id: 'low-contrast', label: 'Low contrast' },
  { id: 'hard-to-read', label: 'Hard to read' },
  { id: 'layout-clip', label: 'Cut off / overlap' },
  { id: 'other', label: 'Other' },
] as const;

export type FeedbackVisibilityIssue = (typeof FEEDBACK_VISIBILITY_ISSUES)[number]['id'];
const VISIBILITY_ISSUE_IDS = FEEDBACK_VISIBILITY_ISSUES.map((i) => i.id) as [
  FeedbackVisibilityIssue,
  ...FeedbackVisibilityIssue[],
];

const patternColorsSchema = z
  .object({
    primary: z.string().max(32),
    secondary: z.string().max(32),
  })
  .nullable()
  .optional();

const slotRecordSchema = z.object({
  theme: z.string().max(64),
  frame: z.string().max(64),
  tiles: z.string().max(64),
  keys: z.string().max(64),
  paper: z.string().max(64),
  ink: z.string().max(64),
  title: z.string().max(64),
  banner: z.string().max(64),
});

export const feedbackStylesPayloadSchema = z.object({
  colorMode: z.enum(['light', 'dark']),
  themeSetting: z.enum(['light', 'dark', 'system']).optional(),
  affectedParts: z.array(z.enum(STYLE_PART_IDS)).min(1).max(8),
  issue: z.enum(VISIBILITY_ISSUE_IDS),
  equipped: slotRecordSchema,
  equippedNames: slotRecordSchema.optional(),
  customColors: z
    .object({
      frame: patternColorsSchema,
      banner: patternColorsSchema,
    })
    .optional(),
  randomEnabled: z
    .object({
      theme: z.boolean(),
      tiles: z.boolean(),
      keys: z.boolean(),
      paper: z.boolean(),
    })
    .optional(),
});

export const feedbackSubmitSchema = z
  .object({
    kind: z.enum(FEEDBACK_KINDS),
    reportedLayout: z.enum(FEEDBACK_LAYOUTS),
    detectedLayout: z.enum(FEEDBACK_LAYOUTS),
    viewport: z
      .object({
        width: z.number().int().min(0).max(10000),
        height: z.number().int().min(0).max(10000),
      })
      .optional(),
    message: z
      .string()
      .max(1000)
      .transform((v) => v.trim())
      .optional()
      .default(''),
    styles: feedbackStylesPayloadSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.kind === 'styles' && !data.styles) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['styles'],
        message: 'Pick at least one affected part and issue.',
      });
    }
    if (data.kind === 'general' && data.message.length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['message'],
        message: 'Write a short note before sending.',
      });
    }
  });

export type FeedbackSubmitInput = z.infer<typeof feedbackSubmitSchema>;

export interface FeedbackEntry {
  id: string;
  kind: FeedbackKind;
  status: 'open' | 'resolved';
  createdAtIso: string;
  user: {
    uid: string;
    username: string;
    email: string | null;
    isGuest: boolean;
  };
  layout: {
    reported: FeedbackLayout;
    detected: FeedbackLayout;
    viewport?: { width: number; height: number } | null;
  };
  message: string;
  styles: {
    colorMode: 'light' | 'dark';
    themeSetting?: 'light' | 'dark' | 'system';
    affectedParts: FeedbackStylePart[];
    issue: FeedbackVisibilityIssue;
    equipped: Record<Slot, string>;
    equippedNames?: Record<Slot, string>;
    customColors?: {
      frame?: PatternColors | null;
      banner?: PatternColors | null;
    };
    randomEnabled?: Record<LocalSlot, boolean>;
  } | null;
}

export const STYLE_PART_LABEL: Record<FeedbackStylePart, string> = Object.fromEntries(
  FEEDBACK_STYLE_PARTS.map((p) => [p.id, p.label])
) as Record<FeedbackStylePart, string>;

export const VISIBILITY_ISSUE_LABEL: Record<FeedbackVisibilityIssue, string> = Object.fromEntries(
  FEEDBACK_VISIBILITY_ISSUES.map((i) => [i.id, i.label])
) as Record<FeedbackVisibilityIssue, string>;
