import fs from "node:fs";
import path from "node:path";
import { parseCsv } from "./csvSimple";

export function dataCsvPath(fileName: string): string {
  return path.join(process.cwd(), "src", "data", fileName);
}

// Required data: preserve readFileSync errors; no implicit cache.
export function readDataCsv(fileName: string): Record<string, string>[] {
  return parseCsv(fs.readFileSync(dataCsvPath(fileName), "utf-8"));
}

// Optional data: only a missing file is treated as an empty dataset.
export function readOptionalDataCsv(fileName: string): Record<string, string>[] {
  const file = dataCsvPath(fileName);
  if (!fs.existsSync(file)) return [];
  return parseCsv(fs.readFileSync(file, "utf-8"));
}

// Opt-in build-only cache. Return independent rows to preserve caller ownership.
const buildCsvCache = new Map<string, Record<string, string>[]>();
export function readBuildDataCsv(fileName: string, optional = false): Record<string, string>[] {
  const read = optional ? readOptionalDataCsv : readDataCsv;
  if (!import.meta.env.PROD) return read(fileName);
  const key = JSON.stringify([fileName, optional]);
  let rows = buildCsvCache.get(key);
  if (!rows) {
    rows = read(fileName);
    buildCsvCache.set(key, rows);
  }
  return rows.map(row => ({ ...row }));
}
