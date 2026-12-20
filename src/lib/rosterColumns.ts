import { playerRowHref } from "./playerLinks";
import { clubColorHtml, clubKeyForColor } from "./clubColors";
import { countryFlagHtml, splitNationalities } from "./countryFlags";
import type { Column } from "../components/RosterView.astro";
import { toInt, toYM, calcAge, toYMD } from "./rosterFormat";

export type ClubRow = {
  season?: string;
  league?: string;
  club?: string;

  club_shirt_no?: string;
  position_primary?: string;

  name_en?: string;
  name_ja?: string;

  birth_date?: string;
  height_cm?: string;
  snapshot_date?: string;

  nationality?: string;
  repHistoryLinks?: (row: {
    name_en?: string;
    birth_date?: string;
  }) => { label: string; href: string }[];
  foot?: string;

  join_date?: string;
  prev_club?: string;
  contract_until?: string;
  source?: string;
  notes?: string;

  apps?: string;
  starts?: string;
  goals?: string;
  assists?: string;
};

export type NtRow = {
  competition?: string;
  edition?: string;
  confederation?: string;
  country?: string;

  nt_shirt_no?: string;
  position_primary?: string;

  name_en?: string;
  name_ja?: string;

  birth_date?: string;
  height_cm?: string;

  current_club?: string;
  national_debut?: string;

  snapshot_date?: string;
  source?: string;
  notes?: string;

  apps?: string;
  starts?: string;
  goals?: string;
  assists?: string;
};

const esc = (s: string) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

// ✅ 日本語/英語2段表示（HTML文字列）
const name2Html = (ja?: string, en?: string) => {
  const j = (ja ?? "").trim();
  const e = (en ?? "").trim();
  if (!j && !e) return "";
  if (!j) return esc(e);
  if (!e) return esc(j);
  if (j === e) return esc(j);

  return `<div class="name2">
    <div class="name2-ja">${esc(j)}</div>
    <div class="name2-en">${esc(e)}</div>
  </div>`;
};

const iconNameHtml = (icon: string, label: string) =>
  `<span class="roster-icon-name">${icon}<span class="roster-icon-label">${esc(label)}</span></span>`;

const nationality2Html = (nationality?: string) => {
  const raw = String(nationality ?? "").trim();
  if (!raw) return "";

  const parts = splitNationalities(raw);

  if (parts.length === 0) return "";
  if (parts.length === 1) return iconNameHtml(countryFlagHtml(parts[0]), parts[0]);

  return `<div class="nat2">
    ${parts.map((p) => `<div class="nat2-line">${iconNameHtml(countryFlagHtml(p), p)}</div>`).join("")}
  </div>`;
};

