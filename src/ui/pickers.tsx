import React, { useState } from "react";
import { Platform, Pressable, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Button, Icon, T } from "./components";
import { C, font, styles as s } from "./theme";

// Same string contract as the old text fields ("YYYY-MM-DD" / "HH:mm"),
// so validation and storage stay unchanged. Web uses the browser's native
// picker (the phone's wheel on mobile browsers); native uses the OS picker.
type Mode = "date" | "time";
const pad = (n: number) => String(n).padStart(2, "0");
function toDate(mode: Mode, value: string) {
  const d = new Date();
  if (mode === "date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, day] = value.split("-").map(Number);
    return new Date(y, m - 1, day);
  }
  if (mode === "time" && /^\d{2}:\d{2}$/.test(value)) {
    const [h, m] = value.split(":").map(Number);
    d.setHours(h, m, 0, 0);
  }
  return d;
}
function format(mode: Mode, d: Date) {
  return mode === "date"
    ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function pretty(mode: Mode, value: string) {
  if (!value) return "";
  if (mode === "time") {
    const [h, m] = value.split(":").map(Number);
    return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${pad(m)}`;
  }
  const d = toDate("date", value);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]})`;
}

function PickerField({
  mode,
  label,
  value,
  onChange,
  min,
  max,
  help,
  optional = false,
}: {
  mode: Mode;
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  help?: string;
  optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const header = <T style={{ fontSize: 13, fontWeight: "600" }}>{label}</T>;
  const footer = (
    <>
      {optional && !!value && (
        <Button
          label="선택 지우기"
          compact
          variant="ghost"
          onPress={() => onChange("")}
        />
      )}
      {!!help && <T style={s.small}>{help}</T>}
    </>
  );
  if (Platform.OS === "web")
    return (
      <View style={{ gap: 7 }}>
        {header}
        {React.createElement("input", {
          type: mode,
          value,
          min,
          max,
          "aria-label": label,
          onChange: (e: { target: { value: string } }) =>
            onChange(e.target.value),
          style: {
            minHeight: 49,
            boxSizing: "border-box",
            width: "100%",
            backgroundColor: C.white,
            border: "1px solid #CDD5C8",
            borderRadius: 12,
            padding: "12px 10px",
            fontSize: 16,
            color: value ? C.ink : "#8A9389",
            fontFamily: font,
            appearance: "none",
            WebkitAppearance: "none",
          },
        })}
        {footer}
      </View>
    );
  const bound = (v?: string) => (v ? toDate(mode, v) : undefined);
  return (
    <View style={{ gap: 7 }}>
      {header}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} ${pretty(mode, value) || "선택 안 함"}`}
        onPress={() => setOpen(!open)}
        style={[s.input, { ...s.between, flexDirection: "row" }]}
      >
        <T style={{ color: value ? C.ink : "#8A9389" }}>
          {pretty(mode, value) || "눌러서 선택"}
        </T>
        <Icon
          name={mode === "date" ? "calendar-outline" : "time-outline"}
          size={18}
        />
      </Pressable>
      {open && (
        <DateTimePicker
          value={toDate(mode, value)}
          mode={mode}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          locale="ko-KR"
          minimumDate={bound(min)}
          maximumDate={bound(max)}
          onChange={(event, date) => {
            if (Platform.OS !== "ios") setOpen(false);
            if (event.type === "set" && date) onChange(format(mode, date));
          }}
        />
      )}
      {open && Platform.OS === "ios" && (
        <Button label="선택 완료" compact onPress={() => setOpen(false)} />
      )}
      {footer}
    </View>
  );
}

export const DateField = (
  props: Omit<React.ComponentProps<typeof PickerField>, "mode">,
) => <PickerField mode="date" {...props} />;
export const TimeField = (
  props: Omit<React.ComponentProps<typeof PickerField>, "mode">,
) => <PickerField mode="time" {...props} />;
