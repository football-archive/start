// CSV由来の値を文字列化し、前後の空白だけを除去する。
export const trimText = (value: unknown): string => String(value ?? "").trim();
