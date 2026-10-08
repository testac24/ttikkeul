import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useData } from "../state/AppProvider";
import {
  ACTION_LABELS,
  AppData,
  Assignment,
  FOCUS_LABELS,
  MicroTask,
} from "../core/types";
import { activeSession, prerequisitesDone } from "../core/planner";
import { dateKey, prettyDate, timeLabel } from "../core/time";
import { Button, Icon, IconName, Notice, Sheet, T } from "./components";
import { RowStatus, STATUS_TEXT, StatusMark, tabular } from "./rows";
import { C, SP, styles as s } from "./theme";

export function taskStatus(task: MicroTask, tasks: MicroTask[]): RowStatus {
  return task.status === "completed"
    ? "done"
    : task.status === "partial"
      ? "partial"
      : prerequisitesDone(task, tasks)
        ? "ready"
        : "locked";
}

// Steps that belong together: the template unit (…_<unit>_<step>) or,
// for hand-made tasks, the prerequisite chain leading here.
function related(task: MicroTask, tasks: MicroTask[]) {
  const m = task.id.match(/^(.+_\d+)_\d+$/);
  if (m) {
    const unit = tasks.filter((t) => t.id.startsWith(`${m[1]}_`));
    if (unit.length > 1) return unit;
  }
  const chain: MicroTask[] = [task];
  let cur = task;
  while (cur.prerequisites.length && chain.length < 6) {
    const prev = tasks.find((t) => t.id === cur.prerequisites[0]);
    if (!prev || chain.includes(prev)) break;
    chain.unshift(prev);
    cur = prev;
  }
  return chain;
}

function InfoRow({ label, icon }: { label: string; icon: IconName }) {
  return (
    <View
      style={[
        s.between,
        {
          minHeight: 52,
          paddingVertical: SP.md,
          paddingHorizontal: SP.lg,
          borderTopWidth: 1,
          borderTopColor: C.line,
        },
      ]}
    >
      <T style={[{ flex: 1, fontSize: 15 }, tabular]}>{label}</T>
      <Icon name={icon} size={20} color={C.muted} />
    </View>
  );
}

