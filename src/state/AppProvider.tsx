import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, Platform } from "react-native";
import { AppData, emptyData } from "../core/types";
import { loadData, persistData, STORAGE_KEYS } from "../core/storage";
import { makeDemo } from "../core/demo";
import { pause, restoreSession } from "../core/execution";

type Transform = (data: AppData) => AppData;
interface Store {
  data: AppData | null;
  loading: boolean;
  error: string | null;
  update(fn: Transform): Promise<boolean>;
  switchMode(demo: boolean, reset?: boolean): Promise<boolean>;
  restoreBackup(backup: AppData): Promise<boolean>;
  reload(): void;
  clearError(): void;
}
const Context = createContext<Store | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState<string | null>(null);
  const current = useRef<AppData | null>(null),
    queue = useRef(Promise.resolve());
  const enqueue = useCallback(
    (work: () => Promise<boolean>): Promise<boolean> => {
      const job = queue.current.then(work, work);
      queue.current = job.then(
        () => {},
        () => {},
      );
      return job;
    },
    [],
  );
  const commit = useCallback(async (next: AppData) => {
    await persistData(AsyncStorage, next);
    current.current = next;
    setData(next);
    setError(null);
  }, []);
  const update = useCallback(
    (fn: Transform) =>
      enqueue(async () => {
        try {
          if (!current.current) throw new Error("기록을 먼저 불러와 주세요.");
          const next = fn(current.current);
          if (next !== current.current)
            await commit({ ...next, revision: current.current.revision + 1 });
          return true;
        } catch (e) {
          setError(
            e instanceof Error
              ? e.message
              : "저장 중 문제가 생겼어요. 다시 시도해 주세요.",
          );
          return false;
        }
      }),
    [enqueue, commit],
  );
  const switchMode = useCallback(
    (demo: boolean, reset = false) =>
      enqueue(async () => {
        setLoading(true);
        try {
          let next =
            reset && demo
              ? makeDemo()
              : ((await loadData(AsyncStorage, demo ? "demo" : "real")) ??
                (demo ? makeDemo() : emptyData()));
          next = {
            ...next,
            sessions: next.sessions.map((s) => restoreSession(s)),
            settings: {
              ...next.settings,
              timezone:
                Intl.DateTimeFormat().resolvedOptions().timeZone ||
                next.settings.timezone,
            },
          };
          await persistData(AsyncStorage, next);
          await AsyncStorage.setItem(STORAGE_KEYS.mode, demo ? "demo" : "real");
          current.current = next;
          setData(next);
          setError(null);
          return true;
        } catch (e) {
          setError(
            e instanceof Error
              ? e.message
              : "기록을 불러오지 못했어요. 원본은 그대로 보관돼요.",
          );
          return false;
        } finally {
          setLoading(false);
        }
      }),
    [enqueue],
  );
  const restoreBackup = useCallback(
    (backup: AppData) =>
      enqueue(async () => {
        try {
          if (backup.settings.isDemo)
            throw new Error("샘플 기록은 불러올 수 없어요.");
          const next = {
            ...backup,
            sessions: backup.sessions.map((s) => restoreSession(s)),
          };
          await persistData(AsyncStorage, next);
          await AsyncStorage.setItem(STORAGE_KEYS.mode, "real");
          current.current = next;
          setData(next);
          setError(null);
          return true;
        } catch (e) {
          setError(
            e instanceof Error
              ? e.message
              : "백업을 불러오지 못했어요. 지금 기록은 그대로예요.",
          );
          return false;
        }
      }),
    [enqueue],
  );
  const reload = useCallback(() => {
    void (async () => {
      try {
        const mode = await AsyncStorage.getItem(STORAGE_KEYS.mode);
        await switchMode(mode === "demo");
      } catch {
        setError("기기 저장소를 열지 못했어요. 다시 불러와 주세요.");
        setLoading(false);
      }
    })();
  }, [switchMode]);
  useEffect(() => {
    reload();
  }, [reload]);
  useEffect(() => {
    const stopForBackground = () => {
      const now = Date.now();
      void update((d) =>
        d.sessions.some((s) => s.state === "running")
          ? { ...d, sessions: d.sessions.map((s) => pause(s, now, true)) }
          : d,
      );
    };
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") stopForBackground();
    });
    const visibility = () => {
      if (typeof document !== "undefined" && document.hidden)
        stopForBackground();
    };
    if (Platform.OS === "web")
      document.addEventListener("visibilitychange", visibility);
    return () => {
      subscription.remove();
      if (Platform.OS === "web")
        document.removeEventListener("visibilitychange", visibility);
    };
  }, [update]);
  return (
    <Context.Provider
      value={{
        data,
        loading,
        error,
        update,
        switchMode,
        restoreBackup,
        reload,
        clearError: () => setError(null),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error("AppProvider is required");
  return context;
}
export function useData() {
  const store = useApp();
  return { ...store, data: store.data! };
}
