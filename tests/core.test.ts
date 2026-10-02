import test from "node:test";
import assert from "node:assert/strict";
import {
  AppData,
  AvailabilityRule,
  Conditions,
  Goal,
  MicroTask,
  TimeRecord,
  emptyData,
} from "../src/core/types";
import {
  addDays,
  analyzeRecords,
  availableMinutes,
  dateKey,
  MINUTE,
  observation,
  overlaps,
  parseLocal,
  validateRecord,
} from "../src/core/time";
import {
  applyPlan,
  createPlan,
  fits,
  moveOptions,
  recommend,
  unionMinutes,
} from "../src/core/planner";
import {
  elapsedMs,
  finishSession,
  pause,
  restoreSession,
  resume,
  startSession,
} from "../src/core/execution";
import {
  decodeBackup,
  decodeData,
  encodeBackup,
  loadData,
  persistData,
  STORAGE_KEYS,
} from "../src/core/storage";
import { generateTasks } from "../src/core/tasks";
import {
  archiveGoal,
  checkIn,
  removeCustomTask,
  saveCustomTask,
  saveGoal,
  saveRecord,
} from "../src/core/reducer";
import { makeDemo } from "../src/core/demo";
import { report } from "../src/core/report";

const NOW = parseLocal("2026-09-21", "07:00");
const c: Conditions = {
  situation: "출근길",
  usability: "available",
  actions: ["screen", "type"],
  focus: 1,
  unsafe: false,
};
const goal: Goal = {
  id: "g",
  name: "내 문장",
  type: "english",
  unit: "문장",
  target: 20,
  createdAt: NOW,
};
function rec(
  id: string,
  day = "2026-09-20",
  time = "08:00",
  minutes = 15,
  options: Partial<TimeRecord> = {},
): TimeRecord {
  return {
    id,
    ...c,
    startAt: parseLocal(day, time),
    endAt: parseLocal(day, time) + minutes * MINUTE,
    timezone: "Asia/Seoul",
    ...options,
  };
}
function task(id: string, options: Partial<MicroTask> = {}): MicroTask {
  return {
    id,
    goalId: "g",
    title: id,
    instructions: "행동",
    criterion: "기준",
    minutes: 5,
    setupMinutes: 1,
    focus: 0,
    actions: ["screen"],
    prerequisites: [],
    format: "check",
    status: "pending",
    draft: "",
    ...options,
  };
}
function rule(
  id = "r",
  options: Partial<AvailabilityRule> = {},
): AvailabilityRule {
  return {
    id,
    ...c,
    confirmed: true,
    weekdays: [1, 2, 3, 4, 5],
    startMinute: 480,
    duration: 20,
    evidenceIds: [],
    ...options,
  };
}
function state(): AppData {
  return {
    ...emptyData(),
    goal,
    tasks: Array.from({ length: 15 }, (_, i) => task(`t${i}`)),
    rules: [rule()],
    settings: {
      ...emptyData().settings,
      observationStart: "2026-09-21",
      phase: "observing",
    },
  };
}
const start = "2026-09-21";