// A short preview that keeps the page underneath. The real activity
// (examples, my notes, completion check) stays on the task screen.
export function TaskPreview({
  taskId,
  assignment,
  onClose,
  extra,
}: {
  taskId: string;
  assignment?: Assignment;
  onClose: () => void;
  extra?: React.ReactNode;
}) {
  const { data } = useData();
  const [id, setId] = useState(taskId);
  const tasks = data.tasks.filter((t) => !t.archived);
  const task = tasks.find((t) => t.id === id);
  if (!task) return null;
  const status = taskStatus(task, data.tasks),
    step = tasks.indexOf(task) + 1,
    steps = related(task, tasks),
    doneSteps = steps.filter((t) => t.status === "completed").length,
    blocker = task.prerequisites
      .map((p) => tasks.find((t) => t.id === p))
      .find((t) => t && t.status !== "completed"),
    running = activeSession(data)?.taskId === task.id,
    slot = id === taskId ? assignment : undefined;
  const open = () => {
    onClose();
    if (running) router.push("/session");
    else
      router.push({
        pathname: "/task/[id]",
        params: slot ? { id: task.id, assignmentId: slot.id } : { id: task.id },
      });
  };
  return (
    <Sheet
      visible
      panel
      title={task.title}
      onClose={onClose}
      footer={
        status === "locked" && blocker ? (
          <Button
            label="앞 과제 먼저 보기"
            variant="secondary"
            icon="arrow-back"
            onPress={() => setId(blocker.id)}
          />
        ) : (
          <Button
            label={
              running
                ? "이어서 하기"
                : status === "done"
                  ? "남긴 결과 보기"
                  : status === "partial"
                    ? "이어서 하러 가기"
                    : "과제 열기"
            }
            icon="arrow-forward"
            onPress={open}
          />
        )
      }
    >
      <View style={[s.row, { gap: SP.sm, marginTop: -SP.md }]}>
        <StatusMark status={status} />
        <T style={[s.caption, tabular]}>
          STEP {String(step).padStart(2, "0")} · {STATUS_TEXT[status]}
        </T>
      </View>
      {status === "locked" && blocker && (
        <Notice>‘{blocker.title}’을(를) 먼저 마치면 시작할 수 있어요.</Notice>
      )}
      <T style={{ fontSize: 15, lineHeight: 23 }}>{task.instructions}</T>
      {steps.length > 1 && (
        <View style={{ gap: SP.sm }}>
          <T style={s.caption}>이 흐름의 단계</T>
          <View
            style={{
              backgroundColor: C.paper,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: C.line,
              overflow: "hidden",
            }}
          >
            {steps.map((t, i) => {
              const st = taskStatus(t, data.tasks),
                current = t.id === task.id;
              return (
                <View
                  key={t.id}
                  style={[
                    s.row,
                    {
                      gap: SP.md,
                      minHeight: 48,
                      paddingHorizontal: SP.lg,
                      paddingVertical: SP.sm,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: C.line,
                      backgroundColor: current ? C.light : undefined,
                    },
                  ]}
                >
                  <StatusMark status={st} />
                  <T
                    style={{
                      flex: 1,
                      fontSize: 15,
                      fontWeight: current ? "700" : "400",
                      color: st === "done" ? C.muted : C.ink,
                      textDecorationLine:
                        st === "done" ? "line-through" : "none",
                    }}
                  >
                    {t.title}
                  </T>
                  {current && <T style={s.caption}>지금 과제</T>}
                </View>
              );
            })}
          </View>
          <View style={[s.row, { gap: SP.md }]}>
            <View
              accessible
              accessibilityLabel={`${steps.length}단계 중 ${doneSteps}단계 완료`}
              style={{ flex: 1, flexDirection: "row", gap: 4 }}
            >
              {steps.map((t, i) => (
                <View
                  key={t.id}
                  style={{
                    flex: 1,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: i < doneSteps ? C.green : C.grainEmpty,
                  }}
                />
              ))}
            </View>
            <T style={[s.caption, tabular]}>
              {doneSteps} / {steps.length}
            </T>
          </View>
        </View>
      )}
      <View
        style={{
          backgroundColor: C.paper,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: C.line,
          overflow: "hidden",
          marginTop: SP.xs,
        }}
      >
        <View style={{ marginTop: -1 }}>
          <InfoRow
            icon="time-outline"
            label={`${task.minutes}분 + 준비 ${task.setupMinutes}분`}
          />
          {slot && (
            <InfoRow
              icon="calendar-outline"
              label={`${dateKey(slot.startAt) === dateKey() ? "오늘" : prettyDate(dateKey(slot.startAt), false)} ${timeLabel(slot.startAt)} · ${slot.situation}`}
            />
          )}
          <InfoRow
            icon="walk-outline"
            label={`${task.actions.map((a) => ACTION_LABELS[a]).join("·")} · 집중 ${FOCUS_LABELS[task.focus]} 이상`}
          />
          <InfoRow
            icon="flag-outline"
            label={`완료 기준 · ${task.criterion}`}
          />
        </View>
      </View>
      {slot && <T style={s.small}>{slot.reason}</T>}
      {extra}
    </Sheet>
  );
}

// One day's assignments with their real state (done/partial/missed show too).
export function dayRows(data: AppData, day: string, now: number) {
  return data.assignments
    .filter((a) => a.status !== "excluded" && dateKey(a.startAt) === day)
    .sort((a, b) => a.startAt - b.startAt)
    .flatMap((a) => {
      const t = data.tasks.find((x) => x.id === a.taskId);
      if (!t || t.archived) return [];
      const status: RowStatus =
        t.status === "completed" || a.status === "completed"
          ? "done"
          : a.status === "partial" || t.status === "partial"
            ? "partial"
            : a.status === "skipped" || a.endAt < now
              ? "missed"
              : prerequisitesDone(t, data.tasks)
                ? "ready"
                : "locked";
      return [{ a, t, status }];
    });
}
