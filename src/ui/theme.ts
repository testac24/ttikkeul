import { Platform, StyleSheet } from "react-native";
export const C = {
  bg: "#F6F5F0",
  paper: "#FFFefa",
  ink: "#293A31",
  muted: "#5E685F",
  green: "#315C46",
  greenDark: "#234632",
  light: "#E8EEE4",
  line: "#E1E5DB",
  peach: "#F2DFCD",
  orange: "#A96039",
  danger: "#A23B36",
  white: "#FFFFFF",
  // tinted surfaces for card hierarchy
  sage: "#E9EFDF",
  warm: "#F4E8DA",
  warmInk: "#7A5A3E",
  grainSage: "#86A27E",
  grainPeach: "#D4AD88",
  grainEmpty: "#CBD4C3",
};
// One spacing and radius scale for every screen.
export const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };
export const R = { sm: 10, md: 14, lg: 20, pill: 999 };
export const font = Platform.select({
  web: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif',
  default: undefined,
});
export const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stack: { gap: 16 },
  card: {
    backgroundColor: C.paper,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: C.line,
    gap: 14,
  },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 2 },
  title: {
    fontSize: 26,
    lineHeight: 35,
    fontWeight: "700",
    letterSpacing: -0.8,
  },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: "700", letterSpacing: -0.5 },
  h3: { fontSize: 17, lineHeight: 25, fontWeight: "700", letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 23 },
  small: { fontSize: 13, lineHeight: 19, color: C.muted },
  caption: { fontSize: 13, lineHeight: 19, color: C.muted, fontWeight: "600" },
  input: {
    minHeight: 49,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: "#CDD5C8",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    lineHeight: 23,
    color: C.ink,
    fontFamily: font,
  },
});
