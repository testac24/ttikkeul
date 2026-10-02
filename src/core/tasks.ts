import { Goal, MicroTask } from "./types";

// Curated beginner content, deliberately finite. No generated translations or remote AI.
export const EXPRESSIONS = [
  [
    "I’m looking for …",
    "…을 찾고 있어요.",
    "I’m looking for a quiet café.",
    "조용한 카페를 찾고 있어요.",
  ],
  [
    "Could I have …?",
    "…을 받을 수 있을까요?",
    "Could I have a glass of water?",
    "물 한 잔 주실 수 있나요?",
  ],
  [
    "I’d like to …",
    "…하고 싶어요.",
    "I’d like to take a walk.",
    "산책하고 싶어요.",
  ],
  [
    "How about …?",
    "…은 어때요?",
    "How about lunch at twelve?",
    "열두 시에 점심 어때요?",
  ],
  [
    "I’m on my way.",
    "가는 중이에요.",
    "I’m on my way to the station.",
    "역으로 가는 중이에요.",
  ],
  [
    "Let me check.",
    "확인해 볼게요.",
    "Let me check my calendar.",
    "일정을 확인해 볼게요.",
  ],
  [
    "That sounds good.",
    "좋아요.",
    "A walk after lunch? That sounds good.",
    "점심 후 산책이요? 좋아요.",
  ],
  [
    "I need a little more time.",
    "시간이 조금 더 필요해요.",
    "I need a little more time to finish this.",
    "이것을 끝내려면 시간이 조금 더 필요해요.",
  ],
  [
    "Can you help me …?",
    "…하는 것을 도와줄 수 있나요?",
    "Can you help me find this book?",
    "이 책 찾는 것을 도와줄 수 있나요?",
  ],
  [
    "I usually …",
    "저는 보통 …해요.",
    "I usually read on the train.",
    "저는 보통 기차에서 책을 읽어요.",
  ],
  [
    "I’m interested in …",
    "…에 관심이 있어요.",
    "I’m interested in photography.",
    "사진에 관심이 있어요.",
  ],
  [
    "Do you mind if I …?",
    "제가 …해도 괜찮을까요?",
    "Do you mind if I open the window?",
    "창문을 열어도 괜찮을까요?",
  ],
  [
    "It takes about …",
    "대략 … 정도 걸려요.",
    "It takes about ten minutes.",
    "대략 10분 정도 걸려요.",
  ],
  [
    "I’m not sure.",
    "확실하지 않아요.",
    "I’m not sure about the time.",
    "시간이 확실하지 않아요.",
  ],
  [
    "Thanks for …",
    "…해 주셔서 고마워요.",
    "Thanks for waiting.",
    "기다려 줘서 고마워요.",
  ],
  ["I’ll …", "…할게요.", "I’ll send you the address.", "주소를 보내 줄게요."],
  [
    "Would you like …?",
    "…하시겠어요?",
    "Would you like some tea?",
    "차 좀 드시겠어요?",
  ],
  [
    "I used to …",
    "예전에는 …하곤 했어요.",
    "I used to walk to school.",
    "예전에는 걸어서 학교에 다녔어요.",
  ],
  [
    "I’m going to …",
    "…할 예정이에요.",
    "I’m going to cook tonight.",
    "오늘 저녁에 요리할 예정이에요.",
  ],
  ["See you …", "…에 만나요.", "See you next week.", "다음 주에 만나요."],
];

