import { createClient } from "@supabase/supabase-js";
import type { MemberUpdate } from "./types.js";

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function getMemberState(discordId: string) {
  const { data, error } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("discord_id", discordId)
    .single();
  if (error) return null;
  return data;
}

export async function updateMemberState(discordId: string, updates: MemberUpdate) {
  const { error } = await supabase
    .from("member_sequences")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("discord_id", discordId);
  if (error) console.error(`[db] updateMemberState failed for ${discordId}:`, error.message);
}

export async function upsertMember(discordId: string, data: Partial<MemberUpdate>) {
  const { error } = await supabase
    .from("member_sequences")
    .upsert({ discord_id: discordId, ...data }, { onConflict: "discord_id" });
  if (error) console.error(`[db] upsertMember failed for ${discordId}:`, error.message);
}

// Returns all members who are due for a given stage and haven't completed the sequence
export async function getMembersDueForStage(stage: number) {
  const { data, error } = await supabase
    .from("member_sequences")
    .select("*")
    .eq("sequence_stage", stage)
    .eq("sequence_complete", false);
  if (error) { console.error("[db] getMembersDueForStage:", error.message); return []; }
  return data ?? [];
}

// Look up the QS user linked to a discord_id
export async function getLinkedQSUser(discordId: string) {
  const { data } = await supabase
    .from("users")
    .select("id, name, email, stripe_customer_id")
    .eq("discord_id", discordId)
    .single();
  return data;
}

// Log a Discord activity event — append-only CRM record
export async function logActivity(
  discordId: string,
  eventType: string,
  eventData: Record<string, any> = {},
  stage?: number
): Promise<void> {
  // Resolve user_id if linked
  const { data: user } = await supabase
    .from("users")
    .select("id")
    .eq("discord_id", discordId)
    .single();

  const { error } = await supabase.from("discord_activity").insert({
    discord_id:     discordId,
    user_id:        user?.id ?? null,
    event_type:     eventType,
    event_data:     eventData,
    sequence_stage: stage ?? null,
  });
  if (error) console.error(`[db] logActivity failed (${eventType}):`, error.message);
}

// Get actual Rites completion from product_sessions (ground truth)
export async function getRiteCompletion(discordId: string): Promise<{ slug: string; pct: number; completedAt: string | null }[]> {
  const user = await getLinkedQSUser(discordId);
  if (!user) return [];

  const { data: sessions } = await supabase
    .from("product_sessions")
    .select("product_slug, current_step, total_steps, completed_at, last_activity_at")
    .eq("user_id", user.id);

  return (sessions ?? []).map((s) => ({
    slug:        s.product_slug,
    pct:         s.total_steps > 0 ? Math.round((s.current_step / s.total_steps) * 100) : 0,
    completedAt: s.completed_at,
  }));
}

// Get beta participant record if exists
export async function getBetaStatus(discordId: string) {
  const user = await getLinkedQSUser(discordId);
  if (!user) return null;

  const { data } = await supabase
    .from("beta_participants")
    .select("status, current_rite, total_completion_percentage, perception_completed_count, orientation_completed_count, declaration_completed_count, conversion_decision")
    .eq("user_id", user.id)
    .single();

  return data;
}

// Check if a discord member has purchased any Rite via QS
export async function getRitePurchases(discordId: string) {
  const user = await getLinkedQSUser(discordId);
  if (!user) return [];
  const riteSlugPattern = [
    "perception-rite-scan-1","perception-rite-scan-2","perception-rite-scan-3",
    "perception-rite-scan-4","perception-rite-scan-5",
    "personal-alignment","business-alignment","brand-alignment",
    "declaration-rite-life-vision","declaration-rite-business-model","declaration-rite-strategic-path",
  ];
  const { data } = await supabase
    .from("product_access")
    .select("product_slug, completed_at, purchase_source")
    .eq("user_id", user.id)
    .in("product_slug", riteSlugPattern);
  return data ?? [];
}
