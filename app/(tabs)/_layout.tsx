import React from "react";
import { Redirect, Tabs } from "expo-router";
import { useData } from "../../src/state/AppProvider";
import { Icon, WIDE_NAV } from "../../src/ui/components";
import { C } from "../../src/ui/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useWindowDimensions } from "react-native";
export default function TabLayout() {
  const { data } = useData();
  const insets = useSafeAreaInsets();
  // Wide screens navigate from the header instead.
  const wide = useWindowDimensions().width >= WIDE_NAV;
  if (!data.goal) return <Redirect href="/welcome" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.green,
        tabBarInactiveTintColor: C.muted,
        tabBarStyle: {
          display: wide ? "none" : "flex",
          backgroundColor: C.paper,
          borderTopColor: C.line,
          height: 65 + Math.max(13, insets.bottom),
          paddingTop: 9,
          paddingBottom: Math.max(13, insets.bottom),
        },
        tabBarItemStyle: { minHeight: 52 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600", marginTop: 4 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "오늘",
          tabBarAccessibilityLabel: "오늘",
          tabBarIcon: ({ color }) => (
            <Icon name="sunny-outline" color={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="records"
        options={{
          title: "기록",
          tabBarAccessibilityLabel: "기록",
          tabBarIcon: ({ color }) => (
            <Icon name="albums-outline" color={color} size={22} />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: "계획",
          tabBarAccessibilityLabel: "계획",
          tabBarIcon: ({ color }) => (
            <Icon name="grid-outline" color={color} size={21} />
          ),
        }}
      />
      <Tabs.Screen
        name="growth"
        options={{
          title: "성장",
          tabBarAccessibilityLabel: "성장",
          tabBarIcon: ({ color }) => (
            <Icon name="leaf-outline" color={color} size={22} />
          ),
        }}
      />
    </Tabs>
  );
}
