// Keyword detection and psychological pattern analysis

export type HesitationType = 'confusion' | 'overwhelm' | 'avoidance' | 'skepticism' | 'high_agency';

// ─── Intro keyword detection ──────────────────────────────────────────────────

const introKeywords = {
  business: ['business', 'company', 'brand', 'startup', 'agency', 'studio'],
  project:  ['building', 'launching', 'working on', 'project', 'product'],
  domain:   ['coaching', 'marketing', 'design', 'health', 'music', 'tech', 'real estate', 'art', 'creative', 'content', 'gallery'],
  atl:      ['atlanta', 'atl', 'buckhead', 'midtown', 'decatur', 'alpharetta'],
  revenue:  ['revenue', 'clients', 'income', '$', 'k/mo', 'sales'],
  high_agency: ['currently', 'scaling', 'launched', 'running', 'operating'],
};

export interface IntroAnalysis {
  keywords: string[];
  projectHint: string | null;
  domainHint: string | null;
  atl: boolean;
  highAgency: boolean;
}

export function analyzeIntro(text: string): IntroAnalysis {
  const lower = text.toLowerCase();
  const found: string[] = [];

  for (const [category, words] of Object.entries(introKeywords)) {
    for (const word of words) {
      if (lower.includes(word)) {
        found.push(category);
        break;
      }
    }
  }

  // Try to extract a project hint (word after "building", "launching", etc.)
  let projectHint: string | null = null;
  const projectMatch = lower.match(/(?:building|launching|working on)\s+([a-z0-9\s]{2,30}?)(?:\.|,|$)/);
  if (projectMatch) projectHint = projectMatch[1].trim();

  // Try to extract a domain hint
  let domainHint: string | null = null;
  for (const word of introKeywords.domain) {
    if (lower.includes(word)) { domainHint = word; break; }
  }

  return {
    keywords: [...new Set(found)],
    projectHint,
    domainHint,
    atl: found.includes('atl'),
    highAgency: found.includes('high_agency') || found.includes('revenue'),
  };
}

// ─── Hesitation pattern detection ────────────────────────────────────────────

const hesitationPatterns: Record<HesitationType, string[]> = {
  confusion:   ['not sure', 'figuring out', 'unclear', "don't fully", 'still trying', 'not certain', "don't know", 'confused'],
  overwhelm:   ['busy', 'a lot going on', 'too much', 'juggling', 'scattered', 'everywhere', 'overwhelmed', 'swamped'],
  avoidance:   ['soon', 'later', 'eventually', 'been meaning', 'not ready', 'almost', 'planning to', 'going to'],
  skepticism:  ['how is this different', 'seen this before', 'not sure this applies', "doesn't work for me", 'prove it', 'what makes this'],
  high_agency: ['revenue', 'clients', 'scaling', 'currently building', 'launching', 'k/mo', 'operating', 'team', 'we have', 'we are'],
};

export function detectHesitation(text: string): HesitationType | null {
  const lower = text.toLowerCase();
  const scores: Record<HesitationType, number> = {
    confusion: 0, overwhelm: 0, avoidance: 0, skepticism: 0, high_agency: 0,
  };

  for (const [type, patterns] of Object.entries(hesitationPatterns) as [HesitationType, string[]][]) {
    for (const pattern of patterns) {
      if (lower.includes(pattern)) scores[type]++;
    }
  }

  // Pick strongest signal
  const sorted = (Object.entries(scores) as [HesitationType, number][])
    .filter(([, score]) => score > 0)
    .sort(([, a], [, b]) => b - a);

  return sorted.length > 0 ? sorted[0][0] : null;
}

// ─── Escalation logic ─────────────────────────────────────────────────────────

export interface EscalationSignal {
  shouldEscalate: boolean;
  priority: 'high' | 'medium' | 'low' | null;
  reason: string | null;
}

export function assessEscalation(
  hesitation: HesitationType | null,
  text: string,
  memberState: { atl_member: boolean; rite_purchased: boolean; introduced: boolean }
): EscalationSignal {
  const lower = text.toLowerCase();

  if (hesitation === 'high_agency') {
    return { shouldEscalate: true, priority: 'high', reason: 'high_agency pattern detected' };
  }
  if (/\$[\d,]+|\d+k\s*\/?\s*mo|\d+\s*clients/i.test(text)) {
    return { shouldEscalate: true, priority: 'high', reason: 'revenue numbers mentioned' };
  }
  if (lower.includes('partnership') || lower.includes('cohort') || lower.includes('vcap')) {
    return { shouldEscalate: true, priority: 'high', reason: 'direct question about partnership/cohort/VCAP' };
  }
  if (memberState.atl_member) {
    return { shouldEscalate: true, priority: 'high', reason: 'ATL member — dinner party routing' };
  }
  if (hesitation === 'skepticism') {
    return { shouldEscalate: true, priority: 'medium', reason: 'skepticism pattern — engaged, testing authority' };
  }
  if (hesitation === 'overwhelm' && text.length > 200) {
    return { shouldEscalate: true, priority: 'medium', reason: 'detailed overwhelm — systems thinker, coachable' };
  }

  return { shouldEscalate: false, priority: null, reason: null };
}
