import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { useData } from "../state/AppProvider";
import { GoalArchive, GOAL_LABELS } from "../core/types";
import { archiveGoal } from "../core/reducer";
import { activeSession } from "../core/planner";
import { dateKey, prettyDate } from "../core/time";
import { Badge, Button, Card, Icon, Notice, Sheet, T } from "./components";
import { C, styles as s } from "./theme";

// Shown on 오늘/성장 once the user has actually made as many results as they aimed for.
export function GoalCompleteCard() {
  const { data } = useData();
  const [open, setOpen] = useState(false);
  if (!data.goal || data.outcomes.length < data.goal.target) return null;
  return (
    <Card style={{ backgroundColor: C.peach, borderWidth: 0 }}>
      <Badge>목표 결과물을 모두 남겼어요</Badge>
      <T style={s.h2}>
        {data.goal.unit} {data.goal.target}개가 차곡차곡 쌓였어요.
      </T>
      <T style={{ color: C.muted }}>
        이 목표를 보관하고 다음 목표로 넘어갈 수 있어요. 더 이어가고 싶다면
        설정에서 목표 수량을 늘려도 괜찮아요.
      </T>
      <Button
        label="이 목표 마무리하기"
        icon="ribbon-outline"
        onPress={() => setOpen(true)}
      />
      {open && <FinishGoalSheet onClose={() => setOpen(false)} />}
    </Card>
  );
}

export function FinishGoalButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label="목표 마무리하고 다음 목표로"
        icon="ribbon-outline"
        variant="ghost"
        onPress={() => setOpen(true)}
      />
      {open && <FinishGoalSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function FinishGoalSheet({ onClose }: { onClose: () => void }) {
  const { data, update, clearError } = useData();
  const goal = data.goal!;
  const reached = data.outcomes.length >= goal.target;
  const [reason, setReason] = useState<GoalArchive["reason"]>(
      reached ? "completed" : "paused",
    ),
    [busy, setBusy] = useState(false);
  const running = !!activeSession(data);
  const minutes = Math.round(
    data.sessions.reduce((sum, x) => sum + (x.actualMs ?? 0), 0) / 60000,
  );
  const options: [GoalArchive["reason"], string, string][] = [
    ["completed", "충분히 이뤘어요", "목표를 마친 기록으로 보관해요."],
    [
      "paused",
      "잠시 내려두고 다른 목표로",
      "언제든 비슷한 목표로 다시 시작할 수 있어요.",
    ],
  ];
  return (
    <Sheet
      visible
      title="목표 마무리하기"
      onClose={() => {
        clearError();
        onClose();
      }}
    >
      <T style={s.h3}>{goal.name}</T>
      <T style={{ color: C.muted }}>
        남긴 {goal.unit} {data.outcomes.length}개 · 완료한 작은 과제{" "}
        {data.tasks.filter((t) => t.status === "completed").length}개 · 직접
        확인한 실행 {minutes}분
      </T>
      <View style={{ gap: 9 }}>
        {options.map(([value, label, help]) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ selected: reason === value }}
            onPress={() => setReason(value)}
            style={{
              padding: 15,
              borderRadius: 15,
              borderWidth: 1,
              borderColor: reason === value ? C.green : C.line,
              backgroundColor: reason === value ? C.light : C.paper,
              ...s.between,
            }}
          >
            <View style={{ flex: 1, gap: 3 }}>
              <T style={{ fontWeight: "600" }}>{label}</T>
              <T style={s.small}>{help}</T>
            </View>
            <Icon
              name={reason === value ? "checkmark-circle" : "ellipse-outline"}
              size={20}
            />
          </Pressable>
        ))}
      </View>
      <Notice>
        남긴 결과물은 성장 탭의 ‘지난 목표’에 그대로 보관돼요. 이 목표의 과제와
        앞으로의 계획은 정리되고, 지금까지 기록한 자투리 시간과 확인한 시간대는
        다음 목표에서 그대로 이어서 써요.
      </Notice>
      {running && (
        <Notice error>
          진행 중인 실행이 있어요. 먼저 끝낸 뒤 목표를 마무리해 주세요.
        </Notice>
      )}
      <Button
        label="보관하고 다음 목표 고르기"
        icon="arrow-forward"
        busy={busy}
        disabled={running}
        onPress={async () => {
          setBusy(true);
          const ok = await update((d) => archiveGoal(d, reason));
          setBusy(false);
          if (ok) {
            onClose();
            router.replace("/welcome");
          }
        }}
      />
    </Sheet>
  );
}

export function ArchivedGoals() {
  const { data } = useData();
  const [open, setOpen] = useState<number | null>(null);
  const archives = data.archivedGoals ?? [];
  if (!archives.length) return null;
  return (
    <Card>
      <View style={s.between}>
        <T style={s.h3}>지난 목표</T>
        <Icon name="albums-outline" />
      </View>
      {archives.map((a, i) => (
        <View key={a.goal.id} style={{ gap: 8, paddingVertical: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${a.goal.name} 결과물 ${open === i ? "접기" : "펼치기"}`}
            accessibilityState={{ expanded: open === i }}
            onPress={() => setOpen(open === i ? null : i)}
            style={{ ...s.between, alignItems: "flex-start" }}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <T style={{ fontWeight: "600" }}>{a.goal.name}</T>
              <T style={s.small}>
                {GOAL_LABELS[a.goal.type]} ·{" "}
                {prettyDate(dateKey(a.goal.createdAt), false)} –{" "}
                {prettyDate(dateKey(a.endedAt), false)}
                {"\n"}
                {a.goal.unit} {a.outcomes.length}개 · 완료 과제{" "}
                {a.completedTasks}개 · 실행 {a.executedMinutes}분
              </T>
            </View>
            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <Badge peach={a.reason === "paused"}>
                {a.reason === "completed" ? "마무리" : "잠시 내려둠"}
              </Badge>
              <Icon
                name={open === i ? "chevron-up" : "chevron-down"}
                size={18}
              />
            </View>
          </Pressable>
          {open === i &&
            (a.outcomes.length ? (
              a.outcomes.map((o) => (
                <View
                  key={o.id}
                  style={{
                    backgroundColor: C.light,
                    borderRadius: 12,
                    padding: 12,
                  }}
                >
                  <T style={{ fontSize: 14 }}>{o.text}</T>
                  <T style={s.small}>
                    {prettyDate(dateKey(o.createdAt), false)}
                  </T>
                </View>
              ))
            ) : (
              <T style={s.small}>이 목표에서는 남긴 결과물이 없었어요.</T>
            ))}
          {i < archives.length - 1 && <View style={s.divider} />}
        </View>
      ))}
    </Card>
  );
}
