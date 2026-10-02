import React from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AppProvider, useApp } from "../src/state/AppProvider";
import { Button, ErrorBanner, Header, Notice, T } from "../src/ui/components";
import { C } from "../src/ui/theme";

function Navigation() {
  const { data, loading, error, reload } = useApp();
  const segments = useSegments();
  if (!data)
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
          padding: 30,
        }}
      >
        {loading ? (
          <>
            <ActivityIndicator color={C.green} />
            <T>작은 시간들을 불러오고 있어요.</T>
          </>
        ) : (
          <>
            <Notice error>{error || "기록을 불러오지 못했어요."}</Notice>
            <Button label="다시 불러오기" onPress={reload} />
          </>
        )}
      </View>
    );
  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={{ flex: 1, backgroundColor: C.bg }}
    >
      <StatusBar style="dark" />
      <Header back={segments[0] !== "(tabs)" && segments[0] !== "welcome"} />
      <ErrorBanner />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
          animation: "fade",
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="task/[id]" />
        <Stack.Screen name="session" />
      </Stack>
    </SafeAreaView>
  );
}
export default function Layout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <Navigation />
      </AppProvider>
    </SafeAreaProvider>
  );
}
