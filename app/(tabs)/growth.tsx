import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { FEEDBACK_LABELS } from "../../src/core/types";
import { addDays, dateKey, prettyDate } from "../../src/core/time";
import { report } from "../../src/core/report";
import { useData } from "../../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Columns,
  Empty,
  GoalProgress,
  Icon,
  Metric,
  Page,
  SectionTitle,
  T,
} from "../../src/ui/components";
import { C, styles as s } from "../../src/ui/theme";
import { ArchivedGoals, GoalCompleteCard } from "../../src/ui/goal";

const stepper = {
  width: 44,
  height: 44,
  borderRadius: 22,
  backgroundColor: C.paper,
  borderWidth: 1,
  borderColor: C.line,
  alignItems: "center",
  justifyContent: "center",
} as const;

export default function Growth() {
  const { data } = useData();
  const [from, setFrom] = useState(addDays(dateKey(), -6));
  const r = report(data, from),
    max = Math.max(1, ...r.days.map((d) => d.minutes));
  return (
    <Page
      title="조금씩, 나의 것이 되는 중."
      subtitle="시간을 쓴 것과 실제로 남긴 결과를 함께 돌아봐요."
    >
      <GoalCompleteCard />
      <View style={[s.between, { gap: 4 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="이전 7일"
          onPress={() => setFrom(addDays(from, -7))}
          style={stepper}
        >
          <Icon name="chevron-back" size={20} />
        </Pressable>
        <T style={{ fontWeight: "700", textAlign: "center", flex: 1 }}>
          {prettyDate(from, false)} – {prettyDate(addDays(from, 6), false)}
        </T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="다음 7일"
          accessibilityState={{ disabled: addDays(from, 6) >= dateKey() }}
          disabled={addDays(from, 6) >= dateKey()}
          onPress={() => setFrom(addDays(from, 7))}
          style={[stepper, addDays(from, 6) >= dateKey() && { opacity: 0.3 }]}
        >
          <Icon name="chevron-forward" size={20} />
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
        {[
          [r.discovered, "기록으로 발견한 시간", "분"],
          [r.planned, "계획에 배정한 시간", "분"],
          [r.actual, "내가 확인한 실행 시간", "분"],
          [r.completed, "완료한 작은 과제", "개"],
        ].map(([value, label, unit]) => (
          <Card key={label} style={{ flex: 1, minWidth: 145 }}>
            <Metric
              value={Number(value)}
              label={String(label)}
              unit={String(unit)}
            />
          </Card>
        ))}
      </View>
      <Columns
        left={
          <>
            <Card>
              <View style={s.between}>
                <T style={s.h3}>이번 주, 내 손으로 남긴 것</T>
                <Badge>{r.outcomes.length}개</Badge>
              </View>
              {r.outcomes.length ? (
                r.outcomes.map((outcome) => (
                  <View
                    key={outcome.id}
                    style={{
                      padding: 18,
                      backgroundColor: "#EFF2E8",
                      borderRadius: 14,
                      gap: 9,
                    }}
                  >
                    <Icon name="chatbubble-outline" size={18} />
                    <T
                      style={{
                        fontSize: 18,
                        lineHeight: 29,
                        fontWeight: "500",
                      }}
                    >
                      {outcome.text}
                    </T>
                    <T style={s.small}>
                      {prettyDate(dateKey(outcome.createdAt), false)} ·{" "}
                      {data.goal?.unit}
                    </T>
                  </View>
                ))
              ) : (
                <View style={{ gap: 13, paddingVertical: 16 }}>
                  <Icon name="leaf-outline" color="#91A285" size={30} />
                  <T style={{ color: C.muted }}>
                    이 기간에 남긴 결과물이 아직 없어요.{"\n"}내 문장, 독서
                    메모, 완성한 글이 이곳에 차곡차곡 쌓여요.
                  </T>
                </View>
              )}
              <T style={s.small}>
                결과물은 한 번만 집계해요. 시간을 쓴 것만으로 목표가 달성되지는
                않아요.
              </T>
            </Card>
            <Card>
              <SectionTitle title="작게 이어간 시간" />
              <T style={s.small}>직접 확인한 실행 시간 · 분</T>
              {r.actual ? (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 12,
                    height: 163,
                    paddingTop: 10,
                  }}
                >
                  {r.days.map((day) => (
                    <View
                      key={day.date}
                      style={{
                        flex: 1,
                        alignItems: "center",
                        justifyContent: "flex-end",
                        gap: 6,
                      }}
                    >
                      <T style={{ fontSize: 12, color: C.green }}>
                        {day.minutes ? Math.round(day.minutes * 10) / 10 : ""}
                      </T>
                      <View
                        accessibilityLabel={`${day.date} 실행 ${day.minutes}분`}
                        style={{
                          width: "68%",
                          maxWidth: 42,
                          height: day.minutes
                            ? Math.max(6, (day.minutes / max) * 103)
                            : 3,
                          borderRadius: 7,
                          backgroundColor: day.minutes ? C.green : C.line,
                        }}
                      />
                      <T style={{ fontSize: 12, color: C.muted }}>
                        {day.date.slice(5).replace("-", "/")}
                      </T>
                    </View>
                  ))}
                </View>
              ) : (
                <T style={{ color: C.muted, paddingVertical: 25 }}>
                  실행 기록이 생기면, 실제 시간으로만 표시해요.
                </T>
              )}
            </Card>
          </>
        }
        right={
          <>
            <Card style={{ backgroundColor: "#E9EFDF", borderWidth: 0 }}>
              <Icon name="leaf-outline" size={24} />
              <T style={s.h2}>{data.goal?.name}</T>
              <GoalProgress />
              <T style={{ fontSize: 13, color: C.green }}>
                목표 시작 이후 전체 누적 {data.outcomes.length}개 · 이 기간
                마지막 날까지 {r.cumulative}개
              </T>
              <View style={s.wrap}>
                {Array.from(
                  { length: Math.min(data.outcomes.length, 40) },
                  (_, i) => (
                    <View
                      key={i}
                      style={{
                        width: 15,
                        height: 18,
                        borderRadius: 9,
                        backgroundColor: ["#315C46", "#91A981", "#D4AD88"][
                          i % 3
                        ],
                        transform: [{ rotate: `${i % 2 ? 20 : -20}deg` }],
                      }}
                    />
                  ),
                )}
              </View>
              {data.outcomes.length > 40 && (
                <T style={s.small}>+ {data.outcomes.length - 40}개</T>
              )}
              <T style={s.small}>알갱이 하나가 실제 결과물 하나예요.</T>
            </Card>
            <Card>
              <T style={s.h3}>내 시간에 대한 작은 회고</T>
              {r.bySituation.length ? (
                r.bySituation.map(([name, value]) => (
                  <View key={name} style={{ gap: 6, paddingBottom: 12 }}>
                    <T style={{ fontWeight: "600" }}>{name}</T>
                    <T style={s.small}>
                      실행 {Math.round(value.minutes)}분 · 완료{" "}
                      {value.completed}개
                    </T>
                    <T style={{ fontSize: 13, color: C.green }}>
                      {value.issues
                        ? "다음 주에는 이 시간의 길이나 횟수를 줄여볼까요?"
                        : value.completed
                          ? "실행을 마친 시간이네요. 다음 주에도 유지해 볼 수 있어요."
                          : "조금 진행한 시간이에요. 같은 조건으로 이어갈지 살펴보세요."}
                    </T>
                  </View>
                ))
              ) : (
                <T style={{ color: C.muted }}>
                  어떤 시간대가 잘 맞았는지 아직 알 수 없어요. 실행을 기록하면
                  함께 살펴봐요.
                </T>
              )}
              {r.difficulties.length > 0 && (
                <>
                  <View style={s.divider} />
                  <T style={{ fontWeight: "600", fontSize: 13 }}>
                    조정이 필요했던 순간
                  </T>
                  {r.difficulties.map((session) => (
                    <View key={session.id} style={{ gap: 5 }}>
                      <T style={{ fontSize: 13 }}>
                        {data.tasks.find((t) => t.id === session.taskId)?.title}
                      </T>
                      <Badge peach>{FEEDBACK_LABELS[session.feedback!]}</Badge>
                    </View>
                  ))}
                </>
              )}
              <Button
                label="다음 계획 조정하기"
                icon="arrow-forward"
                variant="secondary"
                onPress={() => router.push("/plan")}
              />
            </Card>
            <ArchivedGoals />
          </>
        }
      />
      {!data.sessions.length && !data.records.length && (
        <Empty
          title="아직 쌓인 기록이 없어도 괜찮아요"
          text="내 생활에서 작은 순간 하나를 발견하는 것부터 시작해요. 없는 성과를 숫자로 채우지 않아요."
        />
      )}
    </Page>
  );
}