const rep2Html = (
  team: string,
  links: { label: string; href: string }[],
  pastLinks?: { label: string; href: string }[],
  teamHref?: string,
) => {
  const t = (team ?? "").trim();
  const hasAnyLinks = (links?.length ?? 0) > 0 || (pastLinks?.length ?? 0) > 0;

  // 代表情報もリンクも無いなら表示しない
  if (!t && !hasAnyLinks) return "";

  // WC2026 / WC2026 PO / WC2022 などを WC26 / WC26 PO / WC22 に短縮
  const shortLabel = (label: string) => {
    const s = String(label ?? "").trim();
    // 「WC」直後の4桁だけを取り出して下2桁化（後ろの文字列は保持）
    // 例: "WC2026 PO" -> "WC26 PO"
    //     "WC2022"    -> "WC22"
    return s.replace(
      /\bWC(20\d{2})\b/g,
      (_m, y4) => `WC${String(y4).slice(2)}`,
    );
  };

  // 最新(links) + 過去(pastLinks) を結合
  const allLinks = [...(links ?? []), ...(pastLinks ?? [])].map((x) => ({
    ...x,
    label: shortLabel(x.label),
  }));

  const renderGroup = (competition: string) => {
    const items = allLinks.filter((x) => x.label.startsWith(competition));

    if (!items.length) return "";

    const years = items
      .map((x) => {
        const yearLabel = x.label
          .slice(competition.length)
          .replace(/^(\d{4})/, (y) => y.slice(-2));

        return `<a class="tournament-link" href="${esc(x.href)}">${esc(yearLabel)}</a>`;
      })
      .join(" / ");

    return `<div class="tournament-history-line">
      <span class="tournament-history-label is-${competition.toLowerCase()}">${competition}</span>
      <span class="tournament-history-years">${years}</span>
    </div>`;
  };

  const linkHtml = `<div class="tournament-history-grouped">
    ${renderGroup("WC")}
    ${renderGroup("AFC")}
    ${renderGroup("EURO")}
  </div>`;

  return `<div class="rep2">
    ${
      t
        ? `<div class="rep2-team">${
            teamHref
              ? `<a href="${esc(teamHref)}"><span${t === "イングランド" ? ' style="white-space:nowrap"' : ""}>${iconNameHtml(countryFlagHtml(t), `${t}代表`)}</span></a>`
              : `<span${t === "イングランド" ? ' style="white-space:nowrap"' : ""}>${iconNameHtml(countryFlagHtml(t), `${t}代表`)}</span>`
          }</div>`
        : ``
    }
        ${hasAnyLinks ? `<div class="rep2-links">${linkHtml}</div>` : ``}
  </div>`;
};

// 大会（edition）リンクだけをコンパクトに表示
const editionLinksHtml = (
  links: { label: string; href: string }[],
  max = 6,
) => {
  if (!links?.length) return "";

  const labelsAll = links.map((x) => x.label).join(" / ");

  // 末尾側（最近）を残す
  const sliced = links.length > max ? links.slice(-max) : links;
  const prefix = links.length > max ? "… " : "";

  const body = sliced
    .map(
      (x) => `<a class="tournament-link" href="${x.href}">${toYY(x.label)}</a>`,
    )
    .join(" / ");

  return `<span title="${esc(labelsAll)}">${prefix}${body}</span>`;
};

// WC・AFCを大会別に2段表示
const groupedEditionLinksHtml = (links: { label: string; href: string }[]) => {
  if (!links?.length) return "";

  const renderGroup = (competition: "WC" | "AFC" | "EURO") => {
    const items = links
      .filter((x) => new RegExp(`^${competition}\\d{4}$`).test(x.label))
      .sort((a, b) => Number(b.label.slice(-4)) - Number(a.label.slice(-4)));

    if (!items.length) return "";

    const years = items
      .map(
        (x) =>
          `<a class="tournament-link" href="${esc(x.href)}">${esc(
            x.label.slice(-2),
          )}</a>`,
      )
      .join(" / ");

    return `<div class="tournament-history-line">
            <span class="tournament-history-label is-${competition.toLowerCase()}">${competition}</span>
      <span class="tournament-history-years">${years}</span>
    </div>`;
  };

  return `<div class="tournament-history-grouped">
    ${renderGroup("WC")}
    ${renderGroup("AFC")}
    ${renderGroup("EURO")}
  </div>`;
};

function toYY(edition: string) {
  const y = String(edition ?? "").trim();
  if (!/^\d{4}$/.test(y)) return y; // 念のため
  return y.slice(2); // "2022" -> "22"
}

const club2Html = (clubName?: string, href?: string) => {
  const c = (clubName ?? "").trim();
  if (!c) return "";
  const h = (href ?? "").trim();

  // 見つからない場合は文字だけ（リンク無し）
  if (!h) return esc(c);

  return `<a class="club-link" href="${h}">${esc(c)}</a>`;
};

const appsStartsHtml = (apps?: string, starts?: string) => {
  const a = String(apps ?? "").trim();
  const s = String(starts ?? "").trim();

  if (!a) return "-";

  if (!s) return esc(a);

  return `<div class="stat-apps">
    <div>${esc(a)}</div>
    <div class="stat-sub">(先発${esc(s)})</div>
  </div>`;
};

