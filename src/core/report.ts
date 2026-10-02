import { AppData } from "./types";
import {
  addDays,
  availableMinutes,
  dateKey,
  MINUTE,
  parseLocal,
  weekDates,
} from "./time";

export function report(data: AppData, from: string) {
  const end = addDays(from, 7),
    startAt = parseLocal(from),
    endAt = parseLocal(end);
  const sessions = data.sessions.filter(
    (s) =>
      s.state === "finished" && s.endedAt! >= startAt && s.endedAt! < endAt,
  );
  const assignments = data.assignments.filter(
    (a) => a.status !== "excluded" && a.startAt >= startAt && a.startAt < endAt,
  );
  const outcomes = data.outcomes.filter(
    (o) => o.createdAt >= startAt && o.createdAt < endAt,
  );
  const completed = new Set(
    sessions.filter((s) => s.result === "completed").map((s) => s.taskId),
  );
  const bySituation = Object.entries(
    sessions.reduce<
      Record<string, { minutes: number; completed: number; issues: number }>
    >((acc, s) => {
      const key =
        data.assignments.find((a) => a.id === s.assignmentId)?.situation ||
        "지금 잠깐 / 직접 실행";
      const prev = acc[key] || { minutes: 0, completed: 0, issues: 0 };
      acc[key] = {
        minutes: prev.minutes + (s.actualMs || 0) / MINUTE,
        completed: prev.completed + Number(s.result === "completed"),
        issues: prev.issues + Number(!!s.feedback),
      };
      return acc;
    }, {}),
  );
  return {
    from,
    end,
    discovered: availableMinutes(data.records, from, end),
    planned: assignments.reduce(
      (s, a) => s + (a.endAt - a.startAt) / MINUTE,
      0,
    ),
    actual: sessions.reduce((sum, s) => sum + (s.actualMs || 0) / MINUTE, 0),
    completed: completed.size,
    outcomes,
    bySituation,
    difficulties: sessions.filter((s) => !!s.feedback),
    cumulative: data.outcomes.filter((o) => o.createdAt < endAt).length,
    days: weekDates(from).map((day) => ({
      date: day,
      minutes: sessions
        .filter((s) => dateKey(s.endedAt!) === day)
        .reduce((sum, s) => sum + (s.actualMs || 0) / MINUTE, 0),
    })),
  };
}
