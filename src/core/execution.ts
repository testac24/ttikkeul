import { AppData, ExecutionSession, Feedback, uid } from "./types";
import { activeSession, prerequisitesDone } from "./planner";
import { MINUTE } from "./time";

export function elapsedMs(session: ExecutionSession, now = Date.now()) {
  return (
    session.accumulatedMs +
    (session.state === "running" && session.lastResumedAt !== null
      ? Math.max(0, now - session.lastResumedAt)
      : 0)
  );
}
export function pause(
  session: ExecutionSession,
  now = Date.now(),
  needsReview = false,
): ExecutionSession {
  return session.state === "running"
    ? {
        ...session,
        accumulatedMs: elapsedMs(session, now),
        lastResumedAt: null,
        state: "paused",
        needsReview: session.needsReview || needsReview,
      }
    : session;
}
export function resume(
  session: ExecutionSession,
  now = Date.now(),
): ExecutionSession {
  return session.state === "paused"
    ? { ...session, lastResumedAt: now, state: "running" }
    : session;
}
export function restoreSession(
  session: ExecutionSession,
  now = Date.now(),
): ExecutionSession {
  return session.state === "running" ? pause(session, now, true) : session;
}
export function startSession(
  data: AppData,
  taskId: string,
  assignmentId?: string,
  now = Date.now(),
): AppData {
  if (activeSession(data))
    throw new Error(
      "이미 진행 중인 과제가 있어요. 먼저 이어 하거나 끝내 주세요.",
    );
  const task = data.tasks.find((t) => t.id === taskId && !t.archived);
  if (!task || task.status === "completed")
    throw new Error("이미 완료했거나 사용할 수 없는 과제예요.");
  if (!prerequisitesDone(task, data.tasks))
    throw new Error(
      "선행 과제를 먼저 마쳐 주세요. 아래 이전 과제에서 이어 할 수 있어요.",
    );
  if (
    assignmentId &&
    !data.assignments.some(
      (a) =>
        a.id === assignmentId && a.taskId === taskId && a.status === "planned",
    )
  )
    throw new Error("배정이 바뀌었어요. 오늘 화면에서 다시 선택해 주세요.");
  const session: ExecutionSession = {
    id: uid("session"),
    taskId,
    assignmentId,
    startedAt: now,
    lastResumedAt: now,
    accumulatedMs: 0,
    state: "running",
    needsReview: false,
    note: task.draft,
  };
  return { ...data, sessions: [...data.sessions, session] };
}
export interface FinishInput {
  result: "completed" | "partial" | "skipped";
  actualMinutes: number;
  text: string;
  checked: boolean;
  feedback?: Feedback;
}
export function finishSession(
  data: AppData,
  sessionId: string,
  input: FinishInput,
  now = Date.now(),
): AppData {
  const session = data.sessions.find((s) => s.id === sessionId);
  if (!session) throw new Error("실행 기록을 찾을 수 없어요.");
  if (session.state === "finished") return data; // idempotent across taps, retries, and restarts
  const task = data.tasks.find((t) => t.id === session.taskId);
  if (!task) throw new Error("과제를 찾을 수 없어요.");
  if (
    !Number.isFinite(input.actualMinutes) ||
    input.actualMinutes < 0 ||
    input.actualMinutes > 1440
  )
    throw new Error("실제 실행 시간은 0~1,440분 사이로 입력해 주세요.");
  if (
    input.result === "completed" &&
    (!input.checked || (task.format === "text" && !input.text.trim()))
  )
    throw new Error("완료 기준을 확인하고 필요한 결과를 남겨 주세요.");
  const outcomeId = task.outputKey;
  const outcomes =
    input.result === "completed" &&
    outcomeId &&
    !data.outcomes.some((o) => o.id === outcomeId)
      ? [
          ...data.outcomes,
          {
            id: outcomeId,
            goalId: task.goalId,
            taskId: task.id,
            text: input.text.trim(),
            createdAt: now,
          },
        ]
      : data.outcomes;
  return {
    ...data,
    outcomes,
    tasks: data.tasks.map((t) =>
      t.id === task.id
        ? {
            ...t,
            status:
              input.result === "completed"
                ? "completed"
                : input.result === "partial" || t.status === "partial"
                  ? "partial"
                  : "pending",
            draft: input.text || t.draft,
          }
        : t,
    ),
    sessions: data.sessions.map((s) =>
      s.id === session.id
        ? {
            ...pause(s, now),
            state: "finished",
            endedAt: now,
            actualMs: input.actualMinutes * MINUTE,
            result: input.result,
            feedback: input.feedback,
            note: input.text,
          }
        : s,
    ),
    assignments: data.assignments.map((a) =>
      (a.taskId === task.id &&
        a.status === "planned" &&
        input.result === "completed") ||
      a.id === session.assignmentId
        ? { ...a, status: input.result }
        : a,
    ),
  };
}
