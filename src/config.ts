// Central config — all hardcoded strings live here

export const CHANNELS = {
  AGREEMENTS:    "community-agreements",
  DOCTRINE:      "doctrine",
  INTRODUCTIONS: "introductions",
  RITES:         "rites-of-passage",
  LOG:           "bot-logger",
  MODERATOR:     "moderator-only",
} as const;

export const ROLES = {
  INITIATE: "Initiate",
} as const;

export const EMOJI = {
  CONFIRM: "✅",
} as const;

export const TIMING = {
  DAY_MS:             24 * 60 * 60 * 1000,
  RENUDGE_DAYS:       3,
  BETA_OFFER_START:   7,
  BETA_OFFER_END:     10,
  STAGE2_TRIGGER:     2,
  STAGE3_TRIGGER:     5,
  STAGE4_TRIGGER:     10,
} as const;