test("자정 넘어간 기록은 실제 날짜와 20분을 유지한다", () => {
  const r = rec("a", "2026-09-20", "23:50", 20);
  assert.equal(dateKey(r.endAt), "2026-09-21");
  assert.equal(availableMinutes([r]), 20);
  assert.equal(availableMinutes([r], "2026-09-20", "2026-09-21"), 10);
  assert.equal(availableMinutes([r], "2026-09-21", "2026-09-22"), 10);
});
test("월말·연말 날짜 경계 및 잘못된 날짜 검증", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.ok(Number.isNaN(parseLocal("2026-02-30")));
  assert.ok(Number.isNaN(parseLocal(start, "24:10")));
});
test("0분, 뒤바뀐 시각, 미래 기록 차단", () => {
  for (const minutes of [0, -5])
    assert.ok(validateRecord(rec("a", start, "06:00", minutes), [], NOW));
  assert.ok(validateRecord(rec("a", start, "08:00"), [], NOW));
});
test("시간 중복 차단, 경계 접점 및 자신의 수정 허용", () => {
  const original = rec("a");
  assert.ok(validateRecord(rec("b", undefined, "08:10"), [original], NOW));
  assert.equal(
    validateRecord(rec("b", undefined, "08:15"), [original], NOW),
    null,
  );
  assert.equal(validateRecord(original, [original], NOW), null);
});
test("휴식, 사용 불가, 위험한 이동은 발견 시간에서 제외", () => {
  const records = [
    rec("a"),
    rec("b", undefined, "09:00", 10, { usability: "rest" }),
    rec("c", undefined, "10:00", 20, { usability: "unavailable" }),
    rec("d", undefined, "11:00", 20, { unsafe: true }),
  ];
  assert.equal(availableMinutes(records), 15);
  assert.equal(analyzeRecords(records).length, 1);
});
test("같은 이동도 출근·퇴근 시각은 분리하고 관찰된 요일만 사용", () => {
  const candidates = analyzeRecords([
    rec("a", "2026-09-14"),
    rec("b", "2026-09-15", "08:20", 25),
    rec("c", "2026-09-15", "18:00"),
  ]);
  assert.equal(candidates.length, 2);
  assert.deepEqual(candidates[0].weekdays, [1, 2]);
  assert.equal(candidates[0].duration, 20);
  assert.equal(candidates[0].startMinute, 490);
  assert.equal(candidates[0].confirmed, false);
  assert.equal(candidates[1].evidenceIds.length, 1);
});
test("자정 근처 시작 시각은 원형 거리로 묶는다", () => {
  assert.equal(
    analyzeRecords([
      rec("a", undefined, "23:50"),
      rec("b", "2026-09-19", "00:10"),
    ]).length,
    1,
  );
});
test("조건의 공통분모와 낮은 집중 여유를 사용한다", () => {
  const a = analyzeRecords([
    rec("a"),
    rec("b", "2026-09-19", "08:05", 10, { actions: ["screen"], focus: 0 }),
  ])[0];
  assert.deepEqual(a.actions, ["screen"]);
  assert.equal(a.focus, 0);
});
test("기록이 없는 날을 시간이 없었던 날로 채우지 않는다", () => {
  const s = state();
  s.checkIns = [{ date: start, status: "none" }];
  const o = observation(s, "2026-09-27");
  assert.equal(o.checked, 1);
  assert.equal(o.missing.length, 6);
  assert.equal(o.sufficient, false);
});
test("미확인·휴식·사용 불가·위험 시간대 제외", () => {
  for (const option of [
    { confirmed: false },
    { usability: "rest" as const },
    { usability: "unavailable" as const },
    { unsafe: true },
    { situation: "운전 중" },
  ]) {
    const s = state();
    s.rules = [rule("r", option)];
    assert.equal(createPlan(s, start, NOW).added.length, 0);
  }
});
test("과제 및 준비 시간 모두 길이에 맞아야 한다", () => {
  assert.equal(fits(task("x"), c, 5), false);
  assert.equal(fits(task("x"), c, 6), true);
});
test("행동·집중 조건 불일치 제외, 듣기 시간에는 듣기 과제만", () => {
  assert.equal(
    fits(task("x", { actions: ["type"] }), { ...c, actions: ["screen"] }, 20),
    false,
  );
  assert.equal(fits(task("x", { focus: 2 }), c, 20), false);
  const s = state();
  s.rules = [rule("r", { actions: ["listen"] })];
  assert.equal(createPlan(s, start, NOW).added.length, 0);
  s.tasks.push(task("l", { actions: ["listen"], focus: 0, prerequisites: [] }));
  const added = createPlan(s, start, NOW).added;
  assert.ok(added.length > 0);
  assert.ok(added.every((a) => a.taskId === "l"));
});
test("100분 확인 시간에서 준비 포함 70분을 넘지 않는다", () => {
  const s = state();
  s.tasks = s.tasks.map((t) => ({ ...t, minutes: 14 }));
  const p = createPlan(s, start, NOW);
  assert.equal(p.available, 100);
  assert.equal(p.budget, 70);
  assert.equal(p.used, 60);
  assert.ok(p.used <= p.budget);
});
test("겹치는 시간대는 예산에서 한 번만 세고 중복 배정하지 않는다", () => {
  const s = state();
  s.rules.push(rule("r2", { startMinute: 485 }));
  const p = createPlan(s, start, NOW);
  assert.equal(p.available, 125);
  assert.equal(new Set(p.added.map((a) => a.taskId)).size, p.added.length);
  assert.ok(
    !p.added.some((a, i) => p.added.some((b, j) => i !== j && overlaps(a, b))),
  );
});
test("선행 과제는 계획에서 먼저 끝나고 실제 실행 전에 완료해야 한다", () => {
  const s = state();
  s.tasks = [task("b", { prerequisites: ["a"] }), task("a")];
  const p = createPlan(s, start, NOW);
  assert.deepEqual(
    p.added.map((a) => a.taskId),
    ["a", "b"],
  );
  assert.ok(p.added[0].endAt < p.added[1].startAt);
  assert.throws(() => startSession(s, "b", undefined, NOW), /선행/);
});
test("과거 시각 배정 금지, 조건에 안 맞으면 빈 시간 유지", () => {
  const s = state();
  s.tasks = [task("x", { minutes: 25 })];
  assert.equal(createPlan(s, start, NOW).added.length, 0);
  s.tasks = [task("y")];
  assert.ok(
    createPlan(s, start, parseLocal(start, "09:00")).added.every(
      (a) => dateKey(a.startAt) > start,
    ),
  );
});
test("일시정지 및 재개는 중단된 시간을 제외한다", () => {
  const s = startSession(state(), "t0", undefined, NOW).sessions[0];
  const paused = pause(s, NOW + 2 * MINUTE);
  const resumed = resume(paused, NOW + 10 * MINUTE);
  assert.equal(elapsedMs(resumed, NOW + 13 * MINUTE), 5 * MINUTE);
  assert.equal(elapsedMs(paused, NOW + 15 * MINUTE), 2 * MINUTE);
});
test("앱 재실행 후 타임스탬프에서 복원하고 실제 시간 재확인 요청", () => {
  const s = startSession(state(), "t0", undefined, NOW).sessions[0];
  const restored = restoreSession(
    JSON.parse(JSON.stringify(s)),
    NOW + 20 * MINUTE,
  );
  assert.equal(restored.state, "paused");
  assert.equal(restored.needsReview, true);
  assert.equal(restored.accumulatedMs, 20 * MINUTE);
});
test("시간 경과만으로 과제를 완료 처리하지 않는다", () => {
  const s = startSession(state(), "t0", undefined, NOW);
  assert.equal(elapsedMs(s.sessions[0], NOW + 99 * MINUTE), 99 * MINUTE);
  assert.equal(s.tasks[0].status, "pending");
});
test("완료 연타와 재시도는 세션·결과물·실행 시간을 중복 저장하지 않는다", () => {
  let s = state();
  s.tasks = [task("x", { format: "text", outputKey: "output" })];
  s = startSession(s, "x", undefined, NOW);
  const input = {
    result: "completed" as const,
    actualMinutes: 4,
    text: "내 문장",
    checked: true,
  };
  const id = s.sessions[0].id;
  const once = finishSession(s, id, input, NOW + 5 * MINUTE);
  const twice = finishSession(once, id, input, NOW + 6 * MINUTE);
  assert.equal(once, twice);
  assert.equal(twice.outcomes.length, 1);
  assert.equal(twice.sessions[0].actualMs, 4 * MINUTE);
});
test("동일 결과물 키는 서로 다른 세션에서도 한 번만 집계", () => {
  let s = state();
  s.tasks = [
    task("a", { format: "text", outputKey: "one" }),
    task("b", { format: "text", outputKey: "one" }),
  ];
  for (const id of ["a", "b"]) {
    s = startSession(s, id, undefined, NOW);
    s = finishSession(
      s,
      s.sessions.at(-1)!.id,
      { result: "completed", actualMinutes: 3, text: "문장", checked: true },
      NOW + MINUTE,
    );
  }
  assert.equal(s.outcomes.length, 1);
  assert.equal(s.sessions.length, 2);
});
test("부분 진행 초안을 저장하고 다음 세션에서 이어간다", () => {
  let s = startSession(state(), "t0", undefined, NOW);
  s = finishSession(
    s,
    s.sessions[0].id,
    {
      result: "partial",
      actualMinutes: 2,
      text: "이어서 쓸 내용",
      checked: false,
    },
    NOW + 2 * MINUTE,
  );
  assert.equal(s.tasks[0].status, "partial");
  assert.equal(s.outcomes.length, 0);
  s = startSession(s, "t0", undefined, NOW + 10 * MINUTE);
  assert.equal(s.sessions[1].note, "이어서 쓸 내용");
});
test("완료 기준·필수 결과·실제 시간 검증", () => {
  let s = state();
  s.tasks = [task("x", { format: "text" })];
  s = startSession(s, "x", undefined, NOW);
  for (const input of [
    { text: "", checked: true, actualMinutes: 3 },
    { text: "ok", checked: false, actualMinutes: 3 },
    { text: "ok", checked: true, actualMinutes: -1 },
  ])
    assert.throws(() =>
      finishSession(s, s.sessions[0].id, { result: "completed", ...input }),
    );
});
test("즉석 완료는 기존 미래 배정을 완료로 바꾸어 재실행을 막는다", () => {
  let s = state();
  s.assignments = createPlan(s, start, NOW).assignments;
  s = startSession(s, "t0", undefined, NOW);
  s = finishSession(
    s,
    s.sessions[0].id,
    { result: "completed", actualMinutes: 3, text: "", checked: true },
    NOW + MINUTE,
  );
  assert.equal(
    s.assignments.find((a) => a.taskId === "t0")?.status,
    "completed",
  );
  assert.ok(!createPlan(s, start, NOW).added.some((a) => a.taskId === "t0"));
});
test("재계획은 과거·완료·진행 중 배정과 결과를 보존하고 제안만 반환", () => {
  let s = state();
  s.assignments = createPlan(s, start, NOW).assignments;
  s.assignments[0].startAt = NOW - MINUTE;
  s.assignments[0].status = "completed";
  s.tasks[0].status = "completed";
  s = startSession(s, "t1", s.assignments[1].id, NOW);
  const before = JSON.stringify(s);
  const p = createPlan(s, start, NOW);
  assert.deepEqual(
    p.assignments.find((a) => a.id === s.assignments[0].id),
    s.assignments[0],
  );
  assert.deepEqual(
    p.assignments.find((a) => a.id === s.assignments[1].id),
    s.assignments[1],
  );
  assert.equal(JSON.stringify(s), before);
});
test("검토 중 데이터 변경 시 오래된 계획안 적용 차단", () => {
  const s = state(),
    p = createPlan(s, start, NOW);
  assert.throws(() => applyPlan({ ...s, revision: 1 }, p, NOW), /다시/);
});
test("미래 이동은 선행 순서를 역전하지 않는다", () => {
  const s = state();
  s.tasks = [task("a"), task("b", { prerequisites: ["a"] })];
  s.assignments = createPlan(s, start, NOW).assignments;
  const opts = moveOptions(s, s.assignments[0], start, NOW);
  assert.ok(opts.every((o) => o.endAt <= s.assignments[1].startAt));
});
test("즉석 추천도 조건·준비 시간·선행 과제·안전을 지킨다", () => {
  const s = state();
  assert.equal(recommend(s, c, 5).task, undefined);
  assert.equal(recommend(s, c, 10).task?.id, "t0");
  assert.equal(recommend(s, { ...c, unsafe: true }, 15).task, undefined);
});
test("빈 실제 데이터와 샘플은 별도 저장소로 유지된다", async () => {
  const map = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => map.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      map.set(key, value);
    },
  };
  const real = emptyData(),
    demo = makeDemo(NOW);
  await persistData(storage, real);
  await persistData(storage, demo);
  assert.deepEqual(await loadData(storage, "real"), real);
  assert.equal((await loadData(storage, "demo"))!.settings.isDemo, true);
  await persistData(storage, makeDemo(NOW + MINUTE));
  assert.equal(map.get(STORAGE_KEYS.real), JSON.stringify(real));
});
test("저장 후 새 인스턴스에서 목표·기록·실행 상태 복원", async () => {
  let raw: string | null = null;
  const storage = {
    getItem: async () => raw,
    setItem: async (_: string, value: string) => {
      raw = value;
    },
  };
  let s = state();
  s.records = [rec("r")];
  s = startSession(s, "t0", undefined, NOW);
  await persistData(storage, s);
  assert.deepEqual(
    await loadData(storage, "real"),
    JSON.parse(JSON.stringify(s)),
  );
});
test("손상·잘못된 중첩 타입·버전·데모 혼동을 검출하고 원본 보존", async () => {
  for (const raw of [
    "{",
    JSON.stringify({}),
    JSON.stringify({ ...state(), records: [{ id: "r", startAt: "bad" }] }),
    JSON.stringify({
      ...state(),
      settings: { ...state().settings, schemaVersion: 999 },
    }),
  ]) {
    let original = raw;
    const storage = {
      getItem: async () => original,
      setItem: async (_: string, v: string) => {
        original = v;
      },
    };
    await assert.rejects(loadData(storage, "real"));
    assert.equal(original, raw);
  }
  assert.throws(() => decodeData(JSON.stringify(makeDemo(NOW)), "real"));
});
test("저장소 읽기·쓰기 실패를 사용자용 오류로 전달", async () => {
  const storage = {
    getItem: async () => {
      throw new Error("IO");
    },
    setItem: async () => {
      throw new Error("quota");
    },
  };
  await assert.rejects(loadData(storage, "real"), /접근/);
  await assert.rejects(persistData(storage, state()), /저장하지/);
});
test("데모도 같은 분석·배정·결과 함수와 검증 스키마 사용", () => {
  const s = makeDemo(NOW);
  assert.ok(s.records.some((r) => r.usability === "rest"));
  assert.ok(s.records.some((r) => r.usability === "unavailable"));
  assert.ok(s.checkIns.some((c) => c.status === "none"));
  assert.equal(s.outcomes.length, 1);
  assert.deepEqual(
    decodeData(JSON.stringify(s), "demo"),
    JSON.parse(JSON.stringify(s)),
  );
});
test("기본 목표 템플릿에 실제 콘텐츠·완료 기준·의존관계 제공", () => {
  const english = generateTasks(goal);
  assert.equal(english.length, 100);
  const practice = english.filter((t) => !t.actions.includes("listen"));
  assert.equal(practice.length, 80);
  assert.ok(practice.every((t) => t.content && t.criterion));
  assert.equal(english.filter((t) => t.outputKey).length, 20);
  for (const type of ["reading", "writing"] as const) {
    const tasks = generateTasks({ ...goal, type, target: 2 });
    assert.equal(tasks.filter((t) => t.outputKey).length, 2);
    assert.ok(tasks.at(-1)!.prerequisites.length);
  }
});
test("기록 변경은 분석에 반영되고 쉬고 싶었던 기록은 제외", () => {
  let s = state();
  s = saveRecord(s, rec("a"), NOW);
  assert.equal(analyzeRecords(s.records).length, 1);
  s = saveRecord(
    s,
    rec("a", undefined, undefined, 15, { usability: "rest" }),
    NOW,
  );
  assert.equal(analyzeRecords(s.records).length, 0);
});
test("활용 기록이 있는 날의 시간 없음 확인을 차단한다", () => {
  const s = state();
  s.records = [rec("a")];
  assert.throws(() => checkIn(s, { date: "2026-09-20", status: "none" }));
});
test("직접 만든 과제의 순환 의존·진행 중 삭제를 차단한다", () => {
  let s = state();
  s.goal = { ...goal, type: "custom" };
  s.tasks = [task("a"), task("b", { prerequisites: ["a"] })];
  assert.throws(
    () => saveCustomTask(s, task("a", { prerequisites: ["b"] })),
    /선행/,
  );
  s = startSession(s, "a", undefined, NOW);
  assert.throws(() => removeCustomTask(s, "a"));
});
test("성장 지표는 실제 실행과 결과물 수량을 별도로 계산한다", () => {
  const s = makeDemo(NOW),
    r = report(s, "2026-09-14");
  assert.equal(r.actual, 13);
  assert.equal(r.completed, 3);
  assert.equal(r.outcomes.length, 1);
  assert.ok(r.discovered > r.actual);
});
test("겹친 구간의 합계는 정확한 합집합 길이", () => {
  assert.equal(
    unionMinutes([
      { startAt: 0, endAt: 10 * MINUTE },
      { startAt: 5 * MINUTE, endAt: 20 * MINUTE },
      { startAt: 0, endAt: MINUTE },
    ]),
    20,
  );
});

