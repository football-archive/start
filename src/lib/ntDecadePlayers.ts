import { readOptionalDataCsv } from "./dataCsv";

export type NtDecadePlayerRow = {
  country: string;
  decade: string;
  player1: string;
  player2: string;
  player3: string;
  player4: string;
  player5: string;
  player6: string;
  player7: string;
};

let cache: NtDecadePlayerRow[] | null = null;

export function loadNtDecadePlayers(): NtDecadePlayerRow[] {
  if (cache !== null) return cache;

  cache = readOptionalDataCsv("nt_decade_players.csv") as NtDecadePlayerRow[];

  return cache;
}