const statNumberHtml = (v?: string) => {
  const s = String(v ?? "").trim();
  if (!s || s === "0") return "";
  return esc(s);
};

const mobileMetaLineHtml = (parts: (string | undefined)[]) => {
  const items = parts.map((x) => String(x ?? "").trim()).filter(Boolean);
  if (!items.length) return "";
  return `<div class="mob-meta-line">${items.map(esc).join(`<span class="mob-sep">｜</span>`)}</div>`;
};

const mobileLinkMetaLineHtml = (parts: string[]) => {
  const items = parts.map((x) => String(x ?? "").trim()).filter(Boolean);
  if (!items.length) return "";
  return `<div class="mob-meta-line">${items.join(`<span class="mob-sep">｜</span>`)}</div>`;
};

const mobileNoteLineHtml = (note?: string) => {
  const v = String(note ?? "").trim();
  if (!v) return "";
  return `<div class="mob-note-line">備考：${esc(v)}</div>`;
};

const mobileStatsLineHtml = (row: NtRow) => {
  const apps = String(row.apps ?? "").trim();
  const starts = String((row as any).starts ?? "").trim();
  const goals = String(row.goals ?? "").trim();
  const assists = String(row.assists ?? "").trim();

  const appsText = apps
    ? starts
      ? `出場：${esc(apps)}試合（先発${esc(starts)}）`
      : `出場：${esc(apps)}試合`
    : "出場：-";

  const gaParts = [
    goals && goals !== "0" ? `${esc(goals)}G` : "",
    assists && assists !== "0" ? `${esc(assists)}A` : "",
  ].filter(Boolean);

  const gaText = gaParts.length ? gaParts.join(" / ") : "";

  return `<div class="mob-stat-line">
    ${appsText}${gaText ? `<span class="mob-sep">｜</span>${gaText}` : ""}
  </div>`;
};

type BuildClubColumnsArgs = {
  isLatestView: boolean;
  repLabel: (row: { name_en?: string; birth_date?: string }) => string;

  repHref?: (countryName: string) => string;

  repLinks: (row: {
    name_en?: string;
    birth_date?: string;
  }) => { label: string; href: string }[];
  repHistoryLinks?: (row: {
    name_en?: string;
    birth_date?: string;
  }) => { label: string; href: string }[];
  tournamentLinks?: (row: ClubRow) => { label: string; href: string }[];
  showStats?: boolean;
};

