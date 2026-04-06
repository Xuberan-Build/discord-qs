export interface MemberState {
  discord_id: string;
  username: string;
  name_detected: string | null;
  joined_at: string;

  // Gate
  agreements_acknowledged: boolean;
  agreements_timestamp: string | null;
  role: string;

  // Stage 1
  introduced: boolean;
  intro_content: string | null;
  intro_timestamp: string | null;
  keywords_detected: string[] | null;

  // Stage 2
  doctrine_engaged: boolean;
  doctrine_response: string | null;
  doctrine_timestamp: string | null;

  // Stage 3
  rite_link_clicked: boolean;
  rite_purchased: boolean;
  rite_purchased_product: string | null;
  rite_purchase_timestamp: string | null;
  rite_results_posted: boolean;

  // Stage 4
  day10_replied: boolean;
  day10_response: string | null;
  day10_timestamp: string | null;

  // Psychological profile
  hesitation_type: 'confusion' | 'overwhelm' | 'avoidance' | 'skepticism' | 'high_agency' | null;
  member_type: 'operator' | 'creator' | 'seeker' | null;
  escalate_to_austin: boolean;
  escalation_reason: string | null;

  // Sequence state
  sequence_stage: number;
  sequence_complete: boolean;
  last_message_sent: string | null;
  engaged: boolean;

  // ATL
  atl_member: boolean;
}

export type MemberUpdate = Partial<MemberState>;