test("자동 배정은 같은 입력과 시각에서 동일한 결과를 내는 순수 함수다", () => {
  const s = state(),
    before = JSON.stringify(s);
  assert.deepEqual(createPlan(s, start, NOW), createPlan(s, start, NOW));
  assert.equal(JSON.stringify(s), before);
});
test("검토 중 시작 시각이 지난 계획은 적용 전에 다시 확인한다", () => {
  const s = state(),
    p = createPlan(s, start, NOW);
  assert.throws(() => applyPlan(s, p, p.added[0].startAt + 1), /시작 시각/);
});
test("듣기만 가능한 시간에는 소리 내기가 필요한 과제를 배정하지 않는다", () => {
  assert.equal(
    fits(
      task("voice", { actions: ["speak"] }),
      { ...c, actions: ["listen"] },
      15,
    ),
    false,
  );
});
test("자정 넘는 활용 기록은 두 날짜의 시간 없음 확인을 해제한다", () => {
  let s = state();
  s.checkIns = [
    { date: "2026-09-19", status: "none" },
    { date: "2026-09-20", status: "none" },
  ];
  s = saveRecord(s, rec("overnight", "2026-09-19", "23:50", 20), NOW);
  assert.equal(s.checkIns.length, 0);
  assert.throws(
    () => checkIn(s, { date: "2026-09-20", status: "none" }),
    /활용 가능한 기록/,
  );
});
test("쉬는 시간을 추가해도 활용 가능 시간 없음 확인은 유지한다", () => {
  let s = state();
  s.checkIns = [{ date: "2026-09-20", status: "none" }];
  s = saveRecord(
    s,
    rec("rest", undefined, undefined, 10, { usability: "rest" }),
    NOW,
  );
  assert.equal(s.checkIns[0].status, "none");
});
test("목표 수량을 줄여도 진행 중인 과제를 숨기지 않는다", () => {
  let s = state();
  s.goal = { ...goal, target: 2 };
  s.tasks = generateTasks(s.goal);
  s.tasks = s.tasks.map((t, i) => (i < 4 ? { ...t, status: "completed" } : t));
  s = startSession(s, s.tasks[4].id, undefined, NOW);
  const session = s.sessions[0];
  s = saveGoal(s, { ...s.goal!, target: 1 });
  assert.equal(s.tasks[4].archived, false);
  assert.deepEqual(s.sessions[0], session);
});
test("종료된 세션에 실제 시간이 없는 저장 데이터는 거부한다", () => {
  const s = startSession(state(), "t0", undefined, NOW);
  s.sessions[0].state = "finished";
  assert.throws(() => decodeData(JSON.stringify(s), "real"), /형식/);
});
test("일광 절약 시간 경계는 기기 현지 날짜로 처리하고 없는 시각은 거부한다", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "America/Los_Angeles";
    assert.equal(addDays("2026-03-08", 1), "2026-03-09");
    assert.ok(Number.isNaN(parseLocal("2026-03-08", "02:30")));
    assert.equal(
      (parseLocal("2026-03-09") - parseLocal("2026-03-08")) / MINUTE,
      23 * 60,
    );
  } finally {
    process.env.TZ = previous;
  }
});