const clubNameMobileHtml = ({
  row,
  repLabel,
  repHref,
  repLinks,
  repHistoryLinks,
  showStats = false,
}: {
  row: ClubRow;
  repLabel: (row: { name_en?: string; birth_date?: string }) => string;
  repHref?: (countryName: string) => string;
  repLinks: (row: {
    name_en?: string;
    birth_date?: string;
  }) => { label: string; href: string }[];
  repHistoryLinks?: (row: {
    name_en?: string;
    birth_date?: string;
  }) => { label: string; href: string }[];
  showStats?: boolean;
}) => {
  const ja = String(row.name_ja ?? "").trim();
  const en = String(row.name_en ?? "").trim();

  const mobileName =
    !ja && !en
      ? ""
      : !ja
        ? esc(en)
        : !en || ja === en
          ? esc(ja)
          : `${esc(ja)}<span class="name-en-inline">（${esc(en)}）</span>`;

  const playerLink = playerRowHref(row);
  const linkedName = (html: string) => playerLink ? `<a class="player-profile-link" href="${esc(playerLink)}">${html}</a>` : html;
  const nameHtml = `
    <div class="name-desktop">
      ${linkedName(name2Html(row.name_ja, row.name_en))}
    </div>
    <div class="name-mobile-inline">
      ${linkedName(mobileName)}
    </div>
  `;

  // 2段目：代表情報
  const team = repLabel(row);

  const repHtml = rep2Html(
    team,
    repLinks(row),
    repHistoryLinks?.(row) ?? [],
    repHref?.(team) ?? "",
  );

  const line2 = mobileLinkMetaLineHtml([repHtml || ""]);

  // 3段目：加入日
  const joinDate = toYM(row.join_date);

  const line3 = mobileLinkMetaLineHtml([
    joinDate ? `<span class="mob-label-join">加入日：</span>${joinDate}` : "",
  ]);

  // 4段目：選手属性
  const birth = toYMD(row.birth_date);
  const age = calcAge(row.birth_date, row.snapshot_date);
  const height = toInt(row.height_cm);
  const natRaw = String(row.nationality ?? "").trim();
  const natShort = natRaw.length > 18 ? `${natRaw.slice(0, 18)}…` : natRaw;

  const line4 = mobileLinkMetaLineHtml([
    birth ? `${birth}生` : "",
    age ? `${age}歳` : "",
    height ? `${height}cm` : "",
    natShort ? `国籍：${splitNationalities(natRaw).map(n => countryFlagHtml(n)).join("")}${esc(natShort)}` : "",
  ]);

  const statsLine = showStats ? mobileStatsLineHtml(row) : "";

  const note = String(row.notes ?? "").trim();
  const noteLine = mobileNoteLineHtml(note);

  return `<div class="namecell-mobile">
  <div class="namecell-main">${nameHtml}</div>
  ${line2}
  ${line3}
  ${line4}
  ${statsLine}
  ${noteLine}
</div>`;
};

export const buildClubColumns = ({
  isLatestView,
  repLabel,
  repHref,
  repLinks,
  repHistoryLinks,
  tournamentLinks,
  showStats = false,
}: BuildClubColumnsArgs): Column<ClubRow>[] => {
  return [
    {
      key: "no",
      header: "#",
      align: "center",
      render: (r) => toInt(r.club_shirt_no),
    },
    {
      key: "pos",
      header: "Pos",
      align: "center",
      render: (r) => (r.position_primary ?? "").trim(),
    },
    {
      key: "name",
      header: "選手名",
      html: true,
      render: (r) =>
        clubNameMobileHtml({
          row: r,
          repLabel,
          repHref,
          repLinks,
          repHistoryLinks,
          showStats,
        }),
    },

    // 加入日
    {
      key: "joined",
      header: "加入日",
      align: "center",
      render: (r) => toYM(r.join_date),
    },

    // ✅ 国籍（ここが消えていたらこの差し替えで復活）
    {
      key: "nat",
      header: "国籍",
      align: "center",
      html: true,
      render: (r) => nationality2Html(r.nationality),
    },

    {
      key: "nt",
      header: "代表",
      html: true,
      align: "center",
      render: (r) => {
        const team = repLabel(r);

        return rep2Html(
          team,
          repLinks(r),
          repHistoryLinks?.(r) ?? [],
          repHref?.(team) ?? "",
        );
      },
    },

    {
      key: "birth",
      header: "生年月日",
      align: "center",
      render: (r) => toYMD(r.birth_date),
    },
    {
      key: "age",
      header: "年齢",
      align: "center",
      show: isLatestView,
      render: (r) => calcAge(r.birth_date, r.snapshot_date),
    },
    {
      key: "height",
      header: "身長",
      align: "center",
      render: (r) => toInt(r.height_cm),
    },
    {
      key: "note",
      header: "備考",
      align: "left",
      html: true,
      render: (r) => {
        const v = String(r.notes ?? "").trim();
        if (!v) return "";
        return `<span class="note-cell"><span class="note-red">${esc(v)}</span></span>`;
      },
    },

    // ---- Stats（後付け）----
    {
      key: "apps",
      header: "出場",
      align: "center",
      html: true,
      show: showStats,
      render: (r) => appsStartsHtml(r.apps, r.starts),
    },
    {
      key: "g",
      header: "⚽G",
      align: "center",
      show: showStats,
      render: (r) => toInt(r.goals),
    },
    {
      key: "a",
      header: "🎯A",
      align: "center",
      show: showStats,
      render: (r) => toInt(r.assists),
    },
  ];
};

