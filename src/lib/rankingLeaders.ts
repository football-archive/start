// 入力は順位順。集計元に依存せず同数首位を最大2名表示する。
export function summarizeRankingLeaders<T>(rows: readonly T[], name: (row: T) => string, score: (row: T) => unknown) {
  if (!rows.length) return null;
  const value = Number(score(rows[0]));
  const leaders = rows.filter(row => Number(score(row)) === value);
  return { names: leaders.slice(0, 2).map(name), suffix: `${leaders.length > 2 ? ` ほか${leaders.length - 2}名` : ""}（${value}）` };
}
