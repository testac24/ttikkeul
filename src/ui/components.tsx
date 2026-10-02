import React from "react";
import {
  ActivityIndicator,
  ColorValue,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, font, styles as s } from "./theme";
import { useApp, useData } from "../state/AppProvider";
import { dateKey, prettyDate } from "../core/time";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function Icon({
  name,
  size = 20,
  color = C.green,
}: {
  name: IconName;
  size?: number;
  color?: ColorValue;
}) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}
export function T({
  children,
  style,
  ...rest
}: React.ComponentProps<typeof Text>) {
  return (
    <Text
      {...rest}
      style={[
        { color: C.ink, fontFamily: font, fontSize: 14, lineHeight: 23 },
        Platform.OS === "web"
          ? ({ wordBreak: "keep-all", overflowWrap: "anywhere" } as TextStyle)
          : undefined,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled,
  busy,
  style,
  compact = false,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const color =
    variant === "primary" ? C.white : variant === "danger" ? C.danger : C.green;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor:
            variant === "primary"
              ? C.green
              : variant === "secondary"
                ? C.light
                : "transparent",
          paddingHorizontal: compact ? 12 : 18,
          paddingVertical: compact ? 10 : 14,
          minHeight: 44,
          borderRadius: 13,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 9,
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={color} size="small" />
      ) : icon ? (
        <Icon name={icon} size={18} color={color} />
      ) : null}
      <T
        style={{
          color,
          fontWeight: "600",
          fontSize: compact ? 13 : 15,
          flexShrink: 1,
        }}
      >
        {label}
      </T>
    </Pressable>
  );
}
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      style={({ pressed }) => ({
        paddingVertical: 10,
        paddingHorizontal: 14,
        minHeight: 44,
        borderWidth: 1,
        borderColor: selected ? C.green : C.line,
        backgroundColor: selected ? C.light : C.paper,
        borderRadius: 12,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <T
        style={{
          fontSize: 13,
          fontWeight: selected ? "600" : "400",
          color: selected ? C.green : C.muted,
        }}
      >
        {selected ? "✓ " : ""}
        {label}
      </T>
    </Pressable>
  );
}
// iOS-style segmented control: equal widths, one obvious selection.
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: [V, string][];
  value: V;
  onChange: (value: V) => void;
}) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        backgroundColor: "#E7EAE2",
        borderRadius: 12,
        padding: 3,
      }}
    >
      {options.map(([v, label]) => {
        const selected = v === value;
        return (
          <Pressable
            key={v}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(v)}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected ? C.white : "transparent",
              shadowColor: "#000",
              shadowOpacity: selected ? 0.08 : 0,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
            }}
          >
            <T
              style={{
                fontSize: 14,
                fontWeight: selected ? "700" : "500",
                color: selected ? C.ink : C.muted,
              }}
            >
              {label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Badge({
  children,
  peach = false,
}: {
  children: React.ReactNode;
  peach?: boolean;
}) {
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: peach ? C.peach : C.light,
        borderRadius: 7,
        paddingVertical: 3,
        paddingHorizontal: 9,
      }}
    >
      <T
        style={{
          fontSize: 13,
          lineHeight: 18,
          color: peach ? "#815237" : C.green,
          fontWeight: "600",
        }}
      >
        {children}
      </T>
    </View>
  );
}
export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function Field({
  label,
  help,
  ...props
}: TextInputProps & { label: string; help?: string }) {
  return (
    <View style={{ gap: 7 }}>
      <T style={{ fontSize: 13, fontWeight: "600" }}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8A9389"
        {...props}
        style={[
          s.input,
          props.multiline && { minHeight: 116, textAlignVertical: "top" },
          props.style,
        ]}
      />
      {!!help && <T style={s.small}>{help}</T>}
    </View>
  );
}
export function SectionTitle({
  title,
  action,
  onPress,
}: {
  title: string;
  action?: string;
  onPress?: () => void;
}) {
  return (
    <View style={s.between}>
      <T style={s.h3}>{title}</T>
      {action && onPress && (
        <Button
          label={action}
          onPress={onPress}
          variant="ghost"
          compact
          icon="arrow-forward"
        />
      )}
    </View>
  );
}
export function Empty({
  title,
  text,
  icon = "leaf-outline",
  children,
}: {
  title: string;
  text: string;
  icon?: IconName;
  children?: React.ReactNode;
}) {
  return (
    <Card style={{ paddingVertical: 30, alignItems: "center" }}>
      <View style={{ backgroundColor: C.light, padding: 15, borderRadius: 25 }}>
        <Icon name={icon} size={27} />
      </View>
      <T style={[s.h3, { textAlign: "center" }]}>{title}</T>
      <T style={{ color: C.muted, textAlign: "center", maxWidth: 360 }}>
        {text}
      </T>
      {children}
    </Card>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <View
      accessibilityRole={error ? "alert" : undefined}
      style={{
        backgroundColor: error ? "#FAE7E3" : C.light,
        borderRadius: 13,
        padding: 14,
        flexDirection: "row",
        gap: 9,
        alignItems: "flex-start",
      }}
    >
      <Icon
        name={error ? "alert-circle-outline" : "information-circle-outline"}
        size={18}
        color={error ? C.danger : C.green}
      />
      <T
        style={{
          flex: 1,
          fontSize: 13,
          lineHeight: 21,
          color: error ? C.danger : C.green,
        }}
      >
        {children}
      </T>
    </View>
  );
}
export function Page({
  children,
  title,
  subtitle,
  action,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{
        paddingHorizontal: width < 500 ? 20 : 36,
        paddingTop: 22,
        paddingBottom: 40,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={{ width: "100%", maxWidth: 1100, alignSelf: "center", gap: 24 }}
      >
        <View
          style={[s.between, { alignItems: "flex-start", flexWrap: "wrap" }]}
        >
          <View style={{ gap: 6, flexShrink: 1 }}>
            <T accessibilityRole="header" style={s.title}>
              {title}
            </T>
            {!!subtitle && <T style={{ color: C.muted }}>{subtitle}</T>}
          </View>
          {action}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}
export function Columns({
  left,
  right,
}: {
  left: React.ReactNode;
  right: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  return (
    <View
      style={{
        flexDirection: width >= 850 ? "row" : "column",
        gap: 22,
        alignItems: "stretch",
      }}
    >
      <View style={{ flex: width >= 850 ? 1.45 : undefined, gap: 22 }}>
        {left}
      </View>
      <View style={{ flex: width >= 850 ? 1 : undefined, gap: 22 }}>
        {right}
      </View>
    </View>
  );
}
export function Sheet({
  title,
  visible,
  onClose,
  children,
  footer,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  // Primary action pinned under the scroll area so it never hides below the fold.
  footer?: React.ReactNode;
}) {
  const inset = useSafeAreaInsets();
  const { error } = useApp();
  const { width } = useWindowDimensions();
  const phone = width < 600;
  return (
    <Modal
      visible={visible}
      animationType={phone ? "slide" : "fade"}
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          backgroundColor: "#15261966",
          justifyContent: phone ? "flex-end" : "center",
          padding: phone ? 0 : 16,
          paddingTop: Math.max(inset.top, 16),
          paddingBottom: phone ? 0 : Math.max(inset.bottom, 16),
        }}
      >
        <Pressable
          accessibilityLabel="닫기"
          onPress={onClose}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            backgroundColor: C.bg,
            borderRadius: 25,
            borderBottomLeftRadius: phone ? 0 : 25,
            borderBottomRightRadius: phone ? 0 : 25,
            width: "100%",
            maxWidth: phone ? undefined : 550,
            maxHeight: phone ? "92%" : "100%",
            alignSelf: "center",
            overflow: "hidden",
            paddingBottom: phone ? inset.bottom : 0,
          }}
        >
          {phone && (
            <View
              style={{
                width: 36,
                height: 5,
                borderRadius: 3,
                backgroundColor: "#C9CFC4",
                alignSelf: "center",
                marginTop: 8,
              }}
            />
          )}
          <View
            style={{
              paddingHorizontal: 22,
              paddingTop: phone ? 8 : 16,
              paddingBottom: 12,
              ...s.between,
            }}
          >
            <T style={s.h2}>{title}</T>
            <Button
              label="닫기"
              onPress={onClose}
              icon="close"
              variant="ghost"
              compact
            />
          </View>
          <ScrollView
            contentContainerStyle={{ padding: 22, paddingTop: 8, gap: 18 }}
            keyboardShouldPersistTaps="handled"
          >
            {!!error && <Notice error>{error}</Notice>}
            {children}
          </ScrollView>
          {!!footer && (
            <View
              style={{
                paddingHorizontal: 22,
                paddingTop: 12,
                paddingBottom: 14,
                borderTopWidth: 1,
                borderTopColor: C.line,
                backgroundColor: C.bg,
                gap: 6,
              }}
            >
              {footer}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Brand({ large = false }: { large?: boolean }) {
  return (
    <View style={s.row}>
      <View style={{ width: 29, height: 29 }}>
        <View
          style={{
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: C.green,
            position: "absolute",
            left: 1,
            bottom: 1,
          }}
        />
        <View
          style={{
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: "#74936A",
            position: "absolute",
            right: 1,
            bottom: 1,
          }}
        />
        <View
          style={{
            width: 11,
            height: 11,
            borderRadius: 6,
            backgroundColor: "#CEAC8B",
            position: "absolute",
            left: 9,
            top: 0,
          }}
        />
      </View>
      <T
        style={{
          fontWeight: "800",
          fontSize: large ? 32 : 22,
          lineHeight: 37,
          letterSpacing: -1.5,
        }}
      >
        티끌
      </T>
    </View>
  );
}
export function Header({ back = false }: { back?: boolean }) {
  const { data } = useApp();
  const { width } = useWindowDimensions();
  return (
    <View
      style={{
        backgroundColor: C.bg,
        borderBottomWidth: 1,
        borderBottomColor: C.line,
        paddingHorizontal: width < 500 ? 20 : 36,
      }}
    >
      <View
        style={{
          maxWidth: 1100,
          width: "100%",
          alignSelf: "center",
          minHeight: 60,
          ...s.between,
        }}
      >
        <View style={s.row}>
          {back && (
            <Button
              label="뒤로"
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/")
              }
              variant="ghost"
              compact
              icon="arrow-back"
            />
          )}
          <Brand />
          {width > 600 && (
            <T style={{ fontSize: 13, color: C.muted, marginLeft: 8 }}>
              작은 시간, 원하는 나
            </T>
          )}
        </View>
        <View style={s.row}>
          {data?.settings.isDemo && (
            <Pressable
              onPress={() => router.push("/settings")}
              accessibilityRole="button"
              accessibilityLabel="샘플 모드. 실제 기록과 따로 저장돼요. 눌러서 샘플 나가기"
              style={{
                backgroundColor: C.peach,
                borderRadius: 999,
                paddingHorizontal: 12,
                minHeight: 32,
                justifyContent: "center",
              }}
            >
              <T style={{ color: "#815237", fontSize: 13, fontWeight: "600" }}>
                샘플 모드
              </T>
            </Pressable>
          )}
          {width > 600 && (
            <T style={{ color: C.muted, fontSize: 13 }}>
              {prettyDate(dateKey())}
            </T>
          )}
          <Pressable
            onPress={() => router.push("/settings")}
            accessibilityRole="button"
            accessibilityLabel="설정"
            style={{ padding: 12 }}
          >
            <Icon name="settings-outline" size={21} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
export function ErrorBanner() {
  const { error, clearError } = useApp();
  return error ? (
    <View
      style={{ paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg }}
    >
      <Notice error>{error}</Notice>
      <Button label="안내 닫기" onPress={clearError} variant="ghost" compact />
    </View>
  ) : null;
}
export function GoalProgress() {
  const { data } = useData();
  const total = data.outcomes.length,
    target = data.goal?.target || 1;
  return (
    <View style={{ gap: 10 }}>
      <View style={s.between}>
        <T style={{ color: C.muted, fontSize: 13 }}>
          차곡차곡 쌓인 {data.goal?.unit}
        </T>
        <T style={{ fontSize: 13, fontWeight: "700", color: C.green }}>
          {total} / {target}
        </T>
      </View>
      <View
        accessibilityLabel={`목표 결과물 ${target}개 중 ${total}개`}
        style={{ height: 7, backgroundColor: C.line, borderRadius: 8 }}
      >
        <View
          style={{
            width: `${Math.min(100, (total / target) * 100)}%`,
            height: 7,
            borderRadius: 8,
            backgroundColor: C.green,
          }}
        />
      </View>
    </View>
  );
}
export function Metric({
  value,
  label,
  unit = "분",
  style,
}: {
  value: number;
  label: string;
  unit?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 6 }, style]}>
      <T style={{ color: C.muted, fontSize: 13 }}>{label}</T>
      <T
        style={{
          fontSize: 32,
          lineHeight: 42,
          letterSpacing: -1,
          fontWeight: "700",
        }}
      >
        {Math.round(value * 10) / 10}
        <T style={{ fontSize: 13, color: C.muted }}> {unit}</T>
      </T>
    </View>
  );
}
export function GrainArt({ compact = false }: { compact?: boolean }) {
  const grains = [
    { x: 32, y: 115, r: -20, c: "#658464" },
    { x: 72, y: 104, r: 25, c: "#ABC0A0" },
    { x: 112, y: 118, r: -35, c: "#335740" },
    { x: 149, y: 98, r: 15, c: "#DEB593" },
    { x: 56, y: 65, r: -30, c: "#DBE2C9" },
    { x: 95, y: 70, r: 30, c: "#799774" },
    { x: 128, y: 48, r: -10, c: "#F2D7BD" },
    { x: 84, y: 19, r: 20, c: "#9EAF87" },
  ];
  return (
    <View
      accessible={false}
      style={{
        width: 205,
        height: compact ? 175 : 215,
        alignSelf: "center",
        transform: [{ scale: compact ? 0.85 : 1 }],
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 187,
          height: 130,
          backgroundColor: "#E3EAD7",
          borderRadius: 95,
          top: 53,
          left: 7,
        }}
      />
      {grains.map((g, i) => (
        <View
          key={i}
          style={{
            position: "absolute",
            width: 38,
            height: 46,
            borderRadius: 19,
            backgroundColor: g.c,
            left: g.x,
            top: g.y,
            transform: [{ rotate: `${g.r}deg` }],
          }}
        />
      ))}
      <View
        style={{
          position: "absolute",
          bottom: 22,
          left: 9,
          width: 188,
          height: 32,
          borderRadius: 100,
          borderBottomWidth: 2,
          borderColor: "#9FAF91",
        }}
      />
    </View>
  );
}
export function Label({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <T style={[{ fontWeight: "600", fontSize: 13, marginBottom: 8 }, style]}>
      {children}
    </T>
  );
}