type BuildNtColumnsArgs = {
  isLatestView: boolean;
  showStats?: boolean;
  // current_club文字列からクラブ詳細URLを返す（見つからなければ空文字でOK）
  clubHref?: (clubName: string) => string;

  // ★追加：current_club文字列から表示名（日本語）を返す
  clubLabel?: (clubName: string) => string;

  // ★追加：その選手が招集された大会（edition）リンクを返す（例：WC 2014/2018/2022…）
  tournamentLinks?: (r: NtRow) => { label: string; href: string }[];
  groupTournamentHistory?: boolean;
};

const ntNameMobileHtml = ({
  row,
  clubLabel,
  clubHref,
  tournamentLinks,
  showStats = false,
  groupTournamentHistory = false,
}: {
  row: NtRow;
  clubLabel?: (clubName: string) => string;
  clubHref?: (clubName: string) => string;
  tournamentLinks?: (r: NtRow) => { label: string; href: string }[];
  showStats?: boolean;
  groupTournamentHistory?: boolean;
}) => {
  const ja = String(row.name_ja ?? "").trim();
  const en = String(row.name_en ?? "").trim();

  const mobileName =
    !ja && !en
      ? ""
      : !ja
        ? esc(en)
        : !en || ja === en
          ? esc(ja)
          : `${esc(ja)}<span class="name-en-inline">（${esc(en)}）</span>`;

  const playerLink = playerRowHref(row);
  const linkedName = (html: string) => playerLink ? `<a class="player-profile-link" href="${esc(playerLink)}">${html}</a>` : html;
  const nameHtml = `
    <div class="name-desktop">
      ${linkedName(name2Html(row.name_ja, row.name_en))}
    </div>
    <div class="name-mobile-inline">
      ${linkedName(mobileName)}
    </div>
  `;

  // 2段目：所属クラブ
  const rawClub = String(row.current_club ?? "").trim();

  const href = rawClub ? clubHref?.(rawClub) : "";
  const icon = clubColorHtml(clubKeyForColor(rawClub, href) || clubKeyForColor(clubLabel?.(rawClub)));
  const clubText = rawClub
    ? href
      ? `<a class="club-link" href="${esc(href)}">${iconNameHtml(icon, clubLabel ? clubLabel(rawClub) : rawClub)}</a>`
      : `${iconNameHtml(icon, clubLabel ? clubLabel(rawClub) : rawClub)}`
    : "";

  const line2 = mobileLinkMetaLineHtml([
    clubText, // ← 最優先に配置
  ]);

  // 3段目：選手属性
  const birth = toYMD(row.birth_date);
  const age = calcAge(row.birth_date, row.snapshot_date);
  const height = toInt(row.height_cm);

  const line3 = mobileLinkMetaLineHtml([
    birth ? `${birth}生` : "",
    age ? `${age}歳` : "",
    height ? `${height}cm` : "",
  ]);

  // 4段目：代表履歴（デビュー + 招集歴）
  const debut = toYM(row.national_debut);
  const editionLinks = tournamentLinks?.(row) ?? [];

  const editions = groupTournamentHistory
    ? groupedEditionLinksHtml(editionLinks)
    : editionLinksHtml(editionLinks);

  const debutText = debut
    ? `<span class="mob-label-debut">代表デビュー：</span>${esc(debut)}`
    : "";

  const editionsText = editions
    ? `<span class="mob-label-debut">招集歴：</span>${editions}`
    : "";

  const line4 = mobileLinkMetaLineHtml([debutText, editionsText]);

  // 4段目：備考
  const statsLine = showStats ? mobileStatsLineHtml(row) : "";

  const note = String(row.notes ?? "").trim();
  const noteLine = mobileNoteLineHtml(note);

  return `<div class="namecell-mobile">
  <div class="namecell-main">${nameHtml}</div>
  ${line2}
  ${line3}
  ${line4}
  ${statsLine}
  ${noteLine}
</div>`;
};

