import { useNow } from "../../src/ui/useNow";
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import {
  Assignment,
  AvailabilityRule,
  DAY_LABELS,
  MicroTask,
} from "../../src/core/types";
import {
  addDays,
  analyzeRecords,
  dateKey,
  MINUTE,
  minuteLabel,
  observation,
  parseLocal,
  prettyDate,
  safeConditions,
  timeLabel,
} from "../../src/core/time";
import {
  activeSession,
  applyPlan,
  createPlan,
  moveOptions,
  PlanProposal,
  prerequisitesDone,
} from "../../src/core/planner";
import { useData } from "../../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Segmented,
  Empty,
  Icon,
  Metric,
  Notice,
  Page,
  SectionTitle,
  Sheet,
  T,
} from "../../src/ui/components";
import { CustomTaskEditor, RuleEditor } from "../../src/ui/forms";
import { C, styles as s } from "../../src/ui/theme";
import { DateField } from "../../src/ui/pickers";
import { RowStatus, StatusMark, tabular, TaskRow } from "../../src/ui/rows";
import { dayRows, TaskPreview } from "../../src/ui/preview";

export default function Plan() {
  const { data, update, clearError } = useData();
  const [tab, setTab] = useState<"times" | "week" | "tasks">(
      data.settings.phase === "active" ? "week" : "times",
    ),
    [editing, setEditing] = useState<AvailabilityRule | null>(null),
    [taskEditor, setTaskEditor] = useState<MicroTask | null | undefined>(),
    [plan, setPlan] = useState<PlanProposal | null>(null),
    [start, setStart] = useState(dateKey()),
    [previewError, setPreviewError] = useState(""),
    [moving, setMoving] = useState<Assignment | null>(null),
    [showPast, setShowPast] = useState(false),
    [showTimesInfo, setShowTimesInfo] = useState(false),
    [preview, setPreview] = useState<{
      taskId: string;
      assignment?: Assignment;
    } | null>(null),
    [more, setMore] = useState({ ready: false, locked: false, done: false });
  const now = useNow();
  const o = observation(data),
    candidates = analyzeRecords(data.records).filter(
      (c) =>
        !data.rules.some(
          (r) =>
            r.id === c.id ||
            r.evidenceIds.some((id) => c.evidenceIds.includes(id)),
        ),
    );
  const rules = [...data.rules, ...candidates],
    confirmed = data.rules.filter((r) => r.confirmed && safeConditions(r));
  const tasks = data.tasks.filter((t) => !t.archived);
  // Keep STEP numbers from the original order; regroup for scanning.
  const groups = { ready: [], locked: [], done: [] } as Record<
    "ready" | "locked" | "done",
    { task: MicroTask; step: number; status: RowStatus }[]
  >;
  tasks.forEach((task, i) => {
    const status: RowStatus =
      task.status === "completed"
        ? "done"
        : task.status === "partial"
          ? "partial"
          : prerequisitesDone(task, data.tasks)
            ? "ready"
            : "locked";
    groups[
      status === "done" ? "done" : status === "locked" ? "locked" : "ready"
    ].push({ task, step: i + 1, status });
  });
  groups.ready.sort(
    (a, b) =>
      Number(b.status === "partial") - Number(a.status === "partial") ||
      a.step - b.step,
  );
  const upcoming = data.assignments.filter(
      (a) => a.startAt >= now && a.status === "planned",
    ),
    past = data.assignments.filter(
      (a) =>
        a.startAt < now &&
        a.status === "planned" &&
        data.tasks.find((t) => t.id === a.taskId)?.status !== "completed",
    );
  const createPreview = () => {
    setPreviewError("");
    try {
      if (start < dateKey())
        throw new Error("계획 시작일은 오늘 이후로 골라 주세요.");
      setPlan(createPlan(data, start, Date.now()));
    } catch (e) {
      setPreviewError((e as Error).message);
    }
  };
  const current = activeSession(data);
  // Days from today that hold any (non-excluded) assignment, so done and
  // missed items stay visible next to what's coming.
  const planDays = [
    ...new Set(
      data.assignments
        .filter(
          (a) => a.status !== "excluded" && dateKey(a.startAt) >= dateKey(now),
        )
        .map((a) => dateKey(a.startAt)),
    ),
  ].sort();
  const plannerCard = (
    <Card tone="sage">
      <View style={s.between}>
        <T style={s.h2}>30%는, 여유로 남겨요.</T>
        <Icon name="leaf-outline" size={26} />
      </View>
      <T style={{ color: C.green }}>
        확인한 시간의 최대 70% 안에서만 과제를 배정해요. 준비 시간도 포함하고,
        맞는 과제가 없으면 비워둬요.
      </T>
      <DateField
        label="다음 7일의 시작 날짜"
        value={start}
        onChange={setStart}
        min={dateKey()}
      />
      <T style={s.small}>
        선택한 시작일부터 7일의 미래 계획을 검토해요. 과거 기록과 진행 중인
        실행은 보존돼요.
      </T>
      {!o.sufficient && (
        <Notice>
          현재 기록으로는 임시 계획을 만들어요. 아직 확인하지 않은 날짜{" "}
          {o.missing.length}일 · 관찰{" "}
          {data.records.filter(safeConditions).length}건
        </Notice>
      )}
      {!!previewError && <Notice error>{previewError}</Notice>}
      <Button
        label={
          !o.sufficient
            ? "임시 계획안 살펴보기"
            : upcoming.length
              ? "변경할 계획안 살펴보기"
              : "7일 계획안 살펴보기"
        }
        onPress={createPreview}
        disabled={confirmed.length === 0 || tasks.length === 0}
        icon="sparkles-outline"
      />
      {!confirmed.length && (
        <Button
          label="사용할 시간 먼저 확인하기"
          variant="ghost"
          onPress={() => setTab("times")}
        />
      )}
      {!tasks.length && (
        <Button
          label="작은 과제 먼저 만들기"
          variant="ghost"
          onPress={() => setTab("tasks")}
        />
      )}
    </Card>
  );
  return (
    <Page
      title="내 시간에 맞는 만큼만."
      subtitle="쓸 수 있는 시간을 확인하고, 여유를 남긴 계획을 만들어요."
    >
      <Segmented
        options={[
          ["times", "사용할 시간"],
          ["week", "7일 계획"],
          ["tasks", "과제 목록"],
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === "times" && (
        <View style={{ gap: 20, width: "100%", maxWidth: 760 }}>
          <Card style={{ gap: 10 }}>
            <View style={[s.between, { flexWrap: "wrap" }]}>
              <T style={[{ fontSize: 15, fontWeight: "700" }, tabular]}>
                관찰 {o.days}일째 · 확인 {o.checked}일 · 활용{" "}
                {Math.round(o.minutes)}분
              </T>
              <Badge peach={!o.sufficient}>
                {o.sufficient
                  ? "계획을 준비할 수 있어요"
                  : "조금씩 알아가는 중"}
              </Badge>
            </View>
            <Pressable
              accessibilityRole="button"
              aria-expanded={showTimesInfo}
              onPress={() => setShowTimesInfo(!showTimesInfo)}
              style={[s.row, { minHeight: 44, gap: 6 }]}
            >
              <T style={{ fontSize: 13, fontWeight: "600", color: C.green }}>
                {showTimesInfo ? "설명 접기" : "이 숫자는 어떻게 쓰이나요?"}
              </T>
              <Icon
                name={showTimesInfo ? "chevron-up" : "chevron-down"}
                size={16}
              />
            </Pressable>
            {showTimesInfo && (
              <View style={{ gap: 8 }}>
                <T style={s.small}>
                  {o.sufficient
                    ? "아래 후보는 기록에서 찾은 참고값이에요. 실제로 반복할 수 있는 시간인지 직접 확인한 것만 ‘사용할 시간’이 되고, 계획은 그 시간의 최대 70%까지만 배정해요."
                    : "아직 생활 패턴이라고 확정하기에는 자료가 적어요. 관찰을 이어가거나 현재 기록으로 임시 계획을 만들 수 있어요."}
                </T>
                {!o.sufficient && o.missing.length > 0 && (
                  <T style={s.small}>
                    아직 확인하지 않은 날짜 ·{" "}
                    {o.missing
                      .map((d) => d.slice(5).replace("-", "/"))
                      .join(", ")}
                  </T>
                )}
                <Button
                  label="관찰 기록 더하기"
                  variant="ghost"
                  icon="add"
                  compact
                  style={{ alignSelf: "flex-start" }}
                  onPress={() => router.push("/records")}
                />
              </View>
            )}
          </Card>
          <SectionTitle
            title={`사용할 시간 ${rules.filter((r) => r.confirmed).length} · 후보 ${rules.filter((r) => !r.confirmed).length}`}
          />
          {rules.length ? (
            <Card style={{ gap: 0, paddingVertical: 6 }}>
              {rules.map((rule, i) => {
                const known = data.rules.some((r) => r.id === rule.id),
                  usable = rule.confirmed && safeConditions(rule),
                  label = rule.confirmed
                    ? usable
                      ? "사용할 시간"
                      : "사용 대상 제외"
                    : known
                      ? "제외한 후보"
                      : "시간대 후보 · 확인 전",
                  evidence = rule.evidenceIds.filter((id) =>
                    data.records.some((r) => r.id === id),
                  ).length;
                return (
                  <Pressable
                    key={rule.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${rule.situation}, ${minuteLabel(rule.startMinute)}부터 ${rule.duration}분, ${label}. ${rule.confirmed ? "수정" : "확인"}하기`}
                    onPress={() => {
                      clearError();
                      setEditing(rule);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      gap: 12,
                      alignItems: "center",
                      minHeight: 72,
                      paddingVertical: 12,
                      paddingHorizontal: 4,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: C.line,
                      borderRadius: 10,
                      backgroundColor: pressed ? "#EEF1EA" : "transparent",
                    })}
                  >
                    <StatusMark
                      status={usable ? "done" : known ? "missed" : "ready"}
                    />
                    <View style={{ flex: 1, gap: 3 }}>
                      <T style={{ fontSize: 16, fontWeight: "700" }}>
                        {rule.situation}
                      </T>
                      <T style={s.small}>
                        {label} ·{" "}
                        {rule.weekdays.map((d) => DAY_LABELS[d]).join(" ")}
                      </T>
                      <T style={s.small}>
                        근거 {evidence}건
                        {rule.evidenceIds.length === 1
                          ? " · 단일 관찰"
                          : " · 중앙값 참고"}
                        {rule.evidenceIds.some(
                          (id) => !data.records.some((r) => r.id === id),
                        )
                          ? " · 원본 일부 삭제됨"
                          : ""}
                      </T>
                    </View>
                    <View style={{ alignItems: "flex-end", minWidth: 64 }}>
                      <T style={[{ fontSize: 16, fontWeight: "700" }, tabular]}>
                        {minuteLabel(rule.startMinute)}
                      </T>
                      <T style={[s.small, tabular]}>{rule.duration}분</T>
                    </View>
                    <Icon name="chevron-forward" size={18} color={C.muted} />
                  </Pressable>
                );
              })}
            </Card>
          ) : (
            <Empty
              title="작은 순간을 먼저 발견해요"
              text="활용 가능한 시간을 기록하면 비슷한 상황과 시각을 묶어 후보로 보여드려요. 한 번 기록한 시간을 매일 반복한다고 정하지 않아요."
            >
              <Button
                label="기록하러 가기"
                onPress={() => router.push("/records")}
              />
            </Empty>
          )}
          {rules.some((r) => !r.actions.length) && (
            <Notice>
              공통으로 가능한 행동이 없던 후보가 있어요. 확인할 때 가능한 행동을
              직접 선택해 주세요.
            </Notice>
          )}
          {confirmed.length > 0 && (
            <Button
              label="확인한 시간으로 계획 살펴보기"
              icon="arrow-forward"
              onPress={() => setTab("week")}
            />
          )}
        </View>
      )}
      {tab === "week" && (
        <View style={{ gap: 20, width: "100%", maxWidth: 760 }}>
          {!upcoming.length && plannerCard}
          {!!data.settings.planStart && (
            <T style={s.small}>
              적용한 계획 기간 · {prettyDate(data.settings.planStart, false)} –{" "}
              {prettyDate(addDays(data.settings.planStart, 6), false)}
              {data.settings.provisional ? " · 임시 계획" : ""}
            </T>
          )}
          {planDays.length ? (
            planDays.map((day) => {
              const rows = dayRows(data, day, now);
              const label =
                day === dateKey(now)
                  ? "오늘"
                  : day === addDays(dateKey(now), 1)
                    ? "내일"
                    : prettyDate(day, false);
              return (
                <View key={day} style={{ gap: 10 }}>
                  <View style={[s.row, { alignItems: "baseline", gap: 8 }]}>
                    <T accessibilityRole="header" style={s.h2}>
                      {label}
                    </T>
                    <T style={s.small}>
                      {label === "오늘" || label === "내일"
                        ? prettyDate(day)
                        : `${DAY_LABELS[new Date(parseLocal(day, "12:00")).getDay()]}요일`}{" "}
                      · {rows.length}개
                    </T>
                  </View>
                  <Card style={{ gap: 0, paddingVertical: 6 }}>
                    {rows.map(({ a, t, status }, i) => (
                      <TaskRow
                        key={a.id}
                        first={i === 0}
                        time={timeLabel(a.startAt)}
                        status={status}
                        title={t.title}
                        meta={`${t.minutes}분 · ${a.situation}`}
                        onPress={() =>
                          setPreview({ taskId: t.id, assignment: a })
                        }
                      />
                    ))}
                  </Card>
                </View>
              );
            })
          ) : (
            <Empty
              title="아직 채우지 않은 시간"
              text="시간대를 확인한 후 계획안을 살펴보고 적용해 주세요. 조건에 맞는 과제가 없는 시간은 비워둬요."
            />
          )}
          {upcoming.length > 0 && plannerCard}
          {past.length > 0 && (
            <Card>
              <T style={s.h3}>
                다음에 이어갈 수 있는 과제{" "}
                {new Set(past.map((a) => a.taskId)).size}개
              </T>
              <T style={{ color: C.muted, fontSize: 13 }}>
                지난 일정을 다음 날로 몰아넣지 않아요. 위에서 새 계획안을 만들면
                가능한 시간에 재배정하는 제안을 확인할 수 있어요.
              </T>
              <Button
                label={showPast ? "지난 일정 접기" : "지난 미완료 일정 보기"}
                onPress={() => setShowPast(!showPast)}
                variant="ghost"
                compact
              />
              {showPast &&
                past.map((a) => (
                  <View key={a.id} style={s.between}>
                    <T style={{ flex: 1, fontSize: 13 }}>
                      {data.tasks.find((t) => t.id === a.taskId)?.title}
                    </T>
                    <T style={s.small}>{dateKey(a.startAt).slice(5)}</T>
                  </View>
                ))}
            </Card>
          )}
        </View>
      )}
      {tab === "tasks" && (
        <View style={{ gap: 20, width: "100%", maxWidth: 760 }}>
          <SectionTitle
            title={
              data.goal?.type === "custom"
                ? "내가 만든 작은 과제"
                : "목표에 맞춘 추천 과제"
            }
            action={data.goal?.type === "custom" ? "과제 추가" : undefined}
            onPress={() => {
              clearError();
              setTaskEditor(null);
            }}
          />
          <T style={{ color: C.muted, fontSize: 13 }}>
            {data.goal?.type === "custom"
              ? "하나의 행동, 명확한 완료 기준으로 작게 나누어요."
              : "검토한 목표 템플릿과 규칙으로 추천해요. 선행 과제를 순서대로 마치며 결과를 남겨요."}
          </T>
          {!tasks.length && (
            <Empty
              title="내 목표만의 작은 행동"
              text="3~15분 안에 실제로 마칠 수 있는 과제를 직접 만들어 주세요."
            >
              <Button
                label="첫 과제 만들기"
                onPress={() => setTaskEditor(null)}
                icon="add"
              />
            </Empty>
          )}
          {tasks.length > 0 && (
            <T style={s.small}>
              이어서 할 수 있는 과제 {groups.ready.length} · 선행 과제 대기{" "}
              {groups.locked.length} · 완료 {groups.done.length}
            </T>
          )}
          {(
            [
              ["ready", "이어서 할 수 있어요", 6],
              ["locked", "앞 과제를 마치면 열려요", 3],
              ["done", "완료한 과제", 0],
            ] as const
          ).map(([key, title, limit]) => {
            const rows = groups[key];
            if (!rows.length) return null;
            const open = more[key],
              shown =
                key === "done"
                  ? open
                    ? rows
                    : []
                  : open
                    ? rows
                    : rows.slice(0, limit);
            return (
              <Card key={key} style={{ gap: 0, paddingVertical: 8 }}>
                <View style={[s.between, { minHeight: 44 }]}>
                  <T
                    accessibilityRole="header"
                    style={{ fontSize: 16, fontWeight: "700" }}
                  >
                    {title} <T style={{ color: C.muted }}>{rows.length}</T>
                  </T>
                  {key === "done" && (
                    <Button
                      label={open ? "접기" : "펼치기"}
                      compact
                      variant="ghost"
                      icon={open ? "chevron-up" : "chevron-down"}
                      onPress={() => setMore({ ...more, done: !open })}
                    />
                  )}
                </View>
                {shown.map(({ task, step, status }, i) => {
                  const blocker = task.prerequisites
                    .map((id) => tasks.findIndex((t) => t.id === id))
                    .find((j) => j >= 0 && tasks[j].status !== "completed");
                  return (
                    <TaskRow
                      key={task.id}
                      first={i === 0}
                      status={status}
                      step={step}
                      title={task.title}
                      meta={
                        status === "locked" && blocker !== undefined
                          ? `STEP ${String(blocker + 1).padStart(2, "0")} 마친 뒤 · ${task.minutes}분`
                          : `${task.minutes}분 + 준비 ${task.setupMinutes}분`
                      }
                      onPress={() => setPreview({ taskId: task.id })}
                    />
                  );
                })}
                {key !== "done" && rows.length > limit && (
                  <Button
                    label={
                      open ? "간단히 보기" : `${rows.length - limit}개 더 보기`
                    }
                    compact
                    variant="ghost"
                    onPress={() => setMore({ ...more, [key]: !open })}
                  />
                )}
              </Card>
            );
          })}
        </View>
      )}
      {preview && (
        <TaskPreview
          key={preview.taskId + (preview.assignment?.id ?? "")}
          taskId={preview.taskId}
          assignment={preview.assignment}
          onClose={() => setPreview(null)}
          extra={
            preview.assignment &&
            preview.assignment.status === "planned" &&
            preview.assignment.startAt >= now ? (
              <View style={[s.wrap, { marginTop: 4 }]}>
                <Button
                  label="시간 이동"
                  variant="secondary"
                  icon="swap-horizontal-outline"
                  disabled={current?.taskId === preview.taskId}
                  onPress={() => {
                    const a = preview.assignment!;
                    setPreview(null);
                    setMoving(a);
                  }}
                />
                <Button
                  label="이 일정 제외"
                  variant="ghost"
                  disabled={current?.taskId === preview.taskId}
                  onPress={() => {
                    const id = preview.assignment!.id;
                    setPreview(null);
                    void update((d) => ({
                      ...d,
                      assignments: d.assignments.map((row) =>
                        row.id === id ? { ...row, status: "excluded" } : row,
                      ),
                    }));
                  }}
                />
              </View>
            ) : data.goal?.type === "custom" &&
              data.tasks.find((t) => t.id === preview.taskId)?.status !==
                "completed" ? (
              <Button
                label="과제 수정"
                variant="ghost"
                icon="create-outline"
                onPress={() => {
                  const t = data.tasks.find((x) => x.id === preview.taskId);
                  setPreview(null);
                  clearError();
                  if (t) setTaskEditor(t);
                }}
              />
            ) : undefined
          }
        />
      )}
      {editing && (
        <RuleEditor
          rule={editing}
          onClose={() => {
            setEditing(null);
            clearError();
          }}
        />
      )}
      {taskEditor !== undefined && (
        <CustomTaskEditor
          task={taskEditor || undefined}
          onClose={() => {
            setTaskEditor(undefined);
            clearError();
          }}
        />
      )}
      {plan && (
        <Sheet
          visible
          title="여유를 남긴 7일 계획안"
          onClose={() => setPlan(null)}
        >
          <T style={{ color: C.muted }}>
            {plan.start} ~ {addDays(plan.start, 6)}
            {!o.sufficient ? " · 임시 계획" : ""}
          </T>
          <View style={s.row}>
            <Metric
              style={{ flex: 1 }}
              value={plan.available}
              label="확인한 활용 시간"
            />
            <Metric
              style={{ flex: 1 }}
              value={plan.budget}
              label="70% 배정 예산"
            />
            <Metric
              style={{ flex: 1 }}
              value={plan.used}
              label="준비 포함 배정"
            />
          </View>
          <Notice>
            새 배정 {plan.added.length}개 · 변경 전 미래 배정{" "}
            {plan.removed.length}개를 교체해요. 완료한 과제, 진행 중인 실행,
            지난 일정과 결과는 유지돼요.
          </Notice>
          {plan.added.length ? (
            plan.added.map((a) => (
              <View
                key={a.id}
                style={{
                  gap: 5,
                  paddingBottom: 12,
                  borderBottomWidth: 1,
                  borderBottomColor: C.line,
                }}
              >
                <T style={s.small}>
                  {prettyDate(dateKey(a.startAt), false)} {timeLabel(a.startAt)}{" "}
                  · {a.situation}
                </T>
                <T style={{ fontWeight: "600" }}>
                  {data.tasks.find((t) => t.id === a.taskId)?.title}
                </T>
                <T style={s.small}>{a.reason}</T>
              </View>
            ))
          ) : (
            <Notice>
              확인한 시간과 미완료 과제의 길이·행동·집중 조건 또는 선행 순서가
              맞지 않아 새로 배정한 과제가 없어요.
            </Notice>
          )}
          {data.goal?.deadline &&
            tasks
              .filter((t) => t.status !== "completed")
              .reduce((sum, t) => sum + t.minutes + t.setupMinutes, 0) >
              plan.budget *
                Math.max(
                  1,
                  Math.ceil(
                    (Date.parse(data.goal.deadline) -
                      Date.parse(plan.start) +
                      86400000) /
                      (7 * 86400000),
                  ),
                ) && (
              <Notice>
                현재 확인한 시간을 반복한다고 가정해도 희망 기한까지 모든 과제를
                배정하기 어려울 수 있어요. 기한을 늘리거나 목표 수량을 줄이는
                방법을 생각해 보세요. 완료 날짜를 보장하지 않아요.
              </Notice>
            )}
          <Button
            label="확인한 계획 적용하기"
            onPress={async () => {
              if (
                await update((d) => ({
                  ...applyPlan(d, plan, Date.now()),
                  settings: {
                    ...d.settings,
                    phase: "active",
                    planStart: plan.start,
                    provisional: !observation(d).sufficient,
                  },
                }))
              ) {
                setPlan(null);
                setTab("week");
              }
            }}
            icon="checkmark"
          />
          <Button
            label="시간대 다시 살펴보기"
            variant="ghost"
            onPress={() => {
              setPlan(null);
              setTab("times");
            }}
          />
        </Sheet>
      )}
      {moving && (
        <Sheet
          visible
          title="다른 적합한 시간으로"
          onClose={() => setMoving(null)}
        >
          <T style={s.small}>
            적용한 계획의 7일 안에서 조건과 선행 순서를 지키는 시간만 보여요.
          </T>
          {moveOptions(data, moving, data.settings.planStart || dateKey())
            .length ? (
            moveOptions(data, moving, data.settings.planStart || dateKey()).map(
              (slot) => (
                <Button
                  key={`${slot.rule.id}_${slot.startAt}`}
                  label={`${prettyDate(dateKey(slot.startAt), false)} ${timeLabel(slot.startAt)} · ${slot.rule.situation}`}
                  variant="secondary"
                  onPress={async () => {
                    const ok = await update((d) => {
                      const valid = moveOptions(
                        d,
                        moving,
                        d.settings.planStart || dateKey(),
                      ).find(
                        (s) =>
                          s.startAt === slot.startAt &&
                          s.rule.id === slot.rule.id,
                      );
                      if (!valid)
                        throw new Error(
                          "가능한 시간이 바뀌었어요. 다시 선택해 주세요.",
                        );
                      const task = d.tasks.find((t) => t.id === moving.taskId)!;
                      return {
                        ...d,
                        assignments: d.assignments.map((a) =>
                          a.id === moving.id
                            ? {
                                ...a,
                                startAt: slot.startAt,
                                endAt:
                                  slot.startAt +
                                  (task.minutes + task.setupMinutes) * MINUTE,
                                slotEndAt: slot.endAt,
                                ruleId: slot.rule.id,
                                situation: slot.rule.situation,
                                reason: `${slot.rule.situation}의 확인한 ${slot.rule.duration}분 안에 준비 포함 ${task.minutes + task.setupMinutes}분 과제가 들어가도록 직접 이동했어요.`,
                              }
                            : a,
                        ),
                      };
                    });
                    if (ok) setMoving(null);
                  }}
                />
              ),
            )
          ) : (
            <Notice>
              현재 7일 계획 안에 다른 적합한 시간이 없어요. 사용할 시간을
              수정하고 새 계획안을 검토할 수 있어요.
            </Notice>
          )}
        </Sheet>
      )}
    </Page>
  );
}
