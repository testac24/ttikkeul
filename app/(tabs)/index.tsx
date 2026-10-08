import { useNow } from "../../src/ui/useNow";
import React, { useState } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";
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
import { activeSession, prerequisitesDone } from "../../src/core/planner";
import { RowStatus, tabular, TaskRow } from "../../src/ui/rows";
import {
  Badge,
  Button,
  Card,
  Columns,
  Empty,
  GoalProgress,
  GrainArt,
  Icon,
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
    [quick, setQuick] = useState(false),
    [openRow, setOpenRow] = useState<string | null>(null);
  const now = useNow();
  const wide = useWindowDimensions().width >= 850;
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
  // The next slot that has not ended yet; missed ones stay in today's list.
  const upcoming = pending
    .filter((a) => a.slotEndAt >= now)
    .sort((a, b) => a.startAt - b.startAt)[0];
  const task = data.tasks.find((t) => t.id === upcoming?.taskId);
  // Every assignment for today with its real state, so done/partial show too.
  const todayAll = data.assignments
    .filter((a) => a.status !== "excluded" && dateKey(a.startAt) === today)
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
  const recent = [...data.records]
    .sort((a, b) => b.startAt - a.startAt)
    .slice(0, 3);
  const openRecord = () => {
    clearError();
    setEditor(null);
  };
  return (
    <Page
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
              <Card tone="sage" style={{ overflow: "hidden" }}>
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
              <Card tone="dark" style={{ padding: 20, gap: 12 }}>
                <T
                  style={[
                    { color: "#C6D3BB", fontSize: 13, fontWeight: "600" },
                    tabular,
                  ]}
                >
                  다음 작은 행동 ·{" "}
                  {dateKey(upcoming.startAt) === today
                    ? "오늘"
                    : prettyDate(dateKey(upcoming.startAt), false)}{" "}
                  {timeLabel(upcoming.startAt)}
                </T>
                <T
                  accessibilityRole="header"
                  style={{
                    color: C.white,
                    fontSize: 21,
                    lineHeight: 29,
                    fontWeight: "700",
                    letterSpacing: -0.5,
                  }}
                >
                  {task.title}
                </T>
                <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
                  <Icon name="time-outline" size={16} color="#D1DDC9" />
                  <T
                    style={[
                      { color: C.white, fontSize: 15, fontWeight: "600" },
                      tabular,
                    ]}
                  >
                    {task.minutes}분
                  </T>
                  <T style={[{ color: "#D1DDC9", fontSize: 13 }, tabular]}>
                    + 준비 {task.setupMinutes}분 · {upcoming.situation}
                  </T>
                </View>
                <T
                  numberOfLines={2}
                  style={{ color: "#C6D3BB", fontSize: 13, lineHeight: 19 }}
                >
                  {upcoming.reason}
                </T>
                <Button
                  style={
                    wide
                      ? { alignSelf: "flex-start", minWidth: 220 }
                      : undefined
                  }
                  label={
                    currentSession?.taskId === task.id
                      ? "이어서 하기"
                      : dateKey(upcoming.startAt) === today
                        ? "과제 열기"
                        : "미리 보기"
                  }
                  icon="arrow-forward"
                  variant="secondary"
                  onPress={() =>
                    currentSession?.taskId === task.id
                      ? router.push("/session")
                      : router.push({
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
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="지금 잠깐 시간 있어요. 3분에서 15분 안에 할 과제 찾기"
              onPress={() => setQuick(true)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 60,
                paddingHorizontal: 16,
                paddingVertical: 10,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: "#EBD9C6",
                backgroundColor: pressed ? "#F1E2D1" : C.warm,
              })}
            >
              <Icon name="sparkles-outline" size={20} color={C.warmInk} />
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 15, fontWeight: "700" }}>
                  지금 잠깐 시간 있어요
                </T>
                <T style={{ fontSize: 13, color: C.warmInk }}>
                  3·5·10·15분에 맞는 과제 하나 찾기
                </T>
              </View>
              <Icon name="chevron-forward" size={18} color={C.warmInk} />
            </Pressable>
            {(observing || todayAll.length > 0 || !!task) && (
              <Card>
                <SectionTitle
                  title={observing ? "나를 알아가는 일주일" : "오늘의 계획"}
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
                          const check = data.checkIns.find(
                            (c) => c.date === day,
                          );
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
                                      fontSize: 13,
                                      color: day === today ? C.orange : C.muted,
                                    }}
                                  >
                                    {i + 1}
                                  </T>
                                )}
                              </View>
                              <T style={{ fontSize: 12, color: C.muted }}>
                                {day.slice(5).replace("-", "/")}
                              </T>
                            </View>
                          );
                        },
                      )}
                    </View>
                    <T style={s.small}>
                      확인한 날짜 {o.checked}일 · 기록하지 않은 날은
                      비워두었어요.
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
                ) : todayAll.length ? (
                  <View>
                    {todayAll.map(({ a, t, status }, i) => (
                      <TaskRow
                        key={a.id}
                        first={i === 0}
                        time={timeLabel(a.startAt)}
                        status={status}
                        title={t.title}
                        meta={`${t.minutes}분 · ${a.situation}`}
                        expanded={openRow === a.id}
                        onPress={() =>
                          setOpenRow(openRow === a.id ? null : a.id)
                        }
                      >
                        <T style={s.small}>{a.reason}</T>
                        <Button
                          label={
                            status === "done" ? "남긴 결과 보기" : "과제 열기"
                          }
                          compact
                          variant="secondary"
                          icon="arrow-forward"
                          style={{ alignSelf: "flex-start" }}
                          onPress={() =>
                            router.push({
                              pathname: "/task/[id]",
                              params: { id: a.taskId, assignmentId: a.id },
                            })
                          }
                        />
                      </TaskRow>
                    ))}
                  </View>
                ) : (
                  <T style={{ color: C.muted }}>
                    오늘은 정해둔 과제가 없어요. 쉬어도 괜찮아요.
                  </T>
                )}
              </Card>
            )}
          </>
        }
        right={
          <>
            <Card tone="sage">
              <View style={s.between}>
                <T style={s.caption}>이미 쌓인 결과</T>
                <Icon name="flag-outline" size={18} />
              </View>
              <T style={s.h3}>{data.goal?.name}</T>
              <T style={s.small}>
                {data.goal?.unit} {data.goal?.target}개 남기기
                {data.goal?.deadline ? ` · ${data.goal.deadline}까지 희망` : ""}
              </T>
              <GoalProgress />
              <T style={s.small}>
                지금까지 발견한 작은 시간 {Math.round(o.minutes)}분
              </T>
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
                <T style={{ fontWeight: "600", fontSize: 13 }}>
                  아무것도 하지 않을 여유도 소중해요.
                </T>
              </View>
              <T style={{ color: C.muted, fontSize: 13, lineHeight: 21 }}>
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