export const buildNtColumns = ({
  isLatestView,
  showStats = false,
  clubHref,
  clubLabel,
  tournamentLinks,
  groupTournamentHistory = false,
}: BuildNtColumnsArgs): Column<NtRow>[] => {
  // ※ 代表側はあなたの現状運用に合わせて必要な列だけにしてOK
  return [
    {
      key: "no",
      header: "#",
      align: "center",
      render: (r) => toInt(r.nt_shirt_no),
    },
    {
      key: "pos",
      header: "Pos",
      align: "center",
      render: (r) => (r.position_primary ?? "").trim(),
    },
    {
      key: "name",
      header: "選手名",
      html: true,
      render: (r) =>
        ntNameMobileHtml({
          row: r,
          clubLabel,
          clubHref,
          tournamentLinks,
          showStats,
          groupTournamentHistory,
        }),
    },
    {
      key: "club",
      header: "所属クラブ",
      html: true,
      align: "center",
      render: (r) => {
        const raw = String(r.current_club ?? "").trim();
        if (!raw) return "";

        const label = clubLabel ? clubLabel(raw) : raw;
        const href = clubHref ? clubHref(raw) : "";

        // リンク作れるならリンク、無理なら文字だけ
        return href
          ? `<span class="club-cell"><a href="${esc(href)}">${iconNameHtml(clubColorHtml(clubKeyForColor(raw, href)), label)}</a></span>`
          : `<span class="club-cell">${iconNameHtml(clubColorHtml(clubKeyForColor(raw) || clubKeyForColor(label)), label)}</span>`;
      },
    },
    {
      key: "nt_debut_date",
      header: "代表デビュー",
      align: "center",
      render: (r) => toYM(r.national_debut),
    },
    {
      key: "editions",
      header: "招集歴",
      align: "center",
      html: true,
      render: (r) => {
        const links = tournamentLinks?.(r) ?? [];
        return groupTournamentHistory
          ? groupedEditionLinksHtml(links)
          : editionLinksHtml(links);
      },
    },

    {
      key: "birth",
      header: "生年月日",
      align: "center",
      render: (r) => toYMD(r.birth_date),
    },
    {
      key: "age",
      header: "年齢",
      align: "center",
      show: isLatestView,
      render: (r) => calcAge(r.birth_date, r.snapshot_date),
    },
    {
      key: "height",
      header: "身長",
      align: "center",
      render: (r) => toInt(r.height_cm),
    },
    {
      key: "note",
      header: "備考",
      align: "left",
      html: true,
      render: (r) => {
        const v = String(r.notes ?? "").trim();
        if (!v) return "";
        return `<span class="note-cell"><span class="note-red">${esc(v)}</span></span>`;
      },
    },

    {
      key: "apps",
      header: "出場",
      align: "center",
      html: true,
      show: showStats,
      render: (r) => appsStartsHtml(r.apps, r.starts),
    },
    {
      key: "g",
      header: "⚽G",
      align: "center",
      html: true,
      show: showStats,
      render: (r) =>
        Number(r.goals ?? 0) > 0
          ? `<span title="ゴール">⚽ </span>${statNumberHtml(r.goals)}`
          : statNumberHtml(r.goals),
    },
    {
      key: "a",
      header: "🎯A",
      align: "center",
      html: true,
      show: showStats,
      render: (r) =>
        Number(r.assists ?? 0) > 0
          ? `<span title="アシスト">🎯 </span>${statNumberHtml(r.assists)}`
          : statNumberHtml(r.assists),
    },
  ];
};
