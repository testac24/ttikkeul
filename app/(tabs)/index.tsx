import { useNow } from "../../src/ui/useNow";
import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useData } from "../../src/state/AppProvider";
import { TimeRecord } from "../../src/core/types";
import {
  addDays,
  availableMinutes,
  dateKey,
  observation,
  prettyDate,
  timeLabel,
  weekDates,
} from "../../src/core/time";
import { activeSession } from "../../src/core/planner";
import {
  Badge,
  Button,
  Card,
  Columns,
  Empty,
  GoalProgress,
  GrainArt,
  Icon,
  Metric,
  Notice,
  Page,
  SectionTitle,
  T,
} from "../../src/ui/components";
import { QuickRecommend, RecordEditor, RecordRow } from "../../src/ui/forms";
import { C, styles as s } from "../../src/ui/theme";
import { GoalCompleteCard } from "../../src/ui/goal";

export default function Today() {
  const { data, clearError } = useData();
  const [editor, setEditor] = useState<TimeRecord | null | undefined>(),
    [quick, setQuick] = useState(false);
  const now = useNow();
  const today = dateKey(now),
    o = observation(data),
    observing = data.settings.phase === "observing";
  const currentSession = activeSession(data);
  const pending = data.assignments.filter(
    (a) =>
      a.status === "planned" &&
      !data.tasks.find((t) => t.id === a.taskId)?.archived &&
      data.tasks.find((t) => t.id === a.taskId)?.status !== "completed",
  );
  const todays = pending.filter((a) => dateKey(a.startAt) === today),
    upcoming = todays[0] || pending.find((a) => a.startAt >= now);
  const task = data.tasks.find((t) => t.id === upcoming?.taskId);
  const recent = [...data.records]
    .sort((a, b) => b.startAt - a.startAt)
    .slice(0, 3);
  const openRecord = () => {
    clearError();
    setEditor(null);
  };
  return (
    <Page
      eyebrow="A LITTLE, EVERY DAY"
      title={
        observing ? "내 일상에서, 작은 발견." : "작은 시간이 모여, 원하는 나로."
      }
      subtitle={prettyDate(today)}
    >
      {currentSession && (
        <Card style={{ backgroundColor: C.peach }}>
          <View style={s.between}>
            <View style={{ flex: 1 }}>
              <T style={s.h3}>이어가던 작은 행동이 있어요</T>
              <T style={s.small}>
                {data.tasks.find((t) => t.id === currentSession.taskId)?.title}
              </T>
            </View>
            <Button
              label="이어하기"
              onPress={() => router.push("/session")}
              compact
              icon="play"
            />
          </View>
        </Card>
      )}
      <GoalCompleteCard />
      {data.settings.provisional && (
        <Notice>
          현재 계획은 제한된 관찰 기록으로 만든 임시 계획이에요. 기록을 더
          모으며 조정해 주세요.
        </Notice>
      )}
      <Columns
        left={
          <>
            {observing ? (
              <Card
                style={{
                  backgroundColor: "#E9EFDF",
                  borderWidth: 0,
                  padding: 26,
                  overflow: "hidden",
                }}
              >
                <View style={s.between}>
                  <Badge>관찰 {o.days}일째 · 작은 시간을 찾는 중</Badge>
                  <Icon name="sunny-outline" size={23} />
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <View style={{ flex: 1, gap: 10 }}>
                    <T style={s.h2}>오늘 발견한{"\n"}작은 시간</T>
                    <T
                      style={{
                        fontSize: 58,
                        lineHeight: 70,
                        fontWeight: "600",
                        letterSpacing: -2,
                      }}
                    >
                      {Math.round(
                        availableMinutes(
                          data.records,
                          today,
                          addDays(today, 1),
                        ),
                      )}
                      <T style={{ fontSize: 19, color: C.green }}> 분</T>
                    </T>
                  </View>
                  <View style={{ width: 140, overflow: "hidden" }}>
                    <GrainArt compact />
                  </View>
                </View>
                <T style={{ color: C.green, fontSize: 13 }}>
                  많지 않아도 괜찮아요. 알아차린 것부터 시작이에요.
                </T>
                <Button
                  label="자투리 시간 기록하기"
                  onPress={openRecord}
                  icon="add"
                />
              </Card>
            ) : task && upcoming ? (
              <Card
                style={{
                  backgroundColor: C.greenDark,
                  borderWidth: 0,
                  padding: 27,
                  gap: 18,
                }}
              >
                <View style={s.between}>
                  <Badge peach>
                    {dateKey(upcoming.startAt) === today
                      ? "오늘의 작은 행동"
                      : "다음 작은 행동"}
                  </Badge>
                  <T style={{ color: "#C6D3BB", fontSize: 12 }}>
                    {prettyDate(dateKey(upcoming.startAt), false)} ·{" "}
                    {timeLabel(upcoming.startAt)}
                  </T>
                </View>
                <T
                  style={{
                    color: C.white,
                    fontSize: 27,
                    lineHeight: 39,
                    fontWeight: "600",
                    letterSpacing: -0.8,
                  }}
                >
                  {task.title}
                </T>
                <T style={{ color: "#D1DDC9", fontSize: 13 }}>
                  {task.instructions}
                </T>
                <View style={s.row}>
                  <Icon name="time-outline" size={16} color="#D1DDC9" />
                  <T style={{ color: "#D1DDC9", fontSize: 12 }}>
                    {task.minutes}분 · 준비 {task.setupMinutes}분 ·{" "}
                    {upcoming.situation}
                  </T>
                </View>
                <T style={{ color: "#BED0B9", fontSize: 12, lineHeight: 20 }}>
                  {upcoming.reason}
                </T>
                <Button
                  label={
                    dateKey(upcoming.startAt) === today
                      ? "지금은 이것 하나면 충분해요"
                      : "미리 살펴보기"
                  }
                  icon="arrow-forward"
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: "/task/[id]",
                      params: { id: task.id, assignmentId: upcoming.id },
                    })
                  }
                />
              </Card>
            ) : (
              <Empty
                title="여유를 남겨둔 오늘"
                text="아직 배정된 과제가 없어요. 사용할 시간을 확인하면 내 일상에 맞는 계획을 만들 수 있어요."
              >
                <Button
                  label="내 시간으로 계획하기"
                  onPress={() => router.push("/plan")}
                  icon="arrow-forward"
                />
              </Empty>
            )}
            <Card>
              <SectionTitle
                title={observing ? "나를 알아가는 일주일" : "오늘의 작은 계획"}
                action="계획 보기"
                onPress={() => router.push("/plan")}
              />
              {observing ? (
                <>
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      gap: 5,
                    }}
                  >
                    {weekDates(data.settings.observationStart || today).map(
                      (day, i) => {
                        const check = data.checkIns.find((c) => c.date === day);
                        return (
                          <View
                            key={day}
                            style={{ flex: 1, alignItems: "center", gap: 8 }}
                          >
                            <View
                              style={{
                                minWidth: 31,
                                height: 33,
                                paddingHorizontal: 4,
                                borderRadius: 12,
                                backgroundColor: check
                                  ? C.green
                                  : day === today
                                    ? C.peach
                                    : "#EEF0E9",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              {check ? (
                                <Icon
                                  name={
                                    check.status === "none"
                                      ? "leaf-outline"
                                      : "checkmark"
                                  }
                                  color={C.white}
                                  size={16}
                                />
                              ) : (
                                <T
                                  style={{
                                    fontSize: 12,
                                    color: day === today ? C.orange : C.muted,
                                  }}
                                >
                                  {i + 1}
                                </T>
                              )}
                            </View>
                            <T style={{ fontSize: 10, color: C.muted }}>
                              {day.slice(5).replace("-", "/")}
                            </T>
                          </View>
                        );
                      },
                    )}
                  </View>
                  <T style={s.small}>
                    확인한 날짜 {o.checked}일 · 기록하지 않은 날은 비워두었어요.
                  </T>
                  {o.days >= 7 && !o.sufficient && (
                    <Notice>
                      아직 확인하지 않은 날짜:{" "}
                      {o.missing.map((d) => d.slice(5)).join(", ") || "없음"}.
                      활용 기록이 3건보다 적으면 관찰을 더 이어가거나 임시
                      계획을 만들 수 있어요.
                    </Notice>
                  )}
                </>
              ) : todays.length ? (
                todays.map((a) => (
                  <View key={a.id} style={s.between}>
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: "600" }}>
                        {data.tasks.find((t) => t.id === a.taskId)?.title}
                      </T>
                      <T style={s.small}>
                        {timeLabel(a.startAt)} · {a.situation}
                      </T>
                    </View>
                    <Button
                      label="살펴보기"
                      compact
                      variant="ghost"
                      onPress={() =>
                        router.push({
                          pathname: "/task/[id]",
                          params: { id: a.taskId, assignmentId: a.id },
                        })
                      }
                    />
                  </View>
                ))
              ) : (
                <T style={{ color: C.muted }}>
                  오늘은 정해둔 과제가 없어요. 쉬어도 괜찮아요. 다음 시간에
                  이어가요.
                </T>
              )}
            </Card>
            <Card style={{ backgroundColor: "#F2E6D7", borderWidth: 0 }}>
              <View style={s.between}>
                <View style={{ gap: 5, flex: 1 }}>
                  <T style={s.h3}>문득, 시간이 생겼나요?</T>
                  <T style={{ color: "#7A6957", fontSize: 12 }}>
                    3분, 5분… 지금 상황에 맞게 하나만.
                  </T>
                </View>
                <Icon name="sparkles-outline" size={26} color="#896947" />
              </View>
              <Button
                label="지금 잠깐 시간 있어요"
                onPress={() => setQuick(true)}
                variant="ghost"
                icon="arrow-forward"
                style={{ alignSelf: "flex-start", paddingLeft: 0 }}
              />
            </Card>
          </>
        }
        right={
          <>
            <Card>
              <View style={s.between}>
                <T style={{ fontSize: 11, color: C.muted, letterSpacing: 1.2 }}>
                  MY ONE THING
                </T>
                <Icon name="flag-outline" size={18} />
              </View>
              <T style={s.h2}>{data.goal?.name}</T>
              <T style={s.small}>
                {data.goal?.unit} {data.goal?.target}개 남기기
                {data.goal?.deadline ? ` · ${data.goal.deadline}까지 희망` : ""}
              </T>
              <GoalProgress />
              <View style={s.divider} />
              <View style={s.row}>
                <Metric
                  style={{ flex: 1 }}
                  value={o.minutes}
                  label="지금까지 발견한 시간"
                />
                <Metric
                  style={{ flex: 1 }}
                  value={data.outcomes.length}
                  label="내가 남긴 결과"
                  unit="개"
                />
              </View>
              <Button
                label="쌓인 결과 보러 가기"
                onPress={() => router.push("/growth")}
                variant="ghost"
                icon="arrow-forward"
                compact
              />
            </Card>
            <Card>
              <SectionTitle
                title="최근 발견한 순간"
                action="전체"
                onPress={() => router.push("/records")}
              />
              {recent.length ? (
                <View>
                  {recent.map((r) => (
                    <RecordRow
                      key={r.id}
                      record={r}
                      onPress={() => {
                        clearError();
                        setEditor(r);
                      }}
                    />
                  ))}
                </View>
              ) : (
                <View style={{ gap: 16, paddingVertical: 10 }}>
                  <Icon name="albums-outline" color="#9AA88F" size={29} />
                  <T style={{ color: C.muted }}>
                    출근길, 점심 후, 잠깐의 기다림.{"\n"}오늘 떠오르는 순간
                    하나를 남겨볼까요?
                  </T>
                </View>
              )}
              <Button
                label="작은 시간 더하기"
                onPress={openRecord}
                variant="secondary"
                icon="add"
              />
            </Card>
            <View style={{ paddingHorizontal: 10, gap: 7 }}>
              <View style={s.row}>
                <Icon name="leaf-outline" size={16} />
                <T style={{ fontWeight: "600", fontSize: 12 }}>
                  아무것도 하지 않을 여유도 소중해요.
                </T>
              </View>
              <T style={{ color: C.muted, fontSize: 12, lineHeight: 21 }}>
                내가 쓰고 싶은 시간만 모아요.{"\n"}모든 빈 시간을 채우지 않아도
                괜찮아요.
              </T>
              {o.situations.length > 0 && (
                <T style={s.small}>
                  자주 기록한 상황 ·{" "}
                  {o.situations
                    .slice(0, 2)
                    .map(([name]) => name)
                    .join(", ")}
                </T>
              )}
            </View>
          </>
        }
      />
      {editor !== undefined && (
        <RecordEditor
          record={editor || undefined}
          onClose={() => {
            setEditor(undefined);
            clearError();
          }}
        />
      )}
      {quick && <QuickRecommend onClose={() => setQuick(false)} />}
    </Page>
  );
}
