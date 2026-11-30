// src/lib/repCandidate.ts
import { loadCallups } from "./callups";
import { keyNameBirth } from "./rosterFormat";

const normDate = (s?: string) => {
  const t = (s ?? "").trim();
  if (!t) return "";

  // "YYYY-MM-DD..." / "YYYY/MM/DD..." などの先頭10文字を拾う
  const iso10 = t.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/);
  if (iso10) {
    const y = iso10[1];
    const mm = iso10[2].padStart(2, "0");
    const dd = iso10[3].padStart(2, "0");
    return `${y}-${mm}-${dd}`;
  }

  return t;
};

const keyOf = (name_en?: string, birth_date?: string) =>
  `${(name_en ?? "").trim()}|${normDate(birth_date)}`;

// "2025-26" → 2026
// "2026-27" → 2027
export const clubSeasonEndYear = (season?: string) => {
  const s = String(season ?? "").trim();
  const m = s.match(/^(\d{4})-(\d{2})$/);

  if (!m) return 0;

  const startYear = Number(m[1]);
  return startYear + 1;
};

// callup の edition から活動年を取得
// IW 202609 → 2026
// WC 1998   → 1998
const callupYear = (edition?: string | number) => {
  const s = String(edition ?? "").trim();
  const m = s.match(/^(\d{4})/);

  return m ? Number(m[1]) : 0;
};

export function buildNtLabelFromCallups(
  callups: CallupRow[],
  opts: { season: string },
) {
  const endYear = clubSeasonEndYear(opts.season);

  // 選手 -> 国名
  const countryByKey = new Map<string, string>();

  let maxSnapshot = "";

  for (const r of callups) {
    const year = callupYear(r.edition);

    // 年が取れない / クラブシーズンより未来なら対象外
    if (!year || !endYear || year > endYear) continue;

    const snap = normDate(String(r.snapshot_date ?? ""));
    if (snap && snap > maxSnapshot) {
      maxSnapshot = snap;
    }

    const k = keyOf(r.name_en, r.birth_date);
    if (k.startsWith("|")) continue;

    const country = String(r.country ?? "").trim();
    if (!country) continue;

    if (!countryByKey.has(k)) {
      countryByKey.set(k, country);
    }
  }

  const ntLabel = (row: { name_en?: string; birth_date?: string }) => {
    return countryByKey.get(keyOf(row.name_en, row.birth_date)) ?? "";
  };

  return {
    ntLabel,
    maxSnapshot,
  };
}

// callups_site.csv の行（必要な列だけ）
export type CallupRow = {
  competition?: string; // "WC"
  edition?: string | number; // 2026
  snapshot_date?: string; // "YYYY-MM-DD" or "YYYY/M/D"
  name_en?: string;
  birth_date?: string;
  country?: string;

  // 内部判定用
  confederation_bucket?: string; // QUALIFIED / ELIM / CONF_PO / INTER_PO / UEFA_PO_A ...
};

export function buildRepLabelFromCallups(
  callups: CallupRow[],
  opts: { competition: string; edition: number },
) {
  const filtered = callups.filter(
    (r) =>
      String(r.competition ?? "") === opts.competition &&
      String(r.edition ?? "") === String(opts.edition),
  );

  // 全体の maxSnapshot（表示用に返す）
  const maxSnapshot = filtered.reduce((m, r) => {
    const s = normDate(String(r.snapshot_date ?? ""));
    return s > m ? s : m;
  }, "");

  /**
   * ★重要変更：
   * 「全体のmaxSnapshotだけ」ではなく、
   * 選手(key)ごとに最新(snapshot_dateが最大)の行を採用する
   */
  // ★ snapshot比較をやめる
  const latestByKey = new Map<string, { country: string; bucket: string }>();

  for (const r of filtered) {
    const k = keyOf(r.name_en, r.birth_date);
    if (k.startsWith("|")) continue;

    const country = String(r.country ?? "").trim();
    if (!country) continue;

    const bucket = String(r.confederation_bucket ?? "").trim();

    // すでに登録済みなら上書きしない（最初に見つけた国を採用）
    if (!latestByKey.has(k)) {
      latestByKey.set(k, { country, bucket });
    }
  }

  // 上段：国名（空は非表示）
  const repLabel = (row: { name_en?: string; birth_date?: string }) =>
    latestByKey.get(keyOf(row.name_en, row.birth_date))?.country ?? "";

  const bucketType = (bucketRaw: string) => {
    const b = (bucketRaw ?? "").trim().toUpperCase();

    if (b.startsWith("UEFA_PO_")) return "po";
    if (b === "CONF_PO" || b === "INTER_PO") return "po";
    if (b === "QUALIFIED" || b === "WCQ") return "qualified";
    if (b === "ELIM") return "elim";

    return "unknown";
  };

  // 下段：リンク（ELIMもリンクを出す）
  const repLinks = (row: { name_en?: string; birth_date?: string }) => {
    const hit = latestByKey.get(keyOf(row.name_en, row.birth_date));
    if (!hit) return [];

    const country = hit.country;
    const type = bucketType(hit.bucket);

    if (type === "qualified") {
      return [
        {
          label: `${opts.competition}${opts.edition}`, // "WC2026"
          href: `/wc/${opts.edition}/team/${encodeURIComponent(country)}/`,
        },
      ];
    }

    if (type === "po") {
      return [
        {
          label: `${opts.competition}${opts.edition} PO`, // "WC2026 PO"
          href: `/wc/${opts.edition}/team/${encodeURIComponent(country)}/`,
        },
      ];
    }

    if (type === "elim") {
      return [
        {
          label: `${opts.competition}${opts.edition} 敗退`, // "WC2026 敗退"
          href: `/wc/${opts.edition}/team/${encodeURIComponent(country)}/`,
        },
      ];
    }

    return [];
  };

  return { repLabel, repLinks, maxSnapshot };
}

