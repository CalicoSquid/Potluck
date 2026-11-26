// ── HouseRulesSheet ───────────────────────────────────────────────────────────
// Set-once diet rules. Every spin honours them as a hard limit; the server only
// draws recipes verified to fit (rules + AI agree, or a person decided).

import React from "react";
import { Modal, View, Text, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, tealAlpha } from "../constants/colors";
import { HOUSE_RULES_LINES, normalizeRules } from "../lib/terms";
import RulesToggles from "./RulesToggles";

export default function HouseRulesSheet({ visible, rules, onChange, onClose }) {
  const insets = useSafeAreaInsets();
  const active = new Set(normalizeRules(rules));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close house rules" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        <View style={styles.handle} />
        <Text style={styles.kicker}>HOUSE RULES</Text>
        <Text style={styles.title}>Set the terms once.</Text>
        <Text style={styles.line}>{active.size ? HOUSE_RULES_LINES.some : HOUSE_RULES_LINES.none}</Text>

        <RulesToggles rules={rules} onChange={onChange} />

        <Text style={styles.footnote}>
          Only dinners we've checked make the cut, so the pool is smaller but honest.
        </Text>

        <Pressable onPress={onClose} style={({ pressed }) => [styles.done, pressed && { opacity: 0.85 }]} accessibilityRole="button">
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  handle: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: tealAlpha(0.15), marginBottom: 16 },
  kicker: { color: colors.primary, fontSize: 11, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: colors.teal, fontSize: 22, fontWeight: "800", marginTop: 4 },
  line: { color: colors.textMid, fontSize: 14, fontStyle: "italic", marginTop: 4, marginBottom: 10 },
  rowItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowLabel: { color: colors.teal, fontSize: 16, fontWeight: "600" },
  rowHint: { color: colors.textLight, fontSize: 12, fontWeight: "500" },
  footnote: { color: colors.textLight, fontSize: 12, marginTop: 12, lineHeight: 17 },
  done: { marginTop: 16, minHeight: 50, borderRadius: 16, backgroundColor: colors.teal, alignItems: "center", justifyContent: "center" },
  doneText: { color: colors.white, fontSize: 16, fontWeight: "800" },
});
