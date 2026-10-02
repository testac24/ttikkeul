import {
  AppData,
  AvailabilityRule,
  Goal,
  TimeRecord,
  emptyData,
} from "./types";
import { addDays, analyzeRecords, dateKey, MINUTE, parseLocal } from "./time";
import { generateTasks } from "./tasks";
import { createPlan } from "./planner";
import { finishSession, startSession } from "./execution";

export function makeDemo(now = Date.now()): AppData {
  const today = dateKey(now),
    start = addDays(today, -7);
  const goal: Goal = {
    id: "demo_goal",
    type: "english",
    name: "일상 영어를 내 문장으로",
    target: 20,
    unit: "내 문장",
    createdAt: parseLocal(start),
  };
  let data = emptyData(true);
  data.goal = goal;
  data.tasks = generateTasks(goal);
  data.settings = {
    ...data.settings,
    phase: "active",
    observationStart: start,
    planStart: today,
  };
  const record = (
    day: string,
    time: string,
    minutes: number,
    situation: string,
    actions: TimeRecord["actions"],
    usability: TimeRecord["usability"] = "available",
    focus: TimeRecord["focus"] = 1,
    unsafe = false,
  ): TimeRecord => ({
    id: `demo_${day}_${time}`,
    startAt: parseLocal(day, time),
    endAt: parseLocal(day, time) + minutes * MINUTE,
    situation,
    usability,
    actions,
    focus,
    unsafe,
    timezone: data.settings.timezone,
  });
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    data.checkIns.push({ date: day, status: i === 4 ? "none" : "reviewed" });
    if (i === 4) continue;
    data.records.push(
      record(day, i % 2 ? "08:12" : "08:20", 15 + (i % 3) * 5, "출근길", [
        "screen",
        "type",
      ]),
    );
    data.records.push(
      record(day, "12:40", 10 + (i % 2) * 5, "점심 후", ["screen", "type"]),
    );
    data.records.push(
      record(day, "18:30", 15, "걸어서 퇴근", ["listen"], "available", 0),
    );
    data.records.push(
      record(day, "21:00", 20, "집에서 쉬기", ["screen"], "rest", 0),
    );
  }
  data.records.push(
    record(
      addDays(start, 2),
      "16:00",
      10,
      "이동 중 운전",
      ["listen"],
      "unavailable",
      0,
      true,
    ),
  );
  data.rules = analyzeRecords(data.records).map(
    (candidate): AvailabilityRule => ({ ...candidate, confirmed: true }),
  );
  const initial = createPlan(data, start, parseLocal(start));
  data.assignments = initial.assignments;
  for (let i = 0; i < 3; i++) {
    const assignment = data.assignments.find(
      (a) => a.taskId === data.tasks[i].id,
    )!;
    data = startSession(
      data,
      data.tasks[i].id,
      assignment?.id,
      assignment?.startAt || parseLocal(addDays(start, i), "12:40"),
    );
    const session = data.sessions.at(-1)!;
    data = finishSession(
      data,
      session.id,
      {
        result: "completed",
        actualMinutes: [3, 3, 5][i],
        text: ["", "a small bookstore", "I’m looking for a small bookstore."][
          i
        ],
        checked: true,
      },
      session.startedAt + [3, 3, 5][i] * MINUTE,
    );
  }
  const next = data.tasks[3];
  data = startSession(
    data,
    next.id,
    undefined,
    parseLocal(addDays(today, -1), "19:10"),
  );
  data = finishSession(
    data,
    data.sessions.at(-1)!.id,
    {
      result: "partial",
      actualMinutes: 2,
      text: "표현을 한 번 더 읽었어요.",
      checked: false,
      feedback: "interrupted",
    },
    parseLocal(addDays(today, -1), "19:12"),
  );
  data.assignments = createPlan(data, today, now).assignments;
  return data;
}
