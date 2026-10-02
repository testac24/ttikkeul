import { AppData, emptyData } from "./types";
import { parseLocal } from "./time";

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}
export const STORAGE_KEYS = {
  real: "@ttikkeul/real/v1",
  demo: "@ttikkeul/demo/v1",
  mode: "@ttikkeul/mode",
};
type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj =>
  !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string";
const num = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);
const bool = (v: unknown) => typeof v === "boolean";
const opt = (v: unknown, f: (v: unknown) => boolean) => v === undefined || f(v);
const list = (v: unknown, f: (v: unknown) => boolean): v is unknown[] =>
  Array.isArray(v) && v.every(f);
const one = (v: unknown, values: unknown[]) => values.includes(v);
const id = (v: unknown) => str(v) && v.length > 0;
const date = (v: unknown) => str(v) && Number.isFinite(parseLocal(v));
const positive = (v: unknown) => num(v) && v > 0;
const nonnegative = (v: unknown) => num(v) && v >= 0;
const actions = (v: unknown) =>
  list(v, (a) => one(a, ["screen", "listen", "type", "speak"]));
const conditions = (v: Obj) =>
  str(v.situation) &&
  one(v.usability, ["available", "rest", "unavailable"]) &&
  actions(v.actions) &&
  one(v.focus, [0, 1, 2]) &&
  bool(v.unsafe);
const identifiable = (v: unknown): v is Obj => obj(v) && id(v.id);
const goalShape = (g: unknown) =>
  identifiable(g) &&
  str(g.name) &&
  one(g.type, ["english", "reading", "writing", "custom"]) &&
  str(g.unit) &&
  positive(g.target) &&
  Number.isInteger(g.target) &&
  num(g.createdAt) &&
  opt(g.deadline, date) &&
  opt(g.material, str);
const outcomeShape = (o: unknown) =>
  identifiable(o) &&
  id(o.goalId) &&
  id(o.taskId) &&
  str(o.text) &&
  num(o.createdAt);
