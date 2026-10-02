import {
  ALLOCATION_RATIO,
  AppData,
  Assignment,
  AvailabilityRule,
  Conditions,
  MicroTask,
} from "./types";
import {
  MINUTE,
  minuteLabel,
  overlaps,
  parseLocal,
  safeConditions,
  weekDates,
} from "./time";

export interface Slot {
  rule: AvailabilityRule;
  startAt: number;
  endAt: number;
}
export interface PlanProposal {
  assignments: Assignment[];
  added: Assignment[];
  removed: Assignment[];
  available: number;
  budget: number;
  used: number;
  baseRevision: number;
  start: string;
}
export function fits(task: MicroTask, conditions: Conditions, minutes: number) {
  return (
    !task.archived &&
    safeConditions(conditions) &&
    conditions.actions.some((a) => a === "screen" || a === "type") &&
    task.minutes + task.setupMinutes <= minutes &&
    task.focus <= conditions.focus &&
    task.actions.every((a) => conditions.actions.includes(a))
  );
}
export function slotsFor(
  rules: AvailabilityRule[],
  start: string,
  now: number,
): Slot[] {
  return weekDates(start)
    .flatMap((date) =>
      rules
        .filter(
          (r) =>
            r.confirmed &&
            safeConditions(r) &&
            r.weekdays.includes(new Date(parseLocal(date, "12:00")).getDay()),
        )
        .map((rule) => {
          const startAt = parseLocal(date, minuteLabel(rule.startMinute));
          return { rule, startAt, endAt: startAt + rule.duration * MINUTE };
        }),
    )
    .filter((s) => Number.isFinite(s.startAt) && s.startAt >= now)
    .sort(
      (a, b) => a.startAt - b.startAt || a.rule.id.localeCompare(b.rule.id),
    );
}
export function unionMinutes(slots: { startAt: number; endAt: number }[]) {
  let end = -Infinity,
    total = 0;
  for (const slot of [...slots].sort((a, b) => a.startAt - b.startAt)) {
    total += Math.max(0, slot.endAt - Math.max(slot.startAt, end));
    end = Math.max(end, slot.endAt);
  }
  return total / MINUTE;
}
export function prerequisitesDone(task: MicroTask, tasks: MicroTask[]) {
  return task.prerequisites.every((id) =>
    tasks.some((t) => t.id === id && t.status === "completed"),
  );
}
export function activeSession(data: AppData) {
  return data.sessions.find((s) => s.state !== "finished");
}
export function createPlan(
  data: AppData,
  start: string,
  now: number,
): PlanProposal {
  if (!Number.isFinite(parseLocal(start)))
    throw new Error("계획 시작 날짜를 확인해 주세요.");
  const slots = slotsFor(data.rules, start, now);
  const available = unionMinutes(slots),
    budget = Math.floor(available * ALLOCATION_RATIO);
  const active = activeSession(data);
  // Past and non-planned rows are historical facts. A pending task from the past can be proposed again, never silently moved.
  const keep = data.assignments.filter(
    (a) =>
      a.startAt < now || a.status !== "planned" || a.taskId === active?.taskId,
  );
  const removed = data.assignments.filter((a) => !keep.includes(a));
  const horizonEnd = parseLocal(weekDates(start).at(-1)!, "23:59") + MINUTE;
  let used = keep
    .filter(
      (a) =>
        a.status !== "excluded" &&
        a.startAt >= parseLocal(start) &&
        a.startAt < horizonEnd,
    )
    .reduce((s, a) => s + (a.endAt - a.startAt) / MINUTE, 0);
  const added: Assignment[] = [];
  const selected = new Set(
    keep
      .filter((a) => a.startAt >= now && a.status !== "excluded")
      .map((a) => a.taskId),
  );
  if (active) selected.add(active.taskId);
  const candidates = data.tasks.filter(
    (t) => t.status !== "completed" && !t.archived,
  );
  for (const slot of slots) {
    const occupied = [...keep, ...added].filter((a) => a.status !== "excluded");
    if (
      occupied.some((a) =>
        overlaps(slot, { startAt: a.startAt, endAt: a.slotEndAt }),
      )
    )
      continue;
    const task = candidates.find(
      (t) =>
        !selected.has(t.id) &&
        fits(t, slot.rule, slot.rule.duration) &&
        used + t.minutes + t.setupMinutes <= budget &&
        t.prerequisites.every(
          (id) =>
            data.tasks.some((p) => p.id === id && p.status === "completed") ||
            added.some((a) => a.taskId === id && a.endAt <= slot.startAt) ||
            keep.some(
              (a) =>
                a.taskId === id &&
                a.status === "planned" &&
                a.startAt >= now &&
                a.endAt <= slot.startAt,
            ),
        ),
    );
    if (!task) continue;
    added.push({
      id: `assignment_${data.revision}_${slot.rule.id}_${slot.startAt}_${task.id}`,
      taskId: task.id,
      ruleId: slot.rule.id,
      startAt: slot.startAt,
      endAt: slot.startAt + (task.minutes + task.setupMinutes) * MINUTE,
      slotEndAt: slot.endAt,
      status: "planned",
      situation: slot.rule.situation,
      reason: `${slot.rule.situation}에서 가능한 행동은 ${task.actions.map((a) => ({ screen: "화면 보기", listen: "듣기", type: "글 입력", speak: "소리 내기" })[a]).join("·")}예요. 확인한 ${slot.rule.duration}분 안에 ${task.minutes}분 과제와 준비 ${task.setupMinutes}분이 들어가요.`,
    });
    selected.add(task.id);
    used += task.minutes + task.setupMinutes;
  }
  return {
    assignments: [...keep, ...added].sort((a, b) => a.startAt - b.startAt),
    added,
    removed,
    available,
    budget,
    used,
    baseRevision: data.revision,
    start,
  };
}
export function applyPlan(
  data: AppData,
  plan: PlanProposal,
  now: number,
): AppData {
  if (plan.baseRevision !== data.revision)
    throw new Error("기록이 바뀌었어요. 변경안을 다시 확인해 주세요.");
  if (plan.added.some((a) => a.startAt < now))
    throw new Error(
      "검토하는 동안 시작 시각이 지난 과제가 있어요. 계획안을 다시 만들어 주세요.",
    );
  return {
    ...data,
    assignments: plan.assignments,
    settings: { ...data.settings, phase: "active", planStart: plan.start },
  };
}
export function recommend(
  data: AppData,
  conditions: Conditions,
  minutes: number,
): { task?: MicroTask; reason?: string } {
  if (activeSession(data))
    return { reason: "진행 중인 과제가 있어요. 먼저 이어 하거나 끝내 주세요." };
  if (!safeConditions(conditions))
    return {
      reason:
        "쉬는 시간과 안전하지 않은 이동 중에는 과제를 추천하지 않아요. 편안한 때 다시 찾아주세요.",
    };
  const task = data.tasks.find(
    (t) =>
      t.status !== "completed" &&
      fits(t, conditions, minutes) &&
      prerequisitesDone(t, data.tasks),
  );
  return task
    ? { task }
    : {
        reason:
          "준비 시간을 포함해 지금의 시간·행동·집중 조건에 맞는 미완료 과제가 없어요. 이 시간은 편히 쉬어도 괜찮아요.",
      };
}
export function moveOptions(
  data: AppData,
  assignment: Assignment,
  start: string,
  now = Date.now(),
) {
  const task = data.tasks.find((t) => t.id === assignment.taskId);
  if (
    !task ||
    assignment.startAt < now ||
    assignment.status !== "planned" ||
    activeSession(data)?.taskId === task.id
  )
    return [];
  const others = data.assignments.filter(
    (a) => a.id !== assignment.id && a.status !== "excluded",
  );
  return slotsFor(data.rules, start, now).filter((slot) => {
    const endAt = slot.startAt + (task.minutes + task.setupMinutes) * MINUTE;
    return (
      fits(task, slot.rule, slot.rule.duration) &&
      !others.some((a) =>
        overlaps(slot, { startAt: a.startAt, endAt: a.slotEndAt }),
      ) &&
      task.prerequisites.every(
        (id) =>
          data.tasks.some((t) => t.id === id && t.status === "completed") ||
          others.some(
            (a) =>
              a.taskId === id &&
              a.status === "planned" &&
              a.startAt >= now &&
              a.endAt <= slot.startAt,
          ),
      ) &&
      !others.some(
        (a) =>
          data.tasks
            .find((t) => t.id === a.taskId)
            ?.prerequisites.includes(task.id) &&
          a.status === "planned" &&
          a.startAt < endAt,
      )
    );
  });
}
