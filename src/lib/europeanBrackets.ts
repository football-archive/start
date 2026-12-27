// Published bracket seasons: shared by tournament pages and viewer routes.
const bracketSeasons = {
  ucl: ["2023-24", "2024-25", "2025-26"],
  uel: ["2020-21", "2021-22", "2022-23", "2023-24", "2024-25", "2025-26"],
  ecl: ["2023-24", "2024-25", "2025-26"],
} as const;

type EuropeanBracketCompetition = keyof typeof bracketSeasons;

export function getEuropeanBracketSeasons(competition: EuropeanBracketCompetition): readonly string[] {
  return bracketSeasons[competition];
}

export function hasEuropeanBracket(competition: EuropeanBracketCompetition, season: string): boolean {
  return getEuropeanBracketSeasons(competition).includes(season);
}

export function getEuropeanBracketSrc(competition: EuropeanBracketCompetition, season: string): string {
  return `/images/brackets/${competition}-${season}.svg`;
}