export const GOAL_DEFAULTS = {
  english: {
    name: "일상 영어를 내 문장으로",
    unit: "내 문장",
    target: 20,
    max: 20,
  },
  reading: {
    name: "책 한 권, 내 생각 열 개",
    unit: "독서 메모",
    target: 10,
    max: 50,
  },
  writing: { name: "나를 담은 짧은 글", unit: "완성한 글", target: 4, max: 20 },
  custom: { name: "", unit: "결과물", target: 1, max: 100 },
};
export function generateTasks(goal: Goal): MicroTask[] {
  if (goal.type === "custom") return [];
  const result: MicroTask[] = [];
  function task(
    unit: number,
    step: number,
    title: string,
    instructions: string,
    minutes: number,
    criterion: string,
    format: "check" | "text",
    output = false,
    content?: string,
  ) {
    const id = `${goal.id}_${unit}_${step}`;
    const previous = result.at(-1);
    result.push({
      id,
      goalId: goal.id,
      title,
      instructions,
      minutes,
      setupMinutes: 1,
      criterion,
      actions: format === "text" ? ["screen", "type"] : ["screen"],
      focus: format === "text" ? 1 : 0,
      prerequisites: previous ? [previous.id] : [],
      format,
      outputKey: output ? `${goal.id}_output_${unit}` : undefined,
      status: "pending",
      draft: "",
      content,
    });
  }
  for (
    let i = 0;
    i < Math.min(goal.target, GOAL_DEFAULTS[goal.type].max);
    i++
  ) {
    if (goal.type === "english") {
      const [expression, meaning, example, translation] = EXPRESSIONS[i];
      const content = `${expression}\n${meaning}\n\n${example}\n${translation}`;
      task(
        i,
        0,
        `표현 만나기 · ${expression}`,
        "표현과 뜻을 천천히 읽고, 언제 쓸 수 있을지 한 장면을 떠올려 보세요.",
        3,
        "표현의 뜻을 확인하고 사용할 장면을 떠올렸어요.",
        "check",
        false,
        content,
      );
      task(
        i,
        1,
        `예문 속 바꿀 말 찾기 · ${expression}`,
        "예문을 읽고 내 일상에 맞게 바꿀 단어나 부분 하나를 골라 적어 보세요.",
        3,
        "바꿔 쓸 단어나 상황을 하나 적었어요.",
        "text",
        false,
        content,
      );
      task(
        i,
        2,
        `내 일상으로 한 문장 · ${expression}`,
        "앞서 고른 말로 내 상황에 맞는 영어 문장 하나를 만들어 보세요. 완벽하지 않아도 괜찮아요.",
        5,
        "이 표현을 사용한 내 문장 하나를 남겼어요.",
        "text",
        true,
        content,
      );
      task(
        i,
        3,
        `다시 보기 · ${expression}`,
        "표현을 가리고 뜻을 떠올린 뒤, 아래 예문과 내가 남긴 문장을 다시 읽어 보세요.",
        3,
        "표현과 내가 쓴 문장을 한 번 복습했어요.",
        "check",
        false,
        content,
      );
    } else if (goal.type === "reading") {
      task(
        i,
        0,
        `내 책 읽기 · ${i + 1}번째 조각`,
        `『${goal.material || "내가 고른 책"}』의 이어 읽을 부분을 펴세요. 10분 동안 읽을 수 있는 만큼만 읽어요.`,
        10,
        "내 책의 한 부분을 직접 읽었어요.",
        "check",
      );
      task(
        i,
        1,
        `기억할 부분 고르기 · ${i + 1}번째 조각`,
        "방금 읽은 부분에서 기억하고 싶은 대목 하나를 골라 페이지 번호와 선택한 이유를 짧게 적어 주세요.",
        3,
        "페이지와 기억하고 싶은 이유를 남겼어요.",
        "text",
      );
      task(
        i,
        2,
        `내 말로 핵심 한 줄 · ${i + 1}번째 조각`,
        "선택한 대목이 나에게 어떤 뜻이었는지 내 말로 한 줄 적어 주세요. 책 본문을 길게 옮기지 않아도 돼요.",
        5,
        "직접 읽은 내용을 바탕으로 내 생각 한 줄을 남겼어요.",
        "text",
        true,
      );
    } else {
      task(
        i,
        0,
        `글감 세 가지 · ${i + 1}번째 글`,
        "오늘 기억나는 장면, 마음에 남은 말, 요즘 자주 하는 생각을 각각 한 줄씩 적어 보세요.",
        3,
        "서로 다른 글감 세 가지를 적었어요.",
        "text",
      );
      task(
        i,
        1,
        `주제 하나 고르기 · ${i + 1}번째 글`,
        "앞서 적은 글감 중 하나를 고르고, 그 이야기를 남기고 싶은 이유를 한 줄 써 보세요.",
        3,
        "글의 주제와 쓰고 싶은 이유를 정했어요.",
        "text",
      );
      task(
        i,
        2,
        `세 줄 개요 · ${i + 1}번째 글`,
        "시작할 장면, 가장 전하고 싶은 생각, 마지막에 남길 말을 한 줄씩 적어 보세요.",
        5,
        "시작·중간·끝의 개요 세 줄을 적었어요.",
        "text",
      );
      task(
        i,
        3,
        `짧은 초안 · ${i + 1}번째 글`,
        "개요를 따라 3~5문장으로 짧은 초안을 써 보세요. 지금은 문장 사이의 연결만 생각해도 충분해요.",
        10,
        "처음과 끝이 있는 초안 3~5문장을 적었어요.",
        "text",
      );
      task(
        i,
        4,
        `다듬고 완성하기 · ${i + 1}번째 글`,
        "앞선 초안을 입력란에 옮기고 어색한 문장 하나를 고쳐 보세요. 제목을 붙여 완성한 글 전체를 남겨 주세요.",
        5,
        "제목과 다듬은 글 전체를 남기고 완성으로 정했어요.",
        "text",
        true,
      );
    }
  }
  if (goal.type === "english") {
    // Listening uses the user's own podcast or video, like reading uses their own
    // book, so listen-only moments (walking, crowded commute) can be matched too.
    const source = goal.material?.trim()
      ? `(${goal.material.trim()})`
      : "(팟캐스트·영상 등)";
    for (let i = 0; i < Math.min(goal.target, GOAL_DEFAULTS.english.max); i++) {
      const minutes = i % 2 ? 10 : 5;
      result.push({
        id: `${goal.id}_listen_${i}`,
        goalId: goal.id,
        title: `영어 듣기 · ${i + 1}번째 (${minutes}분)`,
        instructions: `내가 고른 영어 자료${source}를 ${minutes}분 들어요. 다 알아듣지 않아도 괜찮아요. 귀에 남은 표현이 있으면 기억해 두세요.`,
        minutes,
        setupMinutes: 1,
        criterion: `영어 자료를 ${minutes}분 동안 직접 들었어요.`,
        actions: ["listen"],
        focus: 0,
        prerequisites: [],
        format: "check",
        status: "pending",
        draft: "",
      });
    }
  }
  return result;
}
