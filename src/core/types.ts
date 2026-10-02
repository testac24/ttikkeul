export type GoalType = "english" | "reading" | "writing" | "custom";
export type Action = "screen" | "listen" | "type" | "speak";
export type Focus = 0 | 1 | 2;
export type Usability = "available" | "rest" | "unavailable";
export type Feedback = "time" | "context" | "difficult" | "interrupted";
export interface Goal {
  id: string;
  name: string;
  type: GoalType;
  unit: string;
  target: number;
  deadline?: string;
  material?: string;
  createdAt: number;
}
export interface Conditions {
  situation: string;
  usability: Usability;
  actions: Action[];
  focus: Focus;
  unsafe: boolean;
}
export interface TimeRecord extends Conditions {
  id: string;
  startAt: number;
  endAt: number;
  timezone: string;
}
export interface DailyCheckIn {
  date: string;
  status: "reviewed" | "none";
}
export interface AvailabilityRule extends Conditions {
  id: string;
  weekdays: number[];
  startMinute: number;
  duration: number;
  confirmed: boolean;
  evidenceIds: string[];
}
export interface TimeCandidate extends AvailabilityRule {
  observedWeekdays: number[];
}
export interface MicroTask {
  id: string;
  goalId: string;
  title: string;
  instructions: string;
  content?: string;
  minutes: number;
  setupMinutes: number;
  criterion: string;
  actions: Action[];
  focus: Focus;
  prerequisites: string[];
  format: "check" | "text";
  outputKey?: string;
  status: "pending" | "partial" | "completed";
  draft: string;
  archived?: boolean;
}
export interface Assignment {
  id: string;
  taskId: string;
  ruleId: string;
  startAt: number;
  endAt: number;
  slotEndAt: number;
  reason: string;
  situation: string;
  status: "planned" | "completed" | "partial" | "skipped" | "excluded";
}
export interface ExecutionSession {
  id: string;
  taskId: string;
  assignmentId?: string;
  startedAt: number;
  lastResumedAt: number | null;
  accumulatedMs: number;
  state: "running" | "paused" | "finished";
  needsReview: boolean;
  endedAt?: number;
  actualMs?: number;
  result?: "completed" | "partial" | "skipped";
  feedback?: Feedback;
  note: string;
}
export interface Outcome {
  id: string;
  goalId: string;
  taskId: string;
  text: string;
  createdAt: number;
}
// A finished or set-aside goal. Self-contained snapshot: its tasks, plans and
// sessions leave the active tables, but the results the user made are kept.
export interface GoalArchive {
  goal: Goal;
  endedAt: number;
  reason: "completed" | "paused";
  outcomes: Outcome[];
  completedTasks: number;
  executedMinutes: number;
}
export interface AppSettings {
  observationStart: string | null;
  phase: "onboarding" | "observing" | "planning" | "active";
  timezone: string;
  isDemo: boolean;
  schemaVersion: 1;
  planStart?: string;
  provisional: boolean;
  recentConditions?: Conditions;
}
export interface AppData {
  goal: Goal | null;
  records: TimeRecord[];
  checkIns: DailyCheckIn[];
  rules: AvailabilityRule[];
  tasks: MicroTask[];
  assignments: Assignment[];
  sessions: ExecutionSession[];
  outcomes: Outcome[];
  archivedGoals?: GoalArchive[];
  settings: AppSettings;
  revision: number;
}
export const ALLOCATION_RATIO = 0.7;
export const SCHEMA_VERSION = 1;
export const ACTION_LABELS: Record<Action, string> = {
  screen: "화면 보기",
  listen: "듣기",
  type: "글 입력",
  speak: "소리 내기",
};
export const FOCUS_LABELS = ["낮음", "보통", "높음"];
export const DAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"];
export const FEEDBACK_LABELS: Record<Feedback, string> = {
  time: "시간이 부족했음",
  context: "상황이 맞지 않았음",
  difficult: "너무 어려웠음",
  interrupted: "다른 일이 생겼음",
};
export const GOAL_LABELS: Record<GoalType, string> = {
  english: "영어 표현 익히기",
  reading: "독서하고 기록하기",
  writing: "짧은 글 쓰기",
  custom: "직접 만들기",
};
export function uid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
export function emptyData(isDemo = false): AppData {
  return {
    goal: null,
    records: [],
    checkIns: [],
    rules: [],
    tasks: [],
    assignments: [],
    sessions: [],
    outcomes: [],
    revision: 0,
    settings: {
      observationStart: null,
      phase: "onboarding",
      timezone:
        Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul",
      isDemo,
      schemaVersion: 1,
      provisional: false,
    },
  };
}
