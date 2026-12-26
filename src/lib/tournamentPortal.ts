import { readTournamentCsv } from "./tournamentPageData";
import { loadCallups } from "./callups";

export const afcPortalYears = ["2027", "2023", "2019", "2015", "2011", "2007", "2004", "2000"];
export type PortalCompetition = "WC" | "EURO" | "AFC";

export function getTournamentPortalRows(competition: PortalCompetition) {
  const groups = readTournamentCsv("tournament_groups_master.csv").filter(r => r.tournament === competition && r.stage === "group");
  const callups = loadCallups().filter(r => String(r.competition ?? "").toUpperCase() === competition);
  const routeCountry = (value: unknown) => {
    const name = String(value ?? "").trim();
    return competition === "WC" ? name : name.replace(/　/g, " ").replace(/\s+/g, " ");
  };
  const rosterPaths = new Set(callups.map(r => `${String(r.edition ?? "").trim()}|||${routeCountry(r.country)}`));
  const years = competition === "WC"
    ? [...new Set(callups.map(r => String(r.edition ?? "").trim()).filter(Boolean))]
    : competition === "EURO"
      ? [...new Set(groups.filter(r => /^\d{4}$/.test(r.edition)).map(r => r.edition))]
      : afcPortalYears;
  const meta = readTournamentCsv("nt_tournament_meta.csv").filter(r => r.competition === competition);
  const countries = new Map(readTournamentCsv("country_master.csv").map(r => [r.country_key, r.country_name_ja]));
  const finals = readTournamentCsv("competition_schedule_and_results.csv").filter(r => r.competition === competition && r.stage === "Final");
  return [...years].sort((a,b) => Number(b)-Number(a)).map(year => {
    const records = meta.filter(r => r.edition === year);
    const hosts = [...new Set(records.map(r => r.host_ja.trim()).filter(Boolean))];
    const winner = records.find(r => r.result_ja === "優勝");
    let champion = winner ? countries.get(winner.team_slug) || "" : "";
    const final = finals.find(r => r.edition === year);
    if (!champion && final && final.home_score.trim() && final.away_score.trim()) {
      const h = Number(final.home_score), a = Number(final.away_score);
      if (h !== a) champion = h > a ? final.home : final.away;
      else if (final.home_score_pk.trim() && final.away_score_pk.trim()) {
        const hp = Number(final.home_score_pk), ap = Number(final.away_score_pk);
        if (hp !== ap) champion = hp > ap ? final.home : final.away;
      }
    }
    const participantCount = new Set(groups.filter(r => r.edition === year).map(r => `${r.group}:${r.slot}`)).size;
    const country = routeCountry(champion);
    const championHref = country && rosterPaths.has(`${year}|||${country}`)
      ? `/${competition.toLowerCase()}/${year}/team/${encodeURIComponent(country)}/` : null;
    return { year, participantCount, championHref, host: hosts.length === 1 ? hosts[0] : competition === "AFC" && year === "2027" ? "サウジアラビア" : "—", champion: champion || "—", href: `/${competition.toLowerCase()}/${year}/` };
  });
}
