import React, { useState } from "react";
import { Platform, Share, View } from "react-native";
import { router } from "expo-router";
import { useData } from "../state/AppProvider";
import { AppData } from "../core/types";
import { BackupSummary, decodeBackup, encodeBackup } from "../core/storage";
import { dateKey, prettyDate, timeLabel } from "../core/time";
import { Button, Card, Field, Icon, Notice, Sheet, T } from "./components";
import { C, styles as s } from "./theme";

function pickWebFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      file.text().then(resolve, () => resolve(null));
    };
    input.click();
  });
}

export function BackupCard() {
  const { data } = useData();
  const [message, setMessage] = useState<string | null>(null),
    [importing, setImporting] = useState(false);
  if (data.settings.isDemo) return null;
  const exportBackup = async () => {
    setMessage(null);
    try {
      const raw = encodeBackup(data);
      if (Platform.OS === "web") {
        const url = URL.createObjectURL(
          new Blob([raw], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = `ttikkeul-backup-${dateKey(Date.now())}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage("백업 파일을 내려받았어요. 안전한 곳에 보관해 주세요.");
      } else {
        await Share.share({ message: raw, title: "티끌 백업" });
      }
    } catch (e) {
      setMessage(
        e instanceof Error
          ? e.message
          : "백업을 만들지 못했어요. 다시 시도해 주세요.",
      );
    }
  };
  return (
    <Card>
      <Icon name="archive-outline" size={24} />
      <T style={s.h3}>내 기록을 파일로 보관해요.</T>
      <T style={{ color: C.muted }}>
        기기를 바꾸거나 브라우저 저장소를 지우기 전에 백업 파일을 내려받아
        두세요. 파일은 내 기기에만 저장되고 어디로도 전송되지 않아요.
      </T>
      <Button
        label={Platform.OS === "web" ? "백업 파일 내려받기" : "백업 내보내기"}
        icon="download-outline"
        onPress={exportBackup}
        variant="secondary"
      />
      <Button
        label="백업에서 불러오기"
        icon="push-outline"
        onPress={() => {
          setMessage(null);
          setImporting(true);
        }}
        variant="ghost"
      />
      {!!message && <Notice>{message}</Notice>}
      {importing && <ImportSheet onClose={() => setImporting(false)} />}
    </Card>
  );
}

function ImportSheet({ onClose }: { onClose: () => void }) {
  const { data, restoreBackup } = useData();
  const [raw, setRaw] = useState(""),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false);
  let parsed: { data: AppData; summary: BackupSummary } | null = null,
    problem: string | null = null;
  if (raw.trim()) {
    try {
      parsed = decodeBackup(raw);
    } catch (e) {
      problem = e instanceof Error ? e.message : "백업을 읽을 수 없어요.";
    }
  }
  const sum = parsed?.summary;
  return (
    <Sheet visible title="백업에서 불러오기" onClose={onClose}>
      {Platform.OS === "web" && (
        <Button
          label="백업 파일 선택"
          icon="document-outline"
          variant="secondary"
          onPress={async () => {
            const text = await pickWebFile();
            if (text !== null) {
              setRaw(text);
              setConfirm(false);
            }
          }}
        />
      )}
      <Field
        label={
          Platform.OS === "web"
            ? "또는 백업 내용 붙여넣기"
            : "백업 내용 붙여넣기"
        }
        value={raw}
        onChangeText={(v) => {
          setRaw(v);
          setConfirm(false);
        }}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        placeholder='{"format":"ttikkeul-backup", …}'
      />
      {!!problem && <Notice error>{problem}</Notice>}
      {sum && (
        <View style={{ gap: 6 }}>
          <T style={s.h3}>이 백업에 담긴 기록</T>
          <T style={{ color: C.muted }}>
            {prettyDate(dateKey(sum.exportedAt), false)}{" "}
            {timeLabel(sum.exportedAt)}에 내보냄
            {"\n"}목표 · {sum.goalName ?? "아직 없음"}
            {"\n"}시간 기록 {sum.records}개 · 결과물 {sum.outcomes}개
          </T>
          <Notice>
            지금 이 기기의 내 기록(시간 기록 {data.records.length}개 · 결과물{" "}
            {data.outcomes.length}개)은 백업 내용으로 바뀌어요. 필요하면 먼저
            지금 기록을 내려받아 두세요. 샘플 기록은 영향받지 않아요.
          </Notice>
          <Button
            label={confirm ? "네, 이 백업으로 바꿀게요" : "이 백업 불러오기"}
            variant={confirm ? "danger" : "primary"}
            busy={busy}
            onPress={async () => {
              if (!confirm) {
                setConfirm(true);
                return;
              }
              setBusy(true);
              const ok = await restoreBackup(parsed!.data);
              setBusy(false);
              if (ok) {
                onClose();
                router.replace("/");
              }
            }}
          />
        </View>
      )}
    </Sheet>
  );
}
