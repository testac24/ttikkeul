import { router } from "expo-router";
import { Button, Empty, Page } from "../src/ui/components";
export default function NotFound() {
  return (
    <Page title="다시, 작은 시작으로">
      <Empty
        title="이 화면을 찾을 수 없어요"
        text="오늘 화면에서 이어가 볼까요?"
      >
        <Button label="오늘로 돌아가기" onPress={() => router.replace("/")} />
      </Empty>
    </Page>
  );
}