export function decodeData(raw: string, mode: "real" | "demo"): AppData {
  let d: unknown;
  try {
    d = JSON.parse(raw);
  } catch {
    throw new Error(
      "저장된 기록을 읽을 수 없어요. 원본은 지우지 않았어요. 다시 불러오거나 저장 데이터를 확인해 주세요.",
    );
  }
  const fail = () => {
    throw new Error(
      "저장 데이터 형식이나 버전을 확인할 수 없어요. 기존 기록은 그대로 보관되어 있어요.",
    );
  };
  if (!obj(d) || !obj(d.settings)) return fail();
  const s = d.settings;
  if (
    s.schemaVersion !== 1 ||
    s.isDemo !== (mode === "demo") ||
    !str(s.timezone) ||
    !(s.observationStart === null || date(s.observationStart)) ||
    !one(s.phase, ["onboarding", "observing", "planning", "active"]) ||
    !bool(s.provisional) ||
    !opt(s.planStart, date) ||
    !opt(s.recentConditions, (c) => obj(c) && conditions(c)) ||
    !nonnegative(d.revision)
  )
    return fail();
  if (!(d.goal === null || goalShape(d.goal))) return fail();
  if (
    !list(
      d.records,
      (r) =>
        identifiable(r) &&
        conditions(r) &&
        num(r.startAt) &&
        num(r.endAt) &&
        r.endAt > r.startAt &&
        str(r.timezone),
    )
  )
    return fail();
  if (
    !list(
      d.checkIns,
      (c) => obj(c) && date(c.date) && one(c.status, ["reviewed", "none"]),
    )
  )
    return fail();
  if (
    !list(
      d.rules,
      (r) =>
        identifiable(r) &&
        conditions(r) &&
        list(
          r.weekdays,
          (n) => num(n) && Number.isInteger(n) && n >= 0 && n <= 6,
        ) &&
        num(r.startMinute) &&
        Number.isInteger(r.startMinute) &&
        r.startMinute >= 0 &&
        r.startMinute < 1440 &&
        positive(r.duration) &&
        bool(r.confirmed) &&
        list(r.evidenceIds, str),
    )
  )
    return fail();
  if (
    !list(
      d.tasks,
      (t) =>
        identifiable(t) &&
        id(t.goalId) &&
        str(t.title) &&
        str(t.instructions) &&
        str(t.criterion) &&
        positive(t.minutes) &&
        nonnegative(t.setupMinutes) &&
        actions(t.actions) &&
        one(t.focus, [0, 1, 2]) &&
        list(t.prerequisites, id) &&
        one(t.format, ["check", "text"]) &&
        one(t.status, ["pending", "partial", "completed"]) &&
        str(t.draft) &&
        opt(t.content, str) &&
        opt(t.outputKey, id) &&
        opt(t.archived, bool),
    )
  )
    return fail();
  if (
    !list(
      d.assignments,
      (a) =>
        identifiable(a) &&
        id(a.taskId) &&
        id(a.ruleId) &&
        num(a.startAt) &&
        num(a.endAt) &&
        a.endAt > a.startAt &&
        num(a.slotEndAt) &&
        a.slotEndAt >= a.endAt &&
        str(a.reason) &&
        str(a.situation) &&
        one(a.status, [
          "planned",
          "completed",
          "partial",
          "skipped",
          "excluded",
        ]),
    )
  )
    return fail();
  if (
    !list(
      d.sessions,
      (s) =>
        identifiable(s) &&
        id(s.taskId) &&
        num(s.startedAt) &&
        (s.lastResumedAt === null || num(s.lastResumedAt)) &&
        nonnegative(s.accumulatedMs) &&
        one(s.state, ["running", "paused", "finished"]) &&
        bool(s.needsReview) &&
        str(s.note) &&
        opt(s.assignmentId, id) &&
        opt(s.endedAt, num) &&
        opt(s.actualMs, nonnegative) &&
        opt(s.result, (r) => one(r, ["completed", "partial", "skipped"])) &&
        opt(s.feedback, (f) =>
          one(f, ["time", "context", "difficult", "interrupted"]),
        ),
    )
  )
    return fail();
  if (!list(d.outcomes, outcomeShape)) return fail();
  if (
    !opt(d.archivedGoals, (v) =>
      list(
        v,
        (a) =>
          obj(a) &&
          goalShape(a.goal) &&
          num(a.endedAt) &&
          one(a.reason, ["completed", "paused"]) &&
          list(a.outcomes, outcomeShape) &&
          nonnegative(a.completedTasks) &&
          nonnegative(a.executedMinutes),
      ),
    )
  )
    return fail();
  const data = d as unknown as AppData;
  const tables = [
    data.records,
    data.rules,
    data.tasks,
    data.assignments,
    data.sessions,
    data.outcomes,
  ];
  if (
    tables.some(
      (table) => new Set(table.map((row) => row.id)).size !== table.length,
    )
  )
    return fail();
  if (data.sessions.filter((s) => s.state !== "finished").length > 1)
    return fail();
  if (
    data.tasks.some(
      (t) =>
        t.goalId !== data.goal?.id ||
        t.prerequisites.some((p) => !data.tasks.some((t) => t.id === p)),
    )
  )
    return fail();
  if (
    [...data.sessions, ...data.assignments, ...data.outcomes].some(
      (row) => !data.tasks.some((t) => t.id === row.taskId),
    )
  )
    return fail();
  if (
    data.sessions.some((s) =>
      s.state === "finished"
        ? s.actualMs === undefined || s.endedAt === undefined || !s.result
        : s.state === "running"
          ? s.lastResumedAt === null
          : s.lastResumedAt !== null,
    )
  )
    return fail();
  return data;
}
export async function loadData(
  storage: KeyValueStorage,
  mode: "real" | "demo",
): Promise<AppData | null> {
  let raw;
  try {
    raw = await storage.getItem(STORAGE_KEYS[mode]);
  } catch {
    throw new Error(
      "기기 저장소에 접근하지 못했어요. 원본을 유지한 채 다시 불러올 수 있어요.",
    );
  }
  return raw === null ? null : decodeData(raw, mode);
}
export async function persistData(storage: KeyValueStorage, data: AppData) {
  const mode = data.settings.isDemo ? "demo" : "real";
  const raw = JSON.stringify(data);
  decodeData(raw, mode);
  try {
    await storage.setItem(STORAGE_KEYS[mode], raw);
  } catch {
    throw new Error(
      "기기에 저장하지 못했어요. 입력을 유지했으니 저장 공간을 확인하고 다시 시도해 주세요.",
    );
  }
}
export async function loadReal(storage: KeyValueStorage) {
  return (await loadData(storage, "real")) ?? emptyData();
}

// User-driven backup file. Wraps the same validated v1 snapshot; never includes demo data.
export const BACKUP_FORMAT = "ttikkeul-backup";
export interface BackupSummary {
  exportedAt: number;
  goalName: string | null;
  records: number;
  outcomes: number;
}
export function encodeBackup(data: AppData, now = Date.now()): string {
  if (data.settings.isDemo)
    throw new Error("샘플 기록은 백업하지 않아요. 내 기록으로 돌아와 주세요.");
  const raw = JSON.stringify(data);
  decodeData(raw, "real");
  return JSON.stringify({ format: BACKUP_FORMAT, exportedAt: now, data });
}
export function decodeBackup(raw: string): {
  data: AppData;
  summary: BackupSummary;
} {
  const invalid = () =>
    new Error(
      "티끌 백업 파일로 읽을 수 없어요. 내보낸 파일 내용을 그대로 넣었는지 확인해 주세요.",
    );
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    throw invalid();
  }
  if (
    !obj(parsed) ||
    parsed.format !== BACKUP_FORMAT ||
    !num(parsed.exportedAt) ||
    !obj(parsed.data)
  )
    throw invalid();
  let data: AppData;
  try {
    data = decodeData(JSON.stringify(parsed.data), "real");
  } catch {
    throw invalid();
  }
  return {
    data,
    summary: {
      exportedAt: parsed.exportedAt,
      goalName: data.goal?.name ?? null,
      records: data.records.length,
      outcomes: data.outcomes.length,
    },
  };
}
