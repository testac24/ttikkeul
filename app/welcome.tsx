import React, { useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Redirect, router } from "expo-router";
import { useData } from "../src/state/AppProvider";
import { Badge, Button, Card, GrainArt, Icon, T } from "../src/ui/components";
import { GoalEditor } from "../src/ui/forms";
import { C, styles as s } from "../src/ui/theme";

export default function Welcome() {
  const { data, switchMode } = useData();
  const returning = !!data.archivedGoals?.length;
  const [step, setStep] = useState(returning);
  const { width } = useWindowDimensions();
  if (data.goal) return <Redirect href="/" />;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ padding: 24, paddingBottom: 60, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        style={{
          width: "100%",
          maxWidth: step ? 540 : 960,
          alignSelf: "center",
          flex: 1,
          justifyContent: "center",
          paddingVertical: width > 800 ? 36 : 5,
        }}
      >
        {step ? (
          <View style={{ gap: 23 }}>
            <View>
              <Badge>
                {returning ? "다음 작은 시작" : "첫 번째 작은 시작"}
              </Badge>
              <T style={[s.title, { marginTop: 14 }]}>
                {returning
                  ? "이번에는 무엇을\n쌓아볼까요?"
                  : "시간보다 먼저,\n원하는 나를 떠올려요."}
              </T>
              <T style={{ color: C.muted, marginTop: 10 }}>
                완료했을 때 무엇이 남을지 정해볼까요?
              </T>
            </View>
            <GoalEditor onSaved={() => router.replace("/")} />
            <Button
              label="처음으로"
              variant="ghost"
              onPress={() => setStep(false)}
            />
          </View>
        ) : (
          <View
            style={{
              flexDirection: width > 800 ? "row" : "column",
              gap: width > 800 ? 70 : 28,
              alignItems: "center",
            }}
          >
            <View style={{ flex: 1, width: "100%", gap: 22 }}>
              <Badge>SMALL MOMENTS, MEANINGFUL DAYS</Badge>
              <T
                style={{
                  fontSize: width > 800 ? 42 : 32,
                  lineHeight: width > 800 ? 59 : 46,
                  fontWeight: "700",
                  letterSpacing: -1.8,
                }}
              >
                없던 시간을 만들지{"\n"}않아도 괜찮아요.
              </T>
              <T style={{ fontSize: 16, lineHeight: 28, color: C.muted }}>
                흘러가는 자투리 시간을 모아,{"\n"}내가 원했던 일을 조금씩 이루는
                일상.{"\n"}이미 있는 작은 시간부터 찾아볼까요?
              </T>
              <View style={{ gap: 8, marginTop: 8 }}>
                <Button
                  label="나의 작은 목표 시작하기"
                  onPress={() => setStep(true)}
                  icon="arrow-forward"
                />
                <Button
                  label="샘플로 둘러보기"
                  variant="ghost"
                  onPress={async () => {
                    if (await switchMode(true)) router.replace("/");
                  }}
                  icon="play-circle-outline"
                />
              </View>
              <T style={{ color: C.muted, fontSize: 12 }}>
                가입 없이 시작해요. 기록은 이 기기에 저장돼요.
              </T>
            </View>
            <Card
              style={{
                flex: 1,
                width: "100%",
                padding: width > 800 ? 34 : 24,
                backgroundColor: "#EDEFE4",
                borderColor: "#E0E5D7",
                gap: 20,
              }}
            >
              <GrainArt />
              <T style={[s.h2, { textAlign: "center" }]}>
                아주 작은 시작도,{"\n"}쌓이면 나의 것이 되니까.
              </T>
              <View style={s.divider} />
              {[
                ["01", "내가 원하는 목표 하나"],
                ["02", "7일 동안 작은 시간 발견"],
                ["03", "내 시간에 맞는 행동 하나"],
              ].map(([n, label]) => (
                <View key={n} style={s.row}>
                  <T
                    style={{
                      color: "#829376",
                      fontSize: 12,
                      fontWeight: "700",
                      width: 24,
                    }}
                  >
                    {n}
                  </T>
                  <T style={{ fontSize: 13 }}>{label}</T>
                </View>
              ))}
              <View style={{ ...s.row, marginTop: 7 }}>
                <Icon name="leaf-outline" size={16} />
                <T style={{ fontSize: 12, color: C.muted }}>
                  쉬고 싶은 시간은 그대로 남겨두어요.
                </T>
              </View>
            </Card>
          </View>
        )}
      </View>
    </ScrollView>
  );
}