test("백업은 실제 기록만 내보내고 그대로 되돌린다", () => {
  const real = state();
  const raw = encodeBackup(real, NOW);
  const { data, summary } = decodeBackup(raw);
  assert.deepEqual(data, real);
  assert.equal(summary.exportedAt, NOW);
  assert.equal(summary.goalName, real.goal?.name);
  assert.throws(() => encodeBackup(makeDemo(NOW)));
});

test("잘못된 백업과 샘플 백업은 거부한다", () => {
  assert.throws(() => decodeBackup("not json"));
  assert.throws(() => decodeBackup(JSON.stringify(state())));
  assert.throws(() =>
    decodeBackup(
      JSON.stringify({
        format: "ttikkeul-backup",
        exportedAt: NOW,
        data: makeDemo(NOW),
      }),
    ),
  );
  const broken = JSON.parse(encodeBackup(state(), NOW));
  broken.data.records = "oops";
  assert.throws(() => decodeBackup(JSON.stringify(broken)));
});

test("기본 목표의 과제 제목은 서로 구분된다", () => {
  for (const type of ["english", "reading", "writing"] as const) {
    const tasks = generateTasks({
      ...goal,
      type,
      target: type === "writing" ? 4 : 10,
    });
    assert.equal(new Set(tasks.map((t) => t.title)).size, tasks.length);
  }
});

