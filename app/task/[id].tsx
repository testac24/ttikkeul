import React, { useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { ACTION_LABELS, FOCUS_LABELS } from "../../src/core/types";
import { activeSession, prerequisitesDone } from "../../src/core/planner";
import { startSession } from "../../src/core/execution";
import { useData } from "../../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Columns,
  Empty,
  Icon,
  Notice,
  Page,
  T,
} from "../../src/ui/components";
import { C, styles as s } from "../../src/ui/theme";

export default function TaskDetail() {
  const { id, assignmentId } = useLocalSearchParams<{
    id: string;
    assignmentId?: string;
  }>();
  const { data, update } = useData();
  const [busy, setBusy] = useState(false);
  const task = data.tasks.find((t) => t.id === id),
    session = activeSession(data);
  if (!task)
    return (
      <Page title="과제를 찾을 수 없어요">
        <Empty
          title="기록을 다시 확인해 주세요"
          text="샘플을 나갔거나 과제가 바뀌었을 수 있어요."
        >
          <Button label="오늘로 돌아가기" onPress={() => router.replace("/")} />
        </Empty>
      </Page>
    );
  const ready = prerequisitesDone(task, data.tasks),
    previous = task.prerequisites
      .map((id) => data.tasks.find((t) => t.id === id))
      .filter((t) => !!t);
  return (
    <Page
      eyebrow="JUST THIS ONE THING"
      title={task.title}
      subtitle="지금은 이것 하나면 충분해요."
    >
      <Columns
        left={
          <>
            <Card>
              <View style={s.wrap}>
                <Badge>
                  {task.minutes}분 + 준비 {task.setupMinutes}분
                </Badge>
                <Badge>
                  {task.status === "completed"
                    ? "이미 완료했어요"
                    : task.status === "partial"
                      ? "이어서 할 수 있어요"
                      : "나의 작은 행동"}
                </Badge>
              </View>
              <T style={s.h2}>오늘 할 행동</T>
              <T style={{ fontSize: 16, lineHeight: 28 }}>
                {task.instructions}
              </T>
              {!!task.content && (
                <View
                  style={{
                    backgroundColor: "#E9EFDF",
                    borderRadius: 17,
                    padding: 23,
                    gap: 12,
                  }}
                >
                  <Icon name="chatbubble-ellipses-outline" size={23} />
                  <T
                    selectable
                    style={{ fontSize: 19, lineHeight: 33, fontWeight: "500" }}
                  >
                    {task.content}
                  </T>
                </View>
              )}
              {task.draft ? (
                <View
                  style={{
                    padding: 18,
                    backgroundColor: "#F3E7D8",
                    borderRadius: 13,
                    gap: 7,
                  }}
                >
                  <T style={{ fontSize: 12, color: "#856C50" }}>
                    내가 이어가던 내용
                  </T>
                  <T selectable>{task.draft}</T>
                </View>
              ) : null}
              <View style={s.divider} />
              <T style={s.h3}>어디까지 하면 될까요?</T>
              <View style={{ ...s.row, alignItems: "flex-start" }}>
                <Icon name="checkmark-circle-outline" size={19} />
                <T style={{ flex: 1 }}>{task.criterion}</T>
              </View>
              {!!task.outputKey && (
                <T style={s.small}>
                  이 과제를 완료하면 목표의 {data.goal?.unit} 1개로 남아요.
                </T>
              )}
            </Card>
            {previous.length > 0 && (
              <Card>
                <T style={s.h3}>앞서 쌓아둔 생각</T>
                {previous.map((prev) => (
                  <View key={prev!.id} style={{ gap: 10 }}>
                    <View style={s.between}>
                      <T style={{ flex: 1, fontWeight: "600", fontSize: 13 }}>
                        {prev!.title}
                      </T>
                      <Badge>
                        {prev!.status === "completed" ? "완료" : "먼저 할 과제"}
                      </Badge>
                    </View>
                    {!!prev!.draft && (
                      <T
                        selectable
                        style={{
                          padding: 15,
                          backgroundColor: C.light,
                          borderRadius: 10,
                        }}
                      >
                        {prev!.draft}
                      </T>
                    )}
                    <Button
                      label="이전 과제 살펴보기"
                      compact
                      variant="ghost"
                      onPress={() =>
                        router.push({
                          pathname: "/task/[id]",
                          params: { id: prev!.id },
                        })
                      }
                    />
                  </View>
                ))}
              </Card>
            )}
          </>
        }
        right={
          <>
            <Card style={{ backgroundColor: "#E9EFDF", borderWidth: 0 }}>
              <Icon name="leaf-outline" size={25} />
              <T style={s.h2}>작게 시작해도 괜찮아요.</T>
              <T style={{ color: C.green }}>
                끝났을 때 실제로 실행한 시간과 남긴 결과를 확인해요. 타이머가
                끝나도 자동으로 완료되지 않아요.
              </T>
              <View style={s.divider} />
              <T style={{ fontSize: 13 }}>
                필요한 행동 ·{" "}
                {task.actions.map((a) => ACTION_LABELS[a]).join(", ")}
              </T>
              <T style={{ fontSize: 13 }}>
                최소 집중 여유 · {FOCUS_LABELS[task.focus]}
              </T>
              {!ready && (
                <Notice>
                  선행 과제를 먼저 마쳐야 시작할 수 있어요. 왼쪽의 이전 과제를
                  확인해 주세요.
                </Notice>
              )}
              {session && (
                <Button
                  label="진행 중인 과제로 돌아가기"
                  onPress={() => router.push("/session")}
                  icon="play-outline"
                />
              )}
              {task.status === "completed" ? (
                <Notice>
                  이미 완료한 과제예요. 남긴 내용은 성장 화면에서도 볼 수
                  있어요.
                </Notice>
              ) : task.archived ? (
                <Notice>
                  현재 목표 범위에서 제외한 과제예요. 이전 기록은 보관돼요.
                </Notice>
              ) : (
                !session && (
                  <Button
                    label={
                      task.status === "partial"
                        ? "이어서 시작하기"
                        : "작은 행동 시작하기"
                    }
                    disabled={!ready}
                    busy={busy}
                    icon="play"
                    onPress={async () => {
                      setBusy(true);
                      const ok = await update((d) =>
                        startSession(d, task.id, assignmentId),
                      );
                      setBusy(false);
                      if (ok) router.push("/session");
                    }}
                  />
                )
              )}
            </Card>
          </>
        }
      />
    </Page>
  );
}