export function buildRepHistoryLinksFromCallups(
  callups: CallupRow[],
  opts: {
    competition: string; // "WC"
    excludeEdition?: number; // 2026 を除外したい等
    max?: number; // 表示上限
  },
) {
  const comp = String(opts.competition ?? "").trim();
  const exclude = String(opts.excludeEdition ?? "").trim();
  const max = opts.max ?? 6;

  // key（選手特定）
  const keyOfRow = (r: { name_en?: string; birth_date?: string }) =>
    keyOf(r.name_en, r.birth_date);

  // key -> edition -> {snap, country}
  const byKey = new Map<
    string,
    Map<string, { snap: string; country: string }>
  >();

  for (const r of callups) {
    if (String(r.competition ?? "") !== comp) continue;

    const ed = String(r.edition ?? "").trim();
    if (!ed) continue;
    if (exclude && ed === exclude) continue;

    const k = keyOfRow(r);
    if (k.startsWith("|")) continue;

    const country = String(r.country ?? "").trim();
    if (!country) continue;

    const snap = normDate(String(r.snapshot_date ?? "")); // "" もあり得る

    if (!byKey.has(k)) byKey.set(k, new Map());
    const m = byKey.get(k)!;

    const prev = m.get(ed);
    // snapshot が新しい方を採用（過去大会でも複数snapshotがある想定）
    if (!prev || (snap && snap > prev.snap)) {
      m.set(ed, { snap, country });
    }
  }

  const toShort = (edition: string) => {
    // C1案：下2桁
    // "2022" -> "22"
    const s = String(edition ?? "").trim();
    return /^\d{4}$/.test(s) ? s.slice(2) : s;
  };

  return function repHistoryLinks(row: {
    name_en?: string;
    birth_date?: string;
  }) {
    const k = keyOfRow(row);
    const m = byKey.get(k);
    if (!m) return [];

    const editions = Array.from(m.keys()).sort((a, b) => Number(b) - Number(a));

    return editions.slice(0, max).map((ed) => {
      const { country } = m.get(ed)!;
      return {
        label: `${comp}${toShort(ed)}`, // "WC22"
        href: `/wc/${ed}/team/${encodeURIComponent(country)}/`,
      };
    });
  };
}

// Only for the domestic club page: fixed WC options and season-specific labels.
// Do not cache in dev, so edits to the CSV remain visible.
function buildClubRepCommon(callups: CallupRow[]) {
  return {
    repLinks: buildRepLabelFromCallups(callups, {
      competition: "WC",
      edition: 2026,
    }).repLinks,
    repHistoryLinks: buildRepHistoryLinksFromCallups(callups, {
      competition: "WC",
      excludeEdition: 2026,
      max: 6,
    }),
  };
}
let clubRepCommonCache: ReturnType<typeof buildClubRepCommon> | undefined;
const clubNtLabelCache = new Map<
  number,
  ReturnType<typeof buildNtLabelFromCallups>
>();

export function loadDomesticClubRepLabels(season: string) {
  if (!import.meta.env.PROD) {
    const rows = loadCallups();
    return {
      ...buildClubRepCommon(rows),
      ...buildNtLabelFromCallups(rows, { season }),
    };
  }
  const year = clubSeasonEndYear(season);
  let labels = clubNtLabelCache.get(year);
  if (!clubRepCommonCache || !labels) {
    const rows = loadCallups();
    if (!clubRepCommonCache) clubRepCommonCache = buildClubRepCommon(rows);
    if (!labels) {
      labels = buildNtLabelFromCallups(rows, { season });
      clubNtLabelCache.set(year, labels);
    }
  }
  return { ...clubRepCommonCache, ...labels };
}
