import React from "react";
import { Pressable, TextStyle, View } from "react-native";
import { Icon, T } from "./components";
import { C, SP, styles as s } from "./theme";

// Status is shown with shape + text, never color alone.
export type RowStatus = "done" | "partial" | "ready" | "locked" | "missed";
export const STATUS_TEXT: Record<RowStatus, string> = {
  done: "완료",
  partial: "진행 중",
  ready: "할 수 있어요",
  locked: "잠김",
  missed: "지난 일정",
};
export const tabular: TextStyle = { fontVariant: ["tabular-nums"] };

export function StatusMark({ status }: { status: RowStatus }) {
  const box = {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  } as const;
  if (status === "done")
    return (
      <View style={[box, { backgroundColor: C.green }]}>
        <Icon name="checkmark" size={14} color={C.white} />
      </View>
    );
  if (status === "partial")
    return (
      <View
        style={[
          box,
          { borderWidth: 2, borderColor: C.orange, overflow: "hidden" },
        ]}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            bottom: 0,
            width: 9,
            backgroundColor: C.orange,
          }}
        />
      </View>
    );
  if (status === "locked")
    return (
      <View style={[box, { backgroundColor: "#ECEEE8" }]}>
        <Icon name="lock-closed" size={12} color={C.muted} />
      </View>
    );
  return (
    <View
      style={[
        box,
        {
          borderWidth: 2,
          borderColor: status === "missed" ? "#B9C1B4" : C.green,
          borderStyle: status === "missed" ? "dashed" : "solid",
        },
      ]}
    />
  );
}

// A short, scannable work row (Todoist/Actions-style). Tapping toggles details
// in place; actions live inside the expanded area so they never compete with
// the row tap target.
export function TaskRow({
  status,
  title,
  meta,
  step,
  time,
  expanded = false,
  onPress,
  children,
  first = false,
}: {
  status: RowStatus;
  title: string;
  meta?: string;
  step?: number;
  time?: string;
  expanded?: boolean;
  onPress: () => void;
  children?: React.ReactNode;
  first?: boolean;
}) {
  const done = status === "done";
  return (
    <View
      style={{
        borderTopWidth: first ? 0 : 1,
        borderTopColor: C.line,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${step ? `STEP ${step}, ` : ""}${time ? `${time}, ` : ""}${title}, ${STATUS_TEXT[status]}${meta ? `, ${meta}` : ""}`}
        aria-expanded={children ? expanded : undefined}
        accessibilityHint={
          children
            ? expanded
              ? "세부 내용 접기"
              : "세부 내용 펼치기"
            : "미리보기 열기"
        }
        onPress={onPress}
        style={({
          pressed,
          hovered,
        }: {
          pressed: boolean;
          hovered?: boolean;
        }) => ({
          flexDirection: "row",
          alignItems: "flex-start",
          gap: SP.md,
          minHeight: 64,
          paddingVertical: SP.md,
          paddingHorizontal: SP.xs,
          borderRadius: 10,
          transitionDuration: "140ms",
          transitionProperty: "background-color",
          backgroundColor: pressed
            ? "#EEF1EA"
            : hovered
              ? "#F4F6F1"
              : "transparent",
        })}
      >
        {time ? (
          <T
            style={[
              {
                width: 46,
                fontSize: 15,
                fontWeight: "700",
                paddingTop: 1,
                color: done ? C.muted : C.ink,
              },
              tabular,
            ]}
          >
            {time}
          </T>
        ) : null}
        <View style={{ paddingTop: 1 }}>
          <StatusMark status={status} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T
            style={{
              fontSize: 15,
              lineHeight: 22,
              fontWeight: "600",
              color: done ? C.muted : C.ink,
              textDecorationLine: done ? "line-through" : "none",
            }}
          >
            {title}
          </T>
          <T style={[s.small, tabular]}>
            {[
              step ? `STEP ${String(step).padStart(2, "0")}` : "",
              STATUS_TEXT[status],
              meta,
            ]
              .filter(Boolean)
              .join(" · ")}
          </T>
        </View>
        <View style={{ paddingTop: 2 }}>
          <Icon
            name={
              children
                ? expanded
                  ? "chevron-up"
                  : "chevron-down"
                : "chevron-forward"
            }
            size={18}
            color={C.muted}
          />
        </View>
      </Pressable>
      {expanded && children ? (
        <View
          style={{
            paddingLeft: time
              ? 46 + 22 + SP.md * 2 + SP.xs
              : 22 + SP.md + SP.xs,
            paddingRight: SP.xs,
            paddingBottom: SP.lg,
            gap: SP.md,
          }}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}
