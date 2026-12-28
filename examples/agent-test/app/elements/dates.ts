const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const agoFormat = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
const fullFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeStyle: "short" });

export function formatAgo(nowMs: number, atMs: number): string {
  const elapsedMs = nowMs - atMs;

  if (elapsedMs < MINUTE_MS) {
    return "agora";
  }

  if (elapsedMs < HOUR_MS) {
    return agoFormat.format(-Math.floor(elapsedMs / MINUTE_MS), "minute");
  }

  if (elapsedMs < DAY_MS) {
    return agoFormat.format(-Math.floor(elapsedMs / HOUR_MS), "hour");
  }

  return agoFormat.format(-Math.floor(elapsedMs / DAY_MS), "day");
}

export function formatFullDate(atMs: number): string {
  return fullFormat.format(atMs);
}
