import {
  AppData,
  AvailabilityRule,
  DailyCheckIn,
  Goal,
  GoalArchive,
  MicroTask,
  TimeRecord,
} from "./types";
import {
  addDays,
  dateKey,
  minutesInRange,
  observation,
  parseLocal,
  safeConditions,
  validateRecord,
} from "./time";
import { generateTasks, GOAL_DEFAULTS } from "./tasks";
import { activeSession } from "./planner";

export function saveGoal(data: AppData, goal: Goal): AppData {
  if (!goal.name.trim() || !goal.unit.trim())
    throw new Error("목표 이름과 결과물 단위를 적어 주세요.");
  if (
    !Number.isInteger(goal.target) ||
    goal.target < 1 ||
    goal.target > GOAL_DEFAULTS[goal.type].max
  )
    throw new Error(
      `목표 수량은 1~${GOAL_DEFAULTS[goal.type].max} 사이의 정수로 입력해 주세요.`,
    );
  if (
    goal.deadline &&
    (!Number.isFinite(parseLocal(goal.deadline)) || goal.deadline < dateKey())
  )
    throw new Error("희망 기한은 오늘 이후의 날짜로 입력해 주세요.");
  if (goal.type === "reading" && !goal.material?.trim())
    throw new Error("직접 읽을 책의 이름을 적어 주세요.");
  if (data.goal && (data.goal.id !== goal.id || data.goal.type !== goal.type))
    throw new Error(
      "첫 버전에서는 한 목표를 이어서 진행해요. 목표 유형은 바꿀 수 없어요.",
    );
  const generated = generateTasks(goal),
    generatedIds = new Set(generated.map((t) => t.id));
  const tasks =
    goal.type === "custom"
      ? data.tasks
      : [
          ...data.tasks.map((t) => ({
            ...t,
            archived:
              !generatedIds.has(t.id) &&
              t.status !== "completed" &&
              activeSession(data)?.taskId !== t.id,
          })),
          ...generated.filter((t) => !data.tasks.some((p) => p.id === t.id)),
        ];
  return {
    ...data,
    goal,
    tasks,
    assignments: data.assignments.map((a) =>
      a.startAt > Date.now() &&
      a.status === "planned" &&
      tasks.some((t) => t.id === a.taskId && t.archived) &&
      activeSession(data)?.taskId !== a.taskId
        ? { ...a, status: "excluded" }
        : a,
    ),
    settings: {
      ...data.settings,
      observationStart: data.settings.observationStart || dateKey(),
      phase:
        data.settings.phase === "onboarding"
          ? "observing"
          : data.settings.phase,
    },
  };
}
// Finish or set aside the current goal. Time records, check-ins and confirmed
// time slots describe the user's life, not the goal, so they stay for the next one.
export function archiveGoal(
  data: AppData,
  reason: GoalArchive["reason"],
  now = Date.now(),
): AppData {
  const goal = data.goal;
  if (!goal) throw new Error("마무리할 목표가 없어요.");
  if (activeSession(data))
    throw new Error(
      "진행 중인 실행을 먼저 끝내 주세요. 그다음 목표를 마무리할 수 있어요.",
    );
  const archive: GoalArchive = {
    goal,
    endedAt: now,
    reason,
    outcomes: data.outcomes.filter((o) => o.goalId === goal.id),
    completedTasks: data.tasks.filter((t) => t.status === "completed").length,
    executedMinutes: Math.round(
      data.sessions.reduce((sum, s) => sum + (s.actualMs ?? 0), 0) / 60000,
    ),
  };
  const { planStart, ...settings } = data.settings;
  return {
    ...data,
    goal: null,
    tasks: [],
    assignments: [],
    sessions: [],
    outcomes: [],
    archivedGoals: [archive, ...(data.archivedGoals ?? [])],
    settings: {
      ...settings,
      phase:
        data.settings.phase === "active" ? "planning" : data.settings.phase,
    },
  };
}
export function saveRecord(
  data: AppData,
  record: TimeRecord,
  now = Date.now(),
): AppData {
  const error = validateRecord(record, data.records, now);
  if (error) throw new Error(error);
  return {
    ...data,
    records: [...data.records.filter((r) => r.id !== record.id), record].sort(
      (a, b) => b.startAt - a.startAt,
    ),
    checkIns: data.checkIns.filter(
      (c) =>
        c.status !== "none" ||
        !safeConditions(record) ||
        minutesInRange(
          record,
          parseLocal(c.date),
          parseLocal(addDays(c.date, 1)),
        ) === 0,
    ),
    settings: {
      ...data.settings,
      recentConditions: {
        situation: record.situation,
        usability: record.usability,
        actions: record.actions,
        focus: record.focus,
        unsafe: record.unsafe,
      },
    },
  };
}
export function checkIn(data: AppData, entry: DailyCheckIn): AppData {
  if (!Number.isFinite(parseLocal(entry.date)) || entry.date > dateKey())
    throw new Error("오늘 또는 지난 날짜를 확인해 주세요.");
  if (
    entry.status === "none" &&
    data.records.some(
      (r) =>
        safeConditions(r) &&
        minutesInRange(
          r,
          parseLocal(entry.date),
          parseLocal(addDays(entry.date, 1)),
        ) > 0,
    )
  )
    throw new Error(
      "활용 가능한 기록이 있어요. 기록을 수정하거나 ‘기록 확인 완료’를 선택해 주세요.",
    );
  return {
    ...data,
    checkIns: [...data.checkIns.filter((c) => c.date !== entry.date), entry],
  };
}
export function validateRule(rule: AvailabilityRule) {
  if (!rule.situation.trim()) throw new Error("상황을 적어 주세요.");
  if (
    !rule.weekdays.length ||
    rule.weekdays.some((d) => !Number.isInteger(d) || d < 0 || d > 6)
  )
    throw new Error("사용할 요일을 하나 이상 골라 주세요.");
  if (
    !Number.isInteger(rule.startMinute) ||
    rule.startMinute < 0 ||
    rule.startMinute > 1439
  )
    throw new Error("시작 시각을 확인해 주세요.");
  if (
    !Number.isInteger(rule.duration) ||
    rule.duration < 1 ||
    rule.duration > 180
  )
    throw new Error("시간대 길이는 1~180분 사이로 정해 주세요.");
}
export function saveRule(data: AppData, rule: AvailabilityRule): AppData {
  validateRule(rule);
  return {
    ...data,
    rules: [...data.rules.filter((r) => r.id !== rule.id), rule],
    settings: {
      ...data.settings,
      phase:
        data.settings.phase === "observing" ? "planning" : data.settings.phase,
      provisional:
        data.settings.phase === "observing"
          ? !observation(data).sufficient
          : data.settings.provisional,
    },
    assignments: data.assignments.map((a) =>
      a.ruleId === rule.id &&
      a.status === "planned" &&
      a.startAt >= Date.now() &&
      a.taskId !== activeSession(data)?.taskId
        ? { ...a, status: "excluded" }
        : a,
    ),
  };
}
export function preparePlan(data: AppData, provisional: boolean): AppData {
  if (!provisional && !observation(data).sufficient)
    throw new Error(
      "아직 관찰 자료가 부족해요. 임시 계획으로 시작하거나 기록을 더 모아 주세요.",
    );
  return {
    ...data,
    settings: { ...data.settings, phase: "planning", provisional },
  };
}
export function saveCustomTask(data: AppData, task: MicroTask): AppData {
  if (data.goal?.type !== "custom" || task.goalId !== data.goal.id)
    throw new Error("직접 만든 목표에서 과제를 편집할 수 있어요.");
  if (!task.title.trim() || !task.instructions.trim() || !task.criterion.trim())
    throw new Error("제목, 행동 안내, 완료 기준을 모두 적어 주세요.");
  if (![3, 5, 10, 15].includes(task.minutes))
    throw new Error("예상 시간은 3·5·10·15분 중 선택해 주세요.");
  if (!task.actions.length)
    throw new Error("이 과제에 필요한 행동을 하나 이상 골라 주세요.");
  if (
    activeSession(data)?.taskId === task.id ||
    data.tasks.find((t) => t.id === task.id)?.status === "completed"
  )
    throw new Error("진행 중이거나 완료한 과제의 내용은 보존해요.");
  const tasks = [...data.tasks.filter((t) => t.id !== task.id), task];
  const visit = (id: string, seen: Set<string>): boolean => {
    if (seen.has(id)) return true;
    const t = tasks.find((t) => t.id === id);
    return !t || t.prerequisites.some((p) => visit(p, new Set([...seen, id])));
  };
  if (visit(task.id, new Set()))
    throw new Error(
      "선행 과제가 서로를 가리키거나 존재하지 않아요. 순서를 확인해 주세요.",
    );
  return {
    ...data,
    tasks,
    assignments: data.assignments.map((a) =>
      a.taskId === task.id && a.startAt >= Date.now() && a.status === "planned"
        ? { ...a, status: "excluded" }
        : a,
    ),
  };
}
export function removeCustomTask(data: AppData, id: string): AppData {
  if (
    activeSession(data)?.taskId === id ||
    data.tasks.some((t) => !t.archived && t.prerequisites.includes(id))
  )
    throw new Error(
      "진행 중이거나 다른 과제의 선행 과제예요. 연결을 먼저 정리해 주세요.",
    );
  return {
    ...data,
    tasks: data.tasks.map((t) => (t.id === id ? { ...t, archived: true } : t)),
    assignments: data.assignments.map((a) =>
      a.taskId === id && a.startAt >= Date.now() && a.status === "planned"
        ? { ...a, status: "excluded" }
        : a,
    ),
  };
}