test("영어 목표는 선행 조건 없는 듣기 과제를 함께 만든다", () => {
  const tasks = generateTasks({
    ...goal,
    type: "english",
    target: 4,
    material: "내 팟캐스트",
  });
  const listen = tasks.filter((t) => t.actions.includes("listen"));
  assert.equal(listen.length, 4);
  assert.ok(listen.every((t) => t.prerequisites.length === 0 && !t.outputKey));
  assert.ok(listen[0].instructions.includes("내 팟캐스트"));
});

test("목표를 마무리하면 결과물은 보관하고 시간 기록과 시간대는 이어간다", () => {
  const s = {
    ...state(),
    records: [rec("a", "2026-09-19", "08:00", 10)],
    outcomes: [
      { id: "o", goalId: "g", taskId: "t0", text: "내 문장", createdAt: NOW },
    ],
    settings: { ...state().settings, phase: "active" as const },
  };
  const next = archiveGoal(s, "completed", NOW);
  assert.equal(next.goal, null);
  assert.equal(next.tasks.length, 0);
  assert.equal(next.outcomes.length, 0);
  assert.equal(next.records.length, 1);
  assert.equal(next.rules.length, 1);
  assert.equal(next.settings.phase, "planning");
  assert.equal(next.archivedGoals?.[0].outcomes[0].text, "내 문장");
  assert.deepEqual(decodeData(JSON.stringify(next), "real"), next);
  const again = saveGoal(next, {
    ...goal,
    id: "g2",
    type: "writing",
    target: 2,
  });
  assert.equal(again.settings.phase, "planning");
  assert.equal(again.archivedGoals?.length, 1);
});

test("진행 중인 실행이 있으면 목표를 마무리하지 않는다", () => {
  const s = startSession(state(), "t0", undefined, NOW);
  assert.throws(() => archiveGoal(s, "paused", NOW), /진행 중/);
});
