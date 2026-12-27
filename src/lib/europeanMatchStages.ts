// Schedule stage names are independent of standings CSV stage keys.
export type EuropeanMatchStage = "league_phase" | "group_stage" | "second_group_stage" | "knockout" | "qualifying" | "unknown";
export function classifyEuropeanMatchStage(value: unknown): EuropeanMatchStage {
  switch (String(value ?? "").trim()) {
    case "League Phase": return "league_phase";
    case "Group Stage": case "First Group Stage": return "group_stage";
    case "Second Group Stage": return "second_group_stage";
    case "KPプレーオフ": case "Knockout Phase Play-offs": case "Round 32": case "Round 16": case "Quarter-Final": case "Semi-Final": case "Final": return "knockout";
    case "Qualifying Play-offs": case "Qualifying Round 1": case "Qualifying Round 2": case "Qualifying Round 3": case "Preliminary Round": return "qualifying";
    default: return "unknown";
  }
}
export function splitEuropeanMatches<T extends {stage: string}>(matches: T[]) {
  const leaguePhase: T[] = [], groupStage: T[] = [], secondGroupStage: T[] = [], knockout: T[] = [], qualifying: T[] = [], unknown: T[] = [];
  const buckets = {league_phase: leaguePhase, group_stage: groupStage, second_group_stage: secondGroupStage, knockout, qualifying, unknown};
  for (const match of matches) buckets[classifyEuropeanMatchStage(match.stage)].push(match);
  return {leaguePhase, groupStage, secondGroupStage, knockout, qualifying, unknown};
}
