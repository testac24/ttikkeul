import React, { useState } from "react";
import { View } from "react-native";
import { TimeRecord } from "../../src/core/types";
import {
  addDays,
  availableMinutes,
  dateKey,
  MINUTE,
  minutesInRange,
  parseLocal,
  prettyDate,
  weekDates,
} from "../../src/core/time";
import { checkIn } from "../../src/core/reducer";
import { useData } from "../../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Chip,
  Empty,
  Metric,
  Page,
  T,
} from "../../src/ui/components";
import { RecordEditor, RecordRow } from "../../src/ui/forms";
import { C, styles as s } from "../../src/ui/theme";
import { DateField } from "../../src/ui/pickers";

export default function Records() {
  const { data, update, clearError } = useData();
  const [day, setDay] = useState(dateKey()),
    [dateInput, setDateInput] = useState(false),
    [editor, setEditor] = useState<TimeRecord | null | undefined>();
  const validDay = Number.isFinite(parseLocal(day)),
    end = validDay ? addDays(day, 1) : day;
  const records = validDay
    ? data.records
        .filter((r) => minutesInRange(r, parseLocal(day), parseLocal(end)) > 0)
        .sort((a, b) => a.startAt - b.startAt)
    : [];
  const confirmed = data.checkIns.find((c) => c.date === day);
  return (
    <Page
      eyebrow="LITTLE MOMENTS"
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
      <Card>
        <T style={[s.h3, { textAlign: "center" }]}>
          {validDay ? prettyDate(day) : "날짜를 확인해 주세요"}
        </T>
        <View style={s.between}>
          <Button
            label="이전 날"
            compact
            variant="ghost"
            icon="chevron-back"
            onPress={() => setDay(addDays(validDay ? day : dateKey(), -1))}
          />
          <Button
            label="다음 날"
            compact
            variant="ghost"
            icon="chevron-forward"
            disabled={!validDay || day >= dateKey()}
            onPress={() => setDay(addDays(day, 1))}
          />
        </View>
        <View style={s.wrap}>
          {weekDates(addDays(dateKey(), -6)).map((d) => (
            <Chip
              key={d}
              label={`${d.slice(5).replace("-", "/")} ${data.checkIns.some((c) => c.date === d) ? "· 확인" : ""}`}
              selected={d === day}
              onPress={() => setDay(d)}
            />
          ))}
        </View>
        <Button
          label={dateInput ? "날짜 입력 접기" : "다른 날짜 선택"}
          onPress={() => setDateInput(!dateInput)}
          variant="ghost"
          compact
          icon="calendar-outline"
        />
        {dateInput && (
          <DateField
            label="기록 날짜"
            value={day}
            onChange={setDay}
            max={dateKey()}
          />
        )}
      </Card>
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
          accessible
          accessibilityLabel="24시간 중 기록한 구간의 위치"
          style={{
            height: 18,
            backgroundColor: "#E9EDE3",
            borderRadius: 6,
            overflow: "hidden",
          }}
        >
          {records.map((r) => {
            const left =
              (Math.max(0, r.startAt - parseLocal(day)) /
                (parseLocal(end) - parseLocal(day))) *
              100;
            const width =
              ((minutesInRange(r, parseLocal(day), parseLocal(end)) * MINUTE) /
                (parseLocal(end) - parseLocal(day))) *
              100;
            return (
              <View
                key={r.id}
                style={{
                  position: "absolute",
                  left: `${left}%`,
                  width: `${Math.max(0.6, width)}%`,
                  height: 18,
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
            <T key={t} style={{ fontSize: 10, color: C.muted }}>
              {t}
            </T>
          ))}
        </View>
      </Card>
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
