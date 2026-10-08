import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { DAY_LABELS, TimeRecord } from "../../src/core/types";
import {
  addDays,
  availableMinutes,
  dateKey,
  MINUTE,
  minutesInRange,
  parseLocal,
  prettyDate,
  timeLabel,
  weekDates,
} from "../../src/core/time";
import { checkIn } from "../../src/core/reducer";
import { useData } from "../../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Empty,
  Icon,
  Metric,
  Page,
  T,
} from "../../src/ui/components";
import { RecordEditor, RecordRow } from "../../src/ui/forms";
import { C, styles as s } from "../../src/ui/theme";
import { DateField } from "../../src/ui/pickers";
import { tabular } from "../../src/ui/rows";

const stepper = {
  width: 44,
  height: 44,
  borderRadius: 22,
  alignItems: "center",
  justifyContent: "center",
} as const;

export default function Records() {
  const { data, update, clearError } = useData();
  const [day, setDay] = useState(dateKey()),
    [dateInput, setDateInput] = useState(false),
    [segment, setSegment] = useState<string | null>(null),
    [editor, setEditor] = useState<TimeRecord | null | undefined>();
  const validDay = Number.isFinite(parseLocal(day)),
    end = validDay ? addDays(day, 1) : day;
  const records = validDay
    ? data.records
        .filter((r) => minutesInRange(r, parseLocal(day), parseLocal(end)) > 0)
        .sort((a, b) => a.startAt - b.startAt)
    : [];
  const confirmed = data.checkIns.find((c) => c.date === day);
  const stripEnd =
    validDay && addDays(day, 3) < dateKey() ? addDays(day, 3) : dateKey();
  return (
    <Page
      title="흘려보내기 아쉬운 작은 시간"
      subtitle="하루를 전부 채울 필요 없이, 기억나는 순간만 남겨요."
      action={
        <Button
          label="시간 기록하기"
          onPress={() => {
            clearError();
            setEditor(null);
          }}
          icon="add"
        />
      }
    >
      <Card style={{ gap: 8, paddingVertical: 12, paddingHorizontal: 12 }}>
        <View style={[s.between, { paddingLeft: 8 }]}>
          <T accessibilityRole="header" style={s.h3}>
            {validDay ? prettyDate(day) : "날짜를 확인해 주세요"}
          </T>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              dateInput ? "날짜 직접 고르기 닫기" : "날짜 직접 고르기"
            }
            aria-expanded={dateInput}
            onPress={() => setDateInput(!dateInput)}
            style={[stepper, dateInput && { backgroundColor: C.light }]}
          >
            <Icon name="calendar-outline" size={20} />
          </Pressable>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }}>
          {weekDates(addDays(stripEnd, -6)).map((d) => {
            const check = data.checkIns.find((c) => c.date === d),
              selected = d === day,
              weekday = DAY_LABELS[new Date(parseLocal(d, "12:00")).getDay()];
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityLabel={`${prettyDate(d, false)} ${weekday}요일${check ? (check.status === "none" ? ", 시간 없었음 확인" : ", 기록 확인") : ""}`}
                accessibilityState={{ selected }}
                onPress={() => setDay(d)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  gap: 4,
                  paddingVertical: 8,
                  minHeight: 64,
                  borderRadius: 14,
                  backgroundColor: selected ? C.green : "transparent",
                }}
              >
                <T
                  style={{
                    fontSize: 12,
                    color: selected ? "#D1DDC9" : C.muted,
                  }}
                >
                  {weekday}
                </T>
                <T
                  style={{
                    fontSize: 16,
                    fontWeight: "600",
                    color: selected ? C.white : C.ink,
                  }}
                >
                  {Number(d.slice(8))}
                </T>
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: check
                      ? selected
                        ? C.white
                        : check.status === "none"
                          ? "#C99B70"
                          : C.green
                      : "transparent",
                  }}
                />
              </Pressable>
            );
          })}
        </View>
        <T style={[s.small, { textAlign: "center" }]}>
          <T style={{ color: C.green, fontSize: 13 }}>●</T> 확인한 날 ·{" "}
          <T style={{ color: "#C99B70", fontSize: 13 }}>●</T> 시간 없었던 날
        </T>
        {dateInput && (
          <DateField
            label="기록 날짜"
            value={day}
            onChange={setDay}
            max={dateKey()}
          />
        )}
      </Card>
      {records.length > 0 && (
        <Card>
          <View style={{ ...s.row, alignItems: "flex-start" }}>
            <Metric
              value={validDay ? availableMinutes(records, day, end) : 0}
              label="활용 가능한 시간"
              style={{ flex: 1 }}
            />
            <Metric
              value={records
                .filter((r) => r.usability === "rest")
                .reduce(
                  (sum, r) =>
                    sum + minutesInRange(r, parseLocal(day), parseLocal(end)),
                  0,
                )}
              label="쉬고 싶은 시간"
              style={{ flex: 1 }}
            />
            <Metric
              value={records.length}
              label="남긴 순간"
              unit="개"
              style={{ flex: 1 }}
            />
          </View>
          <View style={s.divider} />
          <T style={s.small}>
            하루 속 기록 위치 · 초록: 활용 가능 / 살구: 휴식 / 회색: 사용 불가
          </T>
          <View
            accessibilityLabel="24시간 중 기록한 구간의 위치. 구간을 누르면 자세히 보여요"
            style={{
              height: 24,
              backgroundColor: "#E9EDE3",
              borderRadius: 6,
            }}
          >
            {records.map((r) => {
              const left =
                (Math.max(0, r.startAt - parseLocal(day)) /
                  (parseLocal(end) - parseLocal(day))) *
                100;
              const width =
                ((minutesInRange(r, parseLocal(day), parseLocal(end)) *
                  MINUTE) /
                  (parseLocal(end) - parseLocal(day))) *
                100;
              const picked = segment === r.id;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${r.situation} ${timeLabel(r.startAt)}–${timeLabel(r.endAt)}, ${Math.round((r.endAt - r.startAt) / MINUTE)}분`}
                  accessibilityState={{ selected: picked }}
                  hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                  onPress={() => setSegment(picked ? null : r.id)}
                  style={{
                    position: "absolute",
                    left: `${left}%`,
                    width: `${Math.max(1, width)}%`,
                    height: 24,
                    borderRadius: 3,
                    borderWidth: picked ? 2 : 0,
                    borderColor: C.ink,
                    backgroundColor:
                      r.unsafe || r.usability === "unavailable"
                        ? "#8D9389"
                        : r.usability === "rest"
                          ? "#D1A684"
                          : C.green,
                  }}
                />
              );
            })}
          </View>
          <View style={s.between}>
            {["00:00", "06:00", "12:00", "18:00", "24:00"].map((t) => (
              <T key={t} style={{ fontSize: 12, color: C.muted }}>
                {t}
              </T>
            ))}
          </View>
          {(() => {
            const r = records.find((x) => x.id === segment);
            return r ? (
              <T style={[{ fontSize: 14, fontWeight: "600" }, tabular]}>
                {r.situation} · {timeLabel(r.startAt)}–{timeLabel(r.endAt)} ·{" "}
                {Math.round((r.endAt - r.startAt) / MINUTE)}분 ·{" "}
                {r.unsafe
                  ? "주의가 필요한 이동"
                  : r.usability === "available"
                    ? "활용 가능"
                    : r.usability === "rest"
                      ? "쉬는 시간"
                      : "사용 불가"}
              </T>
            ) : (
              <T style={s.small}>구간을 누르면 이름과 길이를 보여줘요.</T>
            );
          })()}
        </Card>
      )}
      {records.length ? (
        <Card>
          {records.map((r) => (
            <RecordRow
              key={r.id}
              record={r}
              onPress={() => {
                clearError();
                setEditor(r);
              }}
            />
          ))}
        </Card>
      ) : (
        <Empty
          title={
            confirmed?.status === "none"
              ? "활용 가능한 시간이 없었던 날"
              : "아직 남긴 순간이 없어요"
          }
          text={
            confirmed?.status === "none"
              ? "여유가 없었던 날도 있는 그대로 기록했어요. 다음 시간에 이어가요."
              : "기록이 없는 날과 시간이 없었던 날은 달라요. 천천히 돌아봐 주세요."
          }
        />
      )}
      <Card>
        <View style={s.between}>
          <T style={s.h3}>이 날의 기록을 돌아봤나요?</T>
          {confirmed && (
            <Badge>
              {confirmed.status === "none"
                ? "시간 없음 확인"
                : "기록 확인 완료"}
            </Badge>
          )}
        </View>
        <T style={{ color: C.muted, fontSize: 13 }}>
          생각나는 순간을 다 남겼거나 활용할 시간이 없었다면 알려주세요.
        </T>
        <View style={{ gap: 8 }}>
          <Button
            label="이 날 기록 확인 완료"
            onPress={() => {
              void update((d) => checkIn(d, { date: day, status: "reviewed" }));
            }}
            variant="secondary"
            icon="checkmark"
          />
          <Button
            label="이 날은 활용 가능한 시간이 없었어요"
            onPress={() => {
              void update((d) => checkIn(d, { date: day, status: "none" }));
            }}
            variant="ghost"
            icon="leaf-outline"
          />
        </View>
      </Card>
      {editor !== undefined && (
        <RecordEditor
          record={editor || undefined}
          onClose={() => {
            setEditor(undefined);
            clearError();
          }}
        />
      )}
    </Page>
  );
}
