import { readOptionalDataCsv } from "./dataCsv";

export type ClubDecadePlayerRow = {
  club_key: string;
  decade: string;
  player1: string;
  player2: string;
  player3: string;
  player4: string;
  player5: string;
};

let cache: ClubDecadePlayerRow[] | null = null;

export function loadClubDecadePlayers(): ClubDecadePlayerRow[] {
  if (cache !== null) return cache;

  cache = readOptionalDataCsv("club_decade_players.csv") as ClubDecadePlayerRow[];

  return cache;
}
