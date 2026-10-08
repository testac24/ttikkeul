import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import {
  ACTION_LABELS,
  Action,
  AvailabilityRule,
  Conditions,
  DAY_LABELS,
  FOCUS_LABELS,
  GOAL_LABELS,
  Goal,
  GoalType,
  MicroTask,
  TimeRecord,
  uid,
} from "../core/types";
import {
  dateKey,
  MINUTE,
  minuteLabel,
  parseLocal,
  prettyDate,
  timeLabel,
} from "../core/time";
import { GOAL_DEFAULTS } from "../core/tasks";
import {
  removeCustomTask,
  saveCustomTask,
  saveGoal,
  saveRecord,
  saveRule,
} from "../core/reducer";
import { recommend } from "../core/planner";
import { useData } from "../state/AppProvider";
import {
  Button,
  Card,
  Chip,
  Field,
  Icon,
  Label,
  Notice,
  Sheet,
  T,
} from "./components";
import { C, font, styles as s } from "./theme";
import { tabular } from "./rows";
import { DateField, TimeField } from "./pickers";

export const DEFAULT_CONDITIONS: Conditions = {
  situation: "출근길",
  usability: "available",
  actions: ["screen", "type"],
  focus: 1,
  unsafe: false,
};
export function ConditionFields({
  value,
  onChange,
  showUsability = true,
  compact = false,
  present = false,
}: {
  value: Conditions;
  onChange: (c: Conditions) => void;
  showUsability?: boolean;
  compact?: boolean;
  // Wording for "right now" (quick recommend) instead of a past record.
  present?: boolean;
}) {
  const [expanded, setExpanded] = useState(!compact);
  const patch = (p: Partial<Conditions>) => onChange({ ...value, ...p });
  return (
    <View style={{ gap: 18 }}>
      <View>
        <Label>
          {present ? "지금 어떤 상황인가요?" : "어떤 상황이었나요?"}
        </Label>
        <View style={s.wrap}>
          {["출근길", "퇴근길", "점심 후", "대기 시간", "집", "직접 입력"].map(
            (name) => (
              <Chip
                key={name}
                label={name}
                selected={
                  name === "직접 입력"
                    ? ![
                        "출근길",
                        "퇴근길",
                        "점심 후",
                        "대기 시간",
                        "집",
                      ].includes(value.situation)
                    : value.situation === name
                }
                onPress={() =>
                  patch({ situation: name === "직접 입력" ? "" : name })
                }
              />
            ),
          )}
        </View>
      </View>
      {!["출근길", "퇴근길", "점심 후", "대기 시간", "집"].includes(
        value.situation,
      ) && (
        <Field
          label="상황 이름"
          value={value.situation}
          onChangeText={(situation) => patch({ situation })}
          placeholder="예: 수업 시작 전"
        />
      )}
      {showUsability && (
        <View>
          <Label>
            {present
              ? "지금 이 시간은 어떤가요?"
              : "이 시간은 어떻게 남길까요?"}
          </Label>
          <View style={{ gap: 7 }}>
            {(
              [
                ["available", "목표에 사용 가능"],
                ["rest", "쉬고 싶은 시간"],
                ["unavailable", "다른 이유로 사용 불가"],
              ] as const
            ).map(([v, label]) => (
              <Chip
                key={v}
                label={label}
                selected={value.usability === v}
                onPress={() => patch({ usability: v })}
              />
            ))}
          </View>
        </View>
      )}
      {compact && (
        <View style={{ gap: 6 }}>
          <T style={s.small}>
            {value.actions.map((a) => ACTION_LABELS[a]).join(" · ") ||
              "선택한 행동 없음"}{" "}
            · 집중 {FOCUS_LABELS[value.focus]}
          </T>
          <Button
            label={expanded ? "상세 조건 접기" : "행동·집중 조건 수정"}
            onPress={() => setExpanded(!expanded)}
            compact
            variant="ghost"
            icon={expanded ? "chevron-up" : "chevron-down"}
          />
        </View>
      )}
      {expanded && (
        <>
          <View>
            <Label>할 수 있는 행동 · 여러 개 선택</Label>
            <View style={s.wrap}>
              {(Object.keys(ACTION_LABELS) as Action[]).map((a) => (
                <Chip
                  key={a}
                  label={ACTION_LABELS[a]}
                  selected={value.actions.includes(a)}
                  onPress={() =>
                    patch({
                      actions: value.actions.includes(a)
                        ? value.actions.filter((x) => x !== a)
                        : [...value.actions, a],
                    })
                  }
                />
              ))}
            </View>
          </View>
          <View>
            <Label>집중할 여유</Label>
            <View style={s.wrap}>
              {FOCUS_LABELS.map((label, i) => (
                <Chip
                  key={label}
                  label={label}
                  selected={value.focus === i}
                  onPress={() => patch({ focus: i as 0 | 1 | 2 })}
                />
              ))}
            </View>
          </View>
          <Chip
            label="운전하거나 주의가 필요한 이동 중이에요"
            selected={value.unsafe}
            onPress={() => patch({ unsafe: !value.unsafe })}
          />
        </>
      )}
      {!expanded && value.unsafe && (
        <Notice>
          운전·주의가 필요한 이동으로 표시한 시간이에요. 추천에서 제외돼요.
        </Notice>
      )}
    </View>
  );
}
export function GoalEditor({
  existing,
  onSaved,
}: {
  existing?: Goal;
  onSaved: () => void;
}) {
  const { update, data } = useData();
  const [type, setType] = useState<GoalType>(existing?.type || "english"),
    [name, setName] = useState(existing?.name ?? GOAL_DEFAULTS.english.name),
    [unit, setUnit] = useState(existing?.unit ?? GOAL_DEFAULTS.english.unit),
    [target, setTarget] = useState(String(existing?.target ?? 20)),
    [deadline, setDeadline] = useState(existing?.deadline || ""),
    [material, setMaterial] = useState(existing?.material || ""),
    [busy, setBusy] = useState(false);
  const icons = {
    english: "chatbubble-ellipses-outline",
    reading: "book-outline",
    writing: "pencil-outline",
    custom: "sparkles-outline",
  } as const;
  return (
    <View style={{ gap: 20 }}>
      {!existing && (
        <View style={{ gap: 9 }}>
          <Label>어떤 일을 조금씩 해볼까요?</Label>
          {(Object.keys(GOAL_LABELS) as GoalType[]).map((v) => (
            <Pressable
              key={v}
              accessibilityRole="button"
              accessibilityLabel={GOAL_LABELS[v]}
              accessibilityState={{ selected: type === v }}
              onPress={() => {
                setType(v);
                setName(GOAL_DEFAULTS[v].name);
                setUnit(GOAL_DEFAULTS[v].unit);
                setTarget(String(GOAL_DEFAULTS[v].target));
              }}
              style={{
                padding: 16,
                borderRadius: 15,
                borderWidth: 1,
                borderColor: type === v ? C.green : C.line,
                backgroundColor: type === v ? C.light : C.paper,
                ...s.between,
              }}
            >
              <View style={s.row}>
                <Icon name={icons[v]} />
                <T style={{ fontWeight: "600" }}>{GOAL_LABELS[v]}</T>
              </View>
              <Icon
                name={type === v ? "checkmark-circle" : "ellipse-outline"}
                size={20}
              />
            </Pressable>
          ))}
        </View>
      )}
      <Field
        label="목표 이름"
        value={name}
        onChangeText={setName}
        placeholder="내가 이루고 싶은 작은 목표"
        maxLength={100}
      />
      {type === "english" && (
        <Field
          label="듣고 싶은 영어 자료 · 선택"
          value={material}
          onChangeText={setMaterial}
          placeholder="예: 좋아하는 영어 팟캐스트, 유튜브 채널"
          help="걷거나 이동하며 듣기만 가능한 시간에는 이 자료를 듣는 과제를 배정해요. 앱이 소리를 재생하지는 않아요."
        />
      )}
      {type === "reading" && (
        <Field
          label="내가 읽을 책"
          value={material}
          onChangeText={setMaterial}
          placeholder="책 제목을 적어 주세요"
          help="내가 가진 책을 직접 읽어요. 앱이 책 본문을 제공하지는 않아요."
        />
      )}
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 2 }}>
          <Field
            label="남길 결과물"
            value={unit}
            onChangeText={setUnit}
            placeholder="예: 내 문장, 독서 메모"
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="목표 수량"
            value={target}
            onChangeText={setTarget}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <DateField
        label="희망 기한 · 선택"
        value={deadline}
        onChange={setDeadline}
        min={dateKey()}
        optional
        help="비워 두어도 괜찮아요. 기한 안에 성과가 보장되는 것은 아니에요."
      />
      {type === "english" && (
        <T style={s.small}>
          초급 표현 20개 안에서 과제를 추천해요. 목표 수량은 1~20개로 정할 수
          있어요.
        </T>
      )}
      {type === "custom" && (
        <Notice>
          목표를 만든 뒤 계획 탭에서 작은 과제를 직접 추가해 주세요. 결과를
          남기는 과제 하나를 결과물 1개로 셉니다.
        </Notice>
      )}
      {!existing && data.settings.observationStart && (
        <Card tone="warm">
          <T style={s.h3}>찾아둔 작은 시간을 그대로 써요</T>
          <T>
            지금까지 기록한 자투리 시간과 확인한 시간대가 이어져요. 새 목표의
            과제로 다음 계획만 다시 만들면 돼요.
          </T>
        </Card>
      )}
      {!existing && !data.settings.observationStart && (
        <Card tone="warm">
          <T style={s.h3}>먼저, 내 생활을 알아가는 7일</T>
          <T>
            앞으로 7일 동안, 무언가를 할 수 있었던 순간만 기록해 주세요. 하루
            전체를 기록할 필요는 없어요.
          </T>
        </Card>
      )}
      {existing && (
        <T style={s.small}>
          유형은 유지돼요. 수량을 줄이면 범위 밖의 미완료 과제와 미래 배정을
          제외하며, 완료 기록과 진행 중인 세션은 보존해요.
        </T>
      )}
      <Button
        label={existing ? "목표 수정 저장하기" : "이 목표로 시작하기"}
        icon="arrow-forward"
        busy={busy}
        onPress={async () => {
          setBusy(true);
          const ok = await update((d) =>
            saveGoal(d, {
              id: existing?.id || uid("goal"),
              type,
              name: name.trim(),
              unit: unit.trim(),
              target: Number(target),
              deadline: deadline.trim() || undefined,
              material,
              createdAt: existing?.createdAt || Date.now(),
            }),
          );
          setBusy(false);
          if (ok) onSaved();
        }}
      />
      {data.settings.isDemo && <T style={s.small}>샘플 목표에만 반영돼요.</T>}
    </View>
  );
}
export function RecordEditor({
  record,
  onClose,
}: {
  record?: TimeRecord;
  onClose: () => void;
}) {
  const { data, update } = useData();
  const [now] = useState(() => Math.floor(Date.now() / MINUTE) * MINUTE);
  const [startDate, setStartDate] = useState(
      dateKey(record?.startAt ?? now - 10 * MINUTE),
    ),
    [endDate, setEndDate] = useState(dateKey(record?.endAt ?? now));
  const [startTime, setStartTime] = useState(
      timeLabel(record?.startAt ?? now - 10 * MINUTE),
    ),
    [endTime, setEndTime] = useState(timeLabel(record?.endAt ?? now));
  const [conditions, setConditions] = useState<Conditions>(
      record || data.settings.recentConditions || DEFAULT_CONDITIONS,
    ),
    [details, setDetails] = useState(!!record),
    [quick, setQuick] = useState<number | null>(record ? null : 10),
    [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState(false);
  const setDuration = useCallback((minutes: number) => {
    const end = Math.floor(Date.now() / MINUTE) * MINUTE,
      start = end - minutes * MINUTE;
    setStartDate(dateKey(start));
    setEndDate(dateKey(end));
    setStartTime(timeLabel(start));
    setEndTime(timeLabel(end));
    setQuick(minutes);
  }, []);
  return (
    <Sheet
      title={record ? "작은 시간 수정하기" : "작은 시간 남기기"}
      visible
      onClose={onClose}
      footer={
        <Button
          label={record ? "수정한 기록 저장하기" : "이 시간 기록하기"}
          busy={busy}
          icon="checkmark"
          onPress={async () => {
            setBusy(true);
            const ok = await update((d) =>
              saveRecord(d, {
                ...conditions,
                id: record?.id || uid("record"),
                startAt: parseLocal(startDate, startTime),
                endAt: parseLocal(endDate, endTime),
                timezone: d.settings.timezone,
              }),
            );
            setBusy(false);
            if (ok) onClose();
          }}
        />
      }
    >
      <T style={{ color: C.muted }}>
        무언가를 할 수 있었던 순간만, 가볍게 남겨요.
      </T>
      <View>
        <Label>방금 생겼던 시간</Label>
        <View style={s.wrap}>
          {[5, 10, 15, 20].map((v) => (
            <Chip
              key={v}
              label={`${v}분`}
              selected={quick === v}
              onPress={() => setDuration(v)}
            />
          ))}
        </View>
      </View>
      <View style={s.between}>
        <T style={{ fontSize: 13, color: C.muted }}>
          {startDate === dateKey() ? "오늘" : startDate} {startTime} –{" "}
          {startDate !== endDate ? `${endDate} ` : ""}
          {endTime}
        </T>
        <Button
          label={details ? "상세 접기" : "날짜·시각 수정"}
          onPress={() => setDetails(!details)}
          variant="ghost"
          compact
          icon={details ? "chevron-up" : "chevron-down"}
        />
      </View>
      {details && (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <DateField
                label="시작 날짜"
                value={startDate}
                onChange={setStartDate}
                max={dateKey()}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TimeField
                label="시작 시각"
                value={startTime}
                onChange={setStartTime}
              />
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <DateField
                label="종료 날짜"
                value={endDate}
                onChange={setEndDate}
                max={dateKey()}
              />
            </View>
            <View style={{ flex: 1 }}>
              <TimeField
                label="종료 시각"
                value={endTime}
                onChange={setEndTime}
              />
            </View>
          </View>
          <T style={s.small}>
            자정을 넘었다면 종료 날짜를 다음 날로 바꿔 주세요. 이미 지나간
            시간만 기록해요.
          </T>
        </View>
      )}
      <ConditionFields value={conditions} onChange={setConditions} compact />
      {record &&
        (deleting ? (
          <Notice>
            <T>
              이 기록을 삭제할까요? 기록을 바탕으로 확인한 반복 시간대는
              계획에서 별도로 수정할 수 있어요.
            </T>
          </Notice>
        ) : null)}
      {record && (
        <Button
          label={deleting ? "이 기록 삭제하기" : "기록 삭제"}
          variant="danger"
          onPress={async () => {
            if (!deleting) {
              setDeleting(true);
              return;
            }
            if (
              await update((d) => ({
                ...d,
                records: d.records.filter((r) => r.id !== record.id),
              }))
            )
              onClose();
          }}
        />
      )}
    </Sheet>
  );
}
export function RuleEditor({
  rule,
  onClose,
}: {
  rule: AvailabilityRule;
  onClose: () => void;
}) {
  const { update } = useData();
  const [value, setValue] = useState(rule),
    [time, setTime] = useState(minuteLabel(rule.startMinute)),
    [length, setLength] = useState(String(rule.duration)),
    [busy, setBusy] = useState(false);
  const save = async (confirmed: boolean) => {
    setBusy(true);
    const parts = /^\d{2}:\d{2}$/.test(time)
      ? time.split(":").map(Number)
      : [NaN, NaN];
    const minute =
      parts[0] >= 0 && parts[0] < 24 && parts[1] >= 0 && parts[1] < 60
        ? parts[0] * 60 + parts[1]
        : NaN;
    const ok = await update((d) =>
      saveRule(d, {
        ...value,
        startMinute: minute,
        duration: Number(length),
        confirmed,
      }),
    );
    setBusy(false);
    if (ok) onClose();
  };
  return (
    <Sheet
      visible
      title={rule.confirmed ? "사용할 시간 수정" : "시간대 후보 확인"}
      onClose={onClose}
      footer={
        <Button
          label="이 시간을 사용하기"
          onPress={() => save(true)}
          busy={busy}
          icon="checkmark"
        />
      }
    >
      <Notice>
        {rule.evidenceIds.length === 1
          ? "단일 관찰이에요."
          : `${rule.evidenceIds.length}건의 관찰에서 찾은 참고값이에요.`}{" "}
        반복할 요일과 시간을 직접 확인해 주세요.
      </Notice>
      <View>
        <Label>사용할 요일</Label>
        <View style={s.wrap}>
          {DAY_LABELS.map((day, i) => (
            <Chip
              key={day}
              label={day}
              selected={value.weekdays.includes(i)}
              onPress={() =>
                setValue({
                  ...value,
                  weekdays: value.weekdays.includes(i)
                    ? value.weekdays.filter((d) => d !== i)
                    : [...value.weekdays, i],
                })
              }
            />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ flex: 1 }}>
          <TimeField label="시작 시각" value={time} onChange={setTime} />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="시간대 길이 · 분"
            value={length}
            onChangeText={setLength}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <ConditionFields
        value={value}
        onChange={(c) => setValue({ ...value, ...c })}
      />
      {rule.confirmed && (
        <T style={s.small}>
          저장하면 이 시간대의 진행 전 미래 배정은 제외돼요. 변경된 조건으로
          계획안을 다시 확인해 주세요.
        </T>
      )}
      <Button
        label="이 시간대 제외하기"
        onPress={() => save(false)}
        variant="ghost"
      />
    </Sheet>
  );
}
export function QuickRecommend({ onClose }: { onClose: () => void }) {
  const { data } = useData();
  const [minutes, setMinutes] = useState(5),
    [conditions, setConditions] = useState<Conditions>(DEFAULT_CONDITIONS),
    [step, setStep] = useState<"pick" | "result">("pick");
  const result = recommend(data, conditions, minutes);
  const heading = useRef<Text>(null);
  // Move focus (and scroll) to the result title when it appears.
  useEffect(() => {
    if (step === "result")
      (heading.current as unknown as { focus?: () => void })?.focus?.();
  }, [step]);
  const summary = [
    `${minutes}분`,
    conditions.situation,
    conditions.actions.map((a) => ACTION_LABELS[a]).join("·"),
    `집중 ${FOCUS_LABELS[conditions.focus]}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const task = result.task;
  return (
    <Sheet
      visible
      title="지금 잠깐 시간 있어요"
      onClose={onClose}
      footer={
        step === "pick" ? (
          <Button
            label="이 조건으로 과제 찾기"
            onPress={() => setStep("result")}
            icon="search-outline"
          />
        ) : task ? (
          <Button
            label="과제 열기"
            icon="arrow-forward"
            onPress={() => {
              onClose();
              router.push({ pathname: "/task/[id]", params: { id: task.id } });
            }}
          />
        ) : (
          <Button
            label="조건 수정하기"
            icon="arrow-back"
            variant="secondary"
            onPress={() => setStep("pick")}
          />
        )
      }
    >
      {step === "pick" ? (
        <>
          <View>
            <Label>지금 몇 분 있나요?</Label>
            <View style={s.wrap}>
              {[3, 5, 10, 15].map((m) => (
                <Chip
                  key={m}
                  label={`${m}분`}
                  selected={m === minutes}
                  onPress={() => setMinutes(m)}
                />
              ))}
            </View>
          </View>
          <ConditionFields
            value={conditions}
            onChange={setConditions}
            compact
            present
          />
        </>
      ) : (
        <>
          <View
            style={[
              s.between,
              {
                backgroundColor: C.light,
                borderRadius: 12,
                paddingLeft: 14,
                paddingVertical: 4,
              },
            ]}
          >
            <T style={{ flex: 1, fontSize: 13, color: C.green }}>{summary}</T>
            <Button
              label="조건 수정"
              compact
              variant="ghost"
              onPress={() => setStep("pick")}
            />
          </View>
          <Text
            ref={heading}
            accessibilityRole="header"
            {...({ tabIndex: -1 } as object)}
            style={[{ color: C.ink, fontFamily: font }, s.h3]}
          >
            {task ? "지금은 이것 하나면 충분해요" : "지금 맞는 과제가 없어요"}
          </Text>
          {task ? (
            <View
              style={{
                backgroundColor: C.paper,
                borderWidth: 1,
                borderColor: C.line,
                borderRadius: 16,
                padding: 16,
                gap: 8,
              }}
            >
              <T style={{ fontSize: 17, fontWeight: "700" }}>{task.title}</T>
              <T style={[{ fontSize: 15 }, tabular]}>
                {task.minutes}분 + 준비 {task.setupMinutes}분 · {minutes}분 안에
                들어가요
              </T>
              <T style={s.small}>
                지금 가능한 행동(
                {task.actions.map((a) => ACTION_LABELS[a]).join("·")})과 집중
                여유({FOCUS_LABELS[conditions.focus]}) 안에서 할 수 있고, 앞
                과제도 마친 미완료 과제예요.
              </T>
              <T style={{ fontSize: 15 }}>{task.instructions}</T>
            </View>
          ) : (
            <Notice>{result.reason}</Notice>
          )}
          {!task && (
            <T style={s.small}>
              시간을 조금 더 길게 고르거나, 할 수 있는 행동과 집중 여유를 바꿔
              다시 찾아볼 수 있어요. 없는 과제를 만들어 추천하지 않아요.
            </T>
          )}
        </>
      )}
    </Sheet>
  );
}
export function CustomTaskEditor({
  task,
  onClose,
}: {
  task?: MicroTask;
  onClose: () => void;
}) {
  const { data, update } = useData();
  const [title, setTitle] = useState(task?.title || ""),
    [instructions, setInstructions] = useState(task?.instructions || ""),
    [criterion, setCriterion] = useState(task?.criterion || ""),
    [minutes, setMinutes] = useState(task?.minutes || 5),
    [actions, setActions] = useState<Action[]>(
      task?.actions || ["screen", "type"],
    ),
    [focus, setFocus] = useState<0 | 1 | 2>(task?.focus ?? 0),
    [output, setOutput] = useState(!!task?.outputKey),
    [text, setText] = useState(task?.format !== "check"),
    [deps, setDeps] = useState(task?.prerequisites || []),
    [deleting, setDeleting] = useState(false);
  return (
    <Sheet
      visible
      title={task ? "작은 과제 수정" : "작은 과제 만들기"}
      onClose={onClose}
    >
      <Field
        label="과제 제목"
        value={title}
        onChangeText={setTitle}
        placeholder="하나의 구체적인 행동"
      />
      <Field
        label="행동 안내"
        value={instructions}
        onChangeText={setInstructions}
        multiline
        placeholder="무엇을 어떻게 하면 되는지 적어 주세요"
      />
      <Field
        label="완료 기준"
        value={criterion}
        onChangeText={setCriterion}
        placeholder="어디까지 하면 마친 걸까요?"
      />
      <View>
        <Label>예상 시간 · 준비 1분은 별도예요</Label>
        <View style={s.wrap}>
          {[3, 5, 10, 15].map((m) => (
            <Chip
              key={m}
              label={`${m}분`}
              selected={minutes === m}
              onPress={() => setMinutes(m)}
            />
          ))}
        </View>
      </View>
      <View>
        <Label>필요한 행동</Label>
        <View style={s.wrap}>
          {(Object.keys(ACTION_LABELS) as Action[]).map((a) => (
            <Chip
              key={a}
              label={ACTION_LABELS[a]}
              selected={actions.includes(a)}
              onPress={() =>
                setActions(
                  actions.includes(a)
                    ? actions.filter((x) => x !== a)
                    : [...actions, a],
                )
              }
            />
          ))}
        </View>
      </View>
      <View>
        <Label>최소 집중 여유</Label>
        <View style={s.wrap}>
          {FOCUS_LABELS.map((v, i) => (
            <Chip
              key={v}
              label={v}
              selected={focus === i}
              onPress={() => setFocus(i as 0 | 1 | 2)}
            />
          ))}
        </View>
      </View>
      <Chip
        label="텍스트 결과를 입력해야 완료할 수 있어요"
        selected={text}
        onPress={() => {
          setText(!text);
          if (text) setOutput(false);
        }}
      />
      <Chip
        label="완료하면 목표 결과물 1개로 집계해요"
        selected={output}
        onPress={() => {
          setOutput(!output);
          if (!output) setText(true);
        }}
      />
      {data.tasks.filter((t) => !t.archived && t.id !== task?.id).length >
        0 && (
        <View>
          <Label>먼저 마쳐야 할 과제 · 선택</Label>
          <View style={{ gap: 6 }}>
            {data.tasks
              .filter((t) => !t.archived && t.id !== task?.id)
              .map((t) => (
                <Chip
                  key={t.id}
                  label={t.title}
                  selected={deps.includes(t.id)}
                  onPress={() =>
                    setDeps(
                      deps.includes(t.id)
                        ? deps.filter((x) => x !== t.id)
                        : [...deps, t.id],
                    )
                  }
                />
              ))}
          </View>
        </View>
      )}
      {task && (
        <T style={s.small}>
          조건이 바뀌면 이 과제의 미래 배정은 제외돼요. 계획을 다시 확인해
          주세요.
        </T>
      )}
      <Button
        label="작은 과제 저장하기"
        onPress={async () => {
          const id = task?.id || uid("task");
          if (
            await update((d) =>
              saveCustomTask(d, {
                id,
                goalId: d.goal!.id,
                title,
                instructions,
                criterion,
                minutes,
                setupMinutes: 1,
                actions,
                focus,
                prerequisites: deps,
                format: text ? "text" : "check",
                outputKey: output ? `${id}_output` : undefined,
                status: task?.status || "pending",
                draft: task?.draft || "",
              }),
            )
          )
            onClose();
        }}
      />
      {task && (
        <Button
          label={deleting ? "이 과제 삭제하기" : "과제 삭제"}
          variant="danger"
          onPress={async () => {
            if (!deleting) {
              setDeleting(true);
              return;
            }
            if (await update((d) => removeCustomTask(d, task.id))) onClose();
          }}
        />
      )}
    </Sheet>
  );
}
export function RecordRow({
  record,
  onPress,
}: {
  record: TimeRecord;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${prettyDate(dateKey(record.startAt), false)} ${record.situation} 기록 수정`}
      onPress={onPress}
      style={{
        flexDirection: "row",
        gap: 13,
        alignItems: "center",
        paddingVertical: 12,
      }}
    >
      <View
        style={{
          width: 39,
          height: 39,
          borderRadius: 13,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: record.usability === "rest" ? C.peach : C.light,
        }}
      >
        <Icon
          name={
            record.usability === "rest"
              ? "cafe-outline"
              : record.situation.includes("길")
                ? "train-outline"
                : "time-outline"
          }
          size={19}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontWeight: "600" }}>{record.situation}</T>
        <T style={s.small}>
          {timeLabel(record.startAt)}–
          {dateKey(record.endAt) !== dateKey(record.startAt)
            ? `${dateKey(record.endAt)} `
            : ""}
          {timeLabel(record.endAt)} ·{" "}
          {record.unsafe
            ? "안전 우선"
            : record.usability === "rest"
              ? "쉬는 시간"
              : record.usability === "unavailable"
                ? "사용 불가"
                : "활용 가능"}
        </T>
      </View>
      <T style={{ fontWeight: "600", fontSize: 13 }}>
        {Math.round((record.endAt - record.startAt) / MINUTE)}분
      </T>
      <Icon name="chevron-forward" size={14} color={C.muted} />
    </Pressable>
  );
}
