import { AppData, Conditions, TimeCandidate, TimeRecord } from "./types";

export const MINUTE = 60_000;
const pad = (n: number) => String(n).padStart(2, "0");
export function dateKey(value: number | Date = Date.now()) {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function timeLabel(value: number) {
  const d = new Date(value);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function minuteLabel(value: number) {
  return `${pad(Math.floor(value / 60))}:${pad(value % 60)}`;
}
export function parseLocal(date: string, time = "00:00"): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    return NaN;
  const [y, m, d] = date.split("-").map(Number),
    [h, min] = time.split(":").map(Number);
  const result = new Date(y, m - 1, d, h, min);
  return dateKey(result) === date && timeLabel(+result) === time
    ? +result
    : NaN;
}
export function addDays(date: string, count: number) {
  const d = new Date(parseLocal(date, "12:00"));
  d.setDate(d.getDate() + count);
  return dateKey(d);
}
export function dayDistance(start: string, end: string) {
  return Math.round(
    (Date.parse(`${end}T00:00Z`) - Date.parse(`${start}T00:00Z`)) / 86400000,
  );
}
export function weekDates(start: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
export function prettyDate(date: string, weekday = true) {
  return new Date(parseLocal(date, "12:00")).toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
    ...(weekday ? { weekday: "long" as const } : {}),
  });
}
export function overlaps(
  a: { startAt: number; endAt: number },
  b: { startAt: number; endAt: number },
) {
  return a.startAt < b.endAt && b.startAt < a.endAt;
}
export function duration(record: TimeRecord) {
  return (record.endAt - record.startAt) / MINUTE;
}
export function safeConditions(c: Conditions) {
  return (
    c.usability === "available" &&
    !c.unsafe &&
    !/운전|위험|driv/i.test(c.situation)
  );
}
export function minutesInRange(record: TimeRecord, start: number, end: number) {
  return (
    Math.max(0, Math.min(end, record.endAt) - Math.max(start, record.startAt)) /
    MINUTE
  );
}
export function availableMinutes(
  records: TimeRecord[],
  from?: string,
  toExclusive?: string,
) {
  return records
    .filter(safeConditions)
    .reduce(
      (sum, r) =>
        sum +
        minutesInRange(
          r,
          from ? parseLocal(from) : -Infinity,
          toExclusive ? parseLocal(toExclusive) : Infinity,
        ),
      0,
    );
}
export function validateRecord(
  record: TimeRecord,
  records: TimeRecord[],
  now = Date.now(),
): string | null {
  if (!Number.isFinite(record.startAt) || !Number.isFinite(record.endAt))
    return "날짜와 시각을 확인해 주세요. 예: 2026-09-22, 08:30";
  if (record.endAt <= record.startAt)
    return "종료 시각은 시작 시각보다 늦어야 해요. 자정을 넘었다면 종료 날짜도 바꿔 주세요.";
  if (duration(record) < 1) return "1분 이상인 시간을 기록해 주세요.";
  if (duration(record) > 24 * 60)
    return "한 기록은 24시간 안으로 나누어 주세요.";
  if (record.endAt > now + 1000)
    return "이미 지나간 시간만 기록할 수 있어요. 미래 시간대는 계획에서 정해 주세요.";
  if (!record.situation.trim()) return "어떤 상황이었는지 적어 주세요.";
  if (records.some((r) => r.id !== record.id && overlaps(r, record)))
    return "이미 기록한 시간과 겹쳐요. 시작·종료 시각을 확인해 주세요.";
  return null;
}
export function median(numbers: number[]) {
  const a = [...numbers].sort((x, y) => x - y);
  return a.length % 2
    ? a[Math.floor(a.length / 2)]
    : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
}
function startMinute(r: TimeRecord) {
  const d = new Date(r.startAt);
  return d.getHours() * 60 + d.getMinutes();
}
function circularDelta(a: number, b: number) {
  return ((a - b + 2160) % 1440) - 720;
}
export function analyzeRecords(records: TimeRecord[]): TimeCandidate[] {
  const groups: TimeRecord[][] = [];
  for (const r of [...records]
    .filter(safeConditions)
    .sort((a, b) => a.startAt - b.startAt)) {
    const group = groups.find(
      (g) =>
        g[0].situation.trim().toLowerCase() ===
          r.situation.trim().toLowerCase() &&
        Math.abs(circularDelta(startMinute(r), startMinute(g[0]))) <= 45,
    );
    if (group) group.push(r);
    else groups.push([r]);
  }
  return groups.map((g) => {
    const anchor = startMinute(g[0]);
    const minute =
      (Math.round(
        median(g.map((r) => anchor + circularDelta(startMinute(r), anchor))),
      ) +
        1440) %
      1440;
    const weekdays = [
      ...new Set(g.map((r) => new Date(r.startAt).getDay())),
    ].sort();
    return {
      id: `rule_${g[0].id}`,
      situation: g[0].situation,
      usability: "available",
      unsafe: false,
      startMinute: minute,
      duration: Math.floor(median(g.map(duration))),
      weekdays,
      observedWeekdays: weekdays,
      focus: Math.min(...g.map((r) => r.focus)) as 0 | 1 | 2,
      actions: g[0].actions.filter((action) =>
        g.every((r) => r.actions.includes(action)),
      ),
      confirmed: false,
      evidenceIds: g.map((r) => r.id),
    };
  });
}
export function observation(data: AppData, today = dateKey()) {
  const start = data.settings.observationStart || today;
  const days = Math.max(1, dayDistance(start, today) + 1);
  const expected = weekDates(start).filter((d) => d <= today);
  const checked = data.checkIns.filter(
    (c) => c.date >= start && c.date <= today,
  );
  const missing = expected.filter((d) => !checked.some((c) => c.date === d));
  const situations = Object.entries(
    data.records
      .filter(safeConditions)
      .reduce<Record<string, number>>(
        (acc, r) => ({ ...acc, [r.situation]: (acc[r.situation] || 0) + 1 }),
        {},
      ),
  ).sort((a, b) => b[1] - a[1]);
  return {
    days,
    checked: checked.length,
    missing,
    sufficient:
      days >= 7 &&
      missing.length === 0 &&
      data.records.filter(safeConditions).length >= 3,
    minutes: availableMinutes(data.records),
    situations,
  };
}
