import React, { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useData } from "../src/state/AppProvider";
import {
  Badge,
  Button,
  Card,
  Columns,
  Icon,
  Notice,
  Page,
  Sheet,
  T,
} from "../src/ui/components";
import { GoalEditor } from "../src/ui/forms";
import { BackupCard } from "../src/ui/backup";
import { FinishGoalButton } from "../src/ui/goal";
import { C, styles as s } from "../src/ui/theme";

export default function Settings() {
  const { data, switchMode, clearError } = useData();
  const [goalEditor, setGoalEditor] = useState(false),
    [reset, setReset] = useState(false);
  return (
    <Page
      eyebrow="AT YOUR OWN PACE"
      title="나의 속도, 나의 설정"
      subtitle="편안한 만큼, 내 생활에 맞춰요."
    >
      <Columns
        left={
          <>
            {data.goal && (
              <Card>
                <View style={s.between}>
                  <T style={s.h3}>지금 이어가는 목표</T>
                  <Icon name="flag-outline" />
                </View>
                <T style={s.h2}>{data.goal.name}</T>
                <T style={{ color: C.muted }}>
                  {data.goal.unit} {data.goal.target}개
                  {data.goal.deadline
                    ? ` · 희망 기한 ${data.goal.deadline}`
                    : " · 정해둔 기한 없음"}
                </T>
                <Button
                  label="목표와 결과물 기준 수정"
                  onPress={() => {
                    clearError();
                    setGoalEditor(true);
                  }}
                  variant="secondary"
                />
                {!data.settings.isDemo && <FinishGoalButton />}
              </Card>
            )}
            <Card>
              <T style={s.h3}>샘플로 먼저 경험해 보세요</T>
              <T style={{ color: C.muted }}>
                7일의 관찰, 확인한 시간대, 작은 과제와 실행 기록이 준비돼
                있어요. 샘플도 같은 분석과 배정 규칙으로 작동해요.
              </T>
              <Badge peach>
                {data.settings.isDemo ? "지금은 샘플 모드" : "지금은 실제 기록"}
              </Badge>
              <Button
                label={
                  data.settings.isDemo
                    ? "샘플 나가고 내 기록으로"
                    : "샘플로 둘러보기"
                }
                icon={
                  data.settings.isDemo ? "exit-outline" : "play-circle-outline"
                }
                onPress={async () => {
                  if (await switchMode(!data.settings.isDemo))
                    router.replace("/");
                }}
              />
              {data.settings.isDemo && (
                <>
                  <Button
                    label={
                      reset ? "샘플만 처음 상태로 되돌리기" : "샘플 초기화"
                    }
                    onPress={async () => {
                      if (!reset) {
                        setReset(true);
                        return;
                      }
                      if (await switchMode(true, true)) {
                        setReset(false);
                        router.replace("/");
                      }
                    }}
                    variant="ghost"
                  />
                  {reset && (
                    <Notice>
                      지금 샘플에서 바꾼 내용은 사라져요. 실제 기록은 그대로
                      유지돼요.
                    </Notice>
                  )}
                </>
              )}
            </Card>
          </>
        }
        right={
          <>
            <Card>
              <Icon name="phone-portrait-outline" size={24} />
              <T style={s.h3}>기록은 이 기기에 남아요.</T>
              <T style={{ color: C.muted }}>
                목표, 시간 기록, 계획과 결과는 기기에 저장해요. 클라우드
                동기화나 별도 암호화 보관은 제공하지 않아요.
              </T>
              <Notice>
                기기를 바꾸거나 앱 데이터를 삭제하면 기록이 유지되지 않을 수
                있어요. 웹에서는 같은 브라우저의 같은 주소에서 기록을 이어볼 수
                있어요. 다른 기기로 옮기려면 아래 백업 파일을 사용해 주세요.
              </Notice>
              <T style={s.small}>
                기기 시간대 · {Intl.DateTimeFormat().resolvedOptions().timeZone}
                {"\n"}날짜와 시각은 현재 기기 시간대를 기준으로 보여요. 시간대가
                바뀌면 반복 시간대와 계획을 다시 확인해 주세요.
              </T>
            </Card>
            <BackupCard />
            <Card>
              <T style={s.h3}>티끌이 약속하는 작은 여유</T>
              {[
                "한 번에 목표 하나만 이어가요.",
                "확인한 시간의 최대 70%만 배정해요.",
                "쉬고 싶은 시간은 계획에 넣지 않아요.",
                "실행 시간과 실제 결과를 따로 보아요.",
              ].map((line) => (
                <View key={line} style={{ ...s.row, alignItems: "flex-start" }}>
                  <Icon name="checkmark" size={17} />
                  <T style={{ flex: 1, fontSize: 13 }}>{line}</T>
                </View>
              ))}
              <T style={{ color: C.muted, fontSize: 12, marginTop: 10 }}>
                티끌 1.1 · 백업과 복원 추가
              </T>
            </Card>
          </>
        }
      />
      {goalEditor && data.goal && (
        <Sheet
          visible
          title="나의 목표 다듬기"
          onClose={() => {
            setGoalEditor(false);
            clearError();
          }}
        >
          <GoalEditor
            existing={data.goal}
            onSaved={() => setGoalEditor(false)}
          />
        </Sheet>
      )}
    </Page>
  );
}
