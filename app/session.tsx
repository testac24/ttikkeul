import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Feedback, FEEDBACK_LABELS } from "../src/core/types";
import { activeSession } from "../src/core/planner";
import { elapsedMs, finishSession, pause, resume } from "../src/core/execution";
import { MINUTE } from "../src/core/time";
import { useData } from "../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Chip,
  Columns,
  Empty,
  Field,
  Icon,
  Notice,
  Page,
  T,
} from "../src/ui/components";
import { C, styles as s } from "../src/ui/theme";

export default function Session() {
  const { data, update } = useData();
  const session = activeSession(data),
    task = data.tasks.find((t) => t.id === session?.taskId);
  const [now, setNow] = useState(() => Date.now()),
    [finishing, setFinishing] = useState(false),
    [result, setResult] = useState<"completed" | "partial" | "skipped">(
      "completed",
    ),
    [actual, setActual] = useState("0"),
    [note, setNote] = useState(session?.note || ""),
    [checked, setChecked] = useState(false),
    [feedback, setFeedback] = useState<Feedback | undefined>(),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  const saveNote = (value: string) => {
    setNote(value);
    if (!session) return;
    void update((d) => ({
      ...d,
      sessions: d.sessions.map((s) =>
        s.id === session.id && s.state !== "finished"
          ? { ...s, note: value }
          : s,
      ),
    }));
  };
  if (saved)
    return (
      <Page
        title={
          result === "completed"
            ? "작은 행동 하나가 쌓였어요."
            : "오늘의 한 조각을 남겼어요."
        }
        subtitle="쉬어도 괜찮아요. 다음 시간에 이어가요."
      >
        <Empty
          title={
            result === "completed"
              ? "내가 해낸 만큼, 나의 것이 돼요."
              : result === "partial"
                ? "이어서 할 내용을 잘 보관했어요."
                : "이번의 상황도 다음 계획에 도움이 돼요."
          }
          text={`직접 확인한 실행 시간 ${actual}분을 기록했어요.`}
          icon="checkmark-circle-outline"
        >
          <Button
            label="쌓인 결과 확인하기"
            onPress={() => router.replace("/growth")}
            icon="arrow-forward"
          />
          <Button
            label="오늘로 돌아가기"
            onPress={() => router.replace("/")}
            variant="ghost"
          />
        </Empty>
      </Page>
    );
  if (!session || !task)
    return (
      <Page title="지금은 쉬어가는 시간">
        <Empty
          title="진행 중인 과제가 없어요"
          text="오늘 화면에서 나에게 맞는 작은 행동을 찾아봐요."
        >
          <Button label="오늘로 돌아가기" onPress={() => router.replace("/")} />
        </Empty>
      </Page>
    );
  const elapsed = Math.floor(elapsedMs(session, now) / 1000),
    time = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const openFinish = async () => {
    const timestamp = Date.now();
    if (
      await update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === session.id ? pause(s, timestamp) : s,
        ),
      }))
    ) {
      setActual(
        String(Math.round((elapsedMs(session, timestamp) / MINUTE) * 10) / 10),
      );
      setFinishing(true);
    }
  };
  return (
    <Page
      eyebrow={finishing ? "LEAVE A LITTLE SOMETHING" : "ONE SMALL ACTION"}
      title={finishing ? "어떤 시간을 보냈나요?" : "오직, 지금의 작은 행동."}
      subtitle={task.title}
    >
      <Columns
        left={
          <>
            {!finishing ? (
              <Card
                style={{
                  alignItems: "center",
                  paddingVertical: 34,
                  backgroundColor: "#E9EFDF",
                  borderWidth: 0,
                }}
              >
                <Badge>
                  {session.state === "running"
                    ? "작은 행동을 이어가는 중"
                    : "잠시 쉬는 중"}
                </Badge>
                <T
                  accessibilityLabel={`진행 시간 ${Math.floor(elapsed / 60)}분 ${elapsed % 60}초`}
                  style={{
                    fontSize: 66,
                    lineHeight: 88,
                    fontWeight: "500",
                    letterSpacing: -3,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {time}
                </T>
                <T style={{ color: C.green, fontSize: 13 }}>
                  예상 {task.minutes}분 · 시간을 채우지 않아도 괜찮아요.
                </T>
                {session.needsReview && (
                  <Notice>
                    화면을 떠난 동안에는 실제로 집중했는지 알 수 없어요. 끝낼 때
                    실행 시간을 꼭 확인하고 수정해 주세요.
                  </Notice>
                )}
                <View style={{ ...s.wrap, marginTop: 14 }}>
                  <Button
                    label={
                      session.state === "running" ? "일시정지" : "다시 이어가기"
                    }
                    variant="secondary"
                    icon={session.state === "running" ? "pause" : "play"}
                    onPress={() => {
                      const timestamp = Date.now();
                      void update((d) => ({
                        ...d,
                        sessions: d.sessions.map((s) =>
                          s.id === session.id
                            ? s.state === "running"
                              ? pause(s, timestamp)
                              : resume(s, timestamp)
                            : s,
                        ),
                      }));
                    }}
                  />
                  <Button
                    label="여기까지 하고 기록하기"
                    icon="checkmark"
                    onPress={openFinish}
                  />
                </View>
              </Card>
            ) : (
              <Card>
                <T style={s.h2}>오늘은 여기까지 했어요.</T>
                <View style={s.wrap}>
                  {(
                    [
                      ["completed", "완료"],
                      ["partial", "일부 진행"],
                      ["skipped", "이번에는 못함"],
                    ] as const
                  ).map(([value, label]) => (
                    <Chip
                      key={value}
                      label={label}
                      selected={result === value}
                      onPress={() => setResult(value)}
                    />
                  ))}
                </View>
                <Field
                  label="실제 실행 시간 · 분"
                  value={actual}
                  onChangeText={setActual}
                  keyboardType="decimal-pad"
                  help="앱 밖에서 보낸 시간이 실제 실행은 아닐 수 있어요. 실제로 했던 시간으로 고쳐 주세요. 0분도 괜찮아요."
                />
                {result === "completed" && (
                  <Chip
                    label={task.criterion}
                    selected={checked}
                    onPress={() => setChecked(!checked)}
                  />
                )}
                {result === "partial" && (
                  <Notice>
                    아래에 남긴 내용은 다음에 시작할 때 이어 볼 수 있어요.
                  </Notice>
                )}
                <View>
                  <T style={[s.h3, { marginBottom: 12 }]}>
                    다음 계획에 참고할게요 · 선택
                  </T>
                  <View style={s.wrap}>
                    {(Object.keys(FEEDBACK_LABELS) as Feedback[]).map((f) => (
                      <Chip
                        key={f}
                        label={FEEDBACK_LABELS[f]}
                        selected={feedback === f}
                        onPress={() =>
                          setFeedback(feedback === f ? undefined : f)
                        }
                      />
                    ))}
                  </View>
                </View>
              </Card>
            )}
            <Card>
              <T style={s.h3}>
                {task.format === "text"
                  ? task.outputKey
                    ? `남길 ${data.goal?.unit}`
                    : "나의 생각 남기기"
                  : "메모 · 선택"}
              </T>
              <Field
                label={
                  task.format === "text" ? "과제 결과 입력" : "이어서 할 메모"
                }
                value={note}
                onChangeText={saveNote}
                multiline
                maxLength={20000}
                placeholder={
                  task.format === "text"
                    ? "내가 직접 만든 내용을 남겨 주세요."
                    : "기억해 두고 싶은 내용을 적어 주세요."
                }
                help="작성 중인 내용도 기기에 저장해요. 일부 진행으로 남기면 다음에 이어갈 수 있어요."
              />
              {finishing && (
                <>
                  <Button
                    label="이 실행 기록 저장하기"
                    busy={busy}
                    icon="checkmark"
                    onPress={async () => {
                      setBusy(true);
                      const ok = await update((d) =>
                        finishSession(d, session.id, {
                          result,
                          actualMinutes: Number(actual),
                          text: note,
                          checked,
                          feedback,
                        }),
                      );
                      setBusy(false);
                      if (ok) setSaved(true);
                    }}
                  />
                  <Button
                    label="조금 더 이어가기"
                    variant="ghost"
                    onPress={() => setFinishing(false)}
                  />
                </>
              )}
            </Card>
          </>
        }
        right={
          <Card>
            <View style={s.row}>
              <Icon name="flag-outline" size={20} />
              <T style={s.h3}>지금 할 행동</T>
            </View>
            <T>{task.instructions}</T>
            {!!task.content && (
              <T
                selectable
                style={{
                  padding: 18,
                  backgroundColor: C.light,
                  borderRadius: 13,
                  fontSize: 16,
                  lineHeight: 29,
                }}
              >
                {task.content}
              </T>
            )}
            <View style={s.divider} />
            <T style={{ fontWeight: "600" }}>완료 기준</T>
            <T style={{ color: C.muted, fontSize: 13 }}>{task.criterion}</T>
            {task.prerequisites
              .map((id) => data.tasks.find((t) => t.id === id))
              .filter((t) => t?.draft)
              .map((prev) => (
                <View key={prev!.id} style={{ gap: 7 }}>
                  <T style={s.small}>이전 과제에서 남긴 내용</T>
                  <T
                    selectable
                    style={{
                      backgroundColor: C.peach,
                      padding: 14,
                      borderRadius: 10,
                    }}
                  >
                    {prev!.draft}
                  </T>
                </View>
              ))}
          </Card>
        }
      />
    </Page>
  );
}
