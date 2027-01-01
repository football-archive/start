import fs from "node:fs";
import { readDataCsv, dataCsvPath } from "./dataCsv";
import {
  normalizePlayerName as norm,
  playerIdentity as identity,
} from "./playerIdentity";
const read = (n: string) => readDataCsv(n + ".csv");
let stamp = "";
let cache: ReturnType<typeof build> | undefined;
function build() {
  const masters = read("player_master"),
    owners = new Map<string, Set<string>>(),
    names = new Map<string, Set<string>>(),
    visible = new Set<string>();
  const add = (map: Map<string, Set<string>>, k: string, v: string) => {
    if (!k || !v) return;
    if (!map.has(k)) map.set(k, new Set());
    map.get(k)!.add(v);
  };
  for (const m of masters) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.player_key)) continue;
    if (import.meta.env.DEV || /^true$/i.test(m.is_public))
      visible.add(m.player_key);
    for (const n of [m.name_en, ...(m.aliases || "").split("|")])
      add(owners, identity(n, m.birth_date), m.player_key);
  }
  const unique = (s?: Set<string>) => (s?.size === 1 ? [...s][0] : "");
  if (visible.size) {
    for (const r of [
      ...read("name_map"),
      ...read("club_squads_site"),
      ...read("callups_site"),
      ...masters,
    ]) {
      const id = identity(r.name_en, r.birth_date);
      if (!id) continue;
      const owner = unique(owners.get(id)) || id;
      add(names, norm(r.name_ja), owner);
      add(names, norm(r.name_en), owner);
    }
  }
  return { owners, names, visible, unique };
}
export function playerHref(name: unknown, birth?: unknown) {
  if (import.meta.env.DEV) {
    const next = [
      "player_master",
      "name_map",
      "club_squads_site",
      "callups_site",
    ]
      .map((n) => fs.statSync(dataCsvPath(n + ".csv")).mtimeMs)
      .join("|");
    if (next !== stamp) {
      cache = undefined;
      stamp = next;
    }
  }
  const c = (cache ??= build());
  const id = identity(name, birth);
  if (birth && !id) return "";
  const k = c.unique(id ? c.owners.get(id) : c.names.get(norm(name)));
  return k && c.visible.has(k) ? `/players/${k}/` : "";
}
export function playerRowHref(r: { name_en?: string; birth_date?: string }) {
  return identity(r.name_en, r.birth_date)
    ? playerHref(r.name_en, r.birth_date)
    : "";
}
