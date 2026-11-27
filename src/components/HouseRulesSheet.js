// ── HouseRulesSheet ───────────────────────────────────────────────────────────
// Set-once diet rules. Every spin honours them as a hard limit; the server only
// draws recipes verified to fit (rules + AI agree, or a person decided).

import React from "react";
import { Modal, View, Text, Pressable, StyleSheet, Switch } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, tealAlpha } from "../constants/colors";
import { houseRulesLine, normalizeRules, CLOCK_TERM } from "../lib/terms";
import { bottomInset } from "../lib/navInset";
import RulesToggles from "./RulesToggles";

export default function HouseRulesSheet({
  visible,
  rules,
  onChange,
  clock = true,
  onClockChange = () => {},
  onClose,
}) {
  const insets = useSafeAreaInsets();
  const line =
    !clock && !normalizeRules(rules).length ? CLOCK_TERM.ribbing : houseRulesLine(rules);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close house rules" />
      <View style={[styles.sheet, { paddingBottom: bottomInset(insets) + 12 }]}>
        <View style={styles.handle} />
        <Text style={styles.kicker}>HOUSE RULES</Text>
        <Text style={styles.title}>Set the terms once.</Text>
        <Text style={styles.line}>{line}</Text>

        <RulesToggles rules={rules} onChange={onChange} />

        <Text style={styles.footnote}>
          Only recipes we've checked make the cut, so the pool is smaller but honest.
        </Text>

        {/* Not a diet rule, so it sits apart: whether the hour gets a say. */}
        <View style={styles.clockRow}>
          <View style={styles.clockText}>
            <Text style={styles.rowLabel}>🕰️  {CLOCK_TERM.label}</Text>
            <Text style={styles.clockHint}>{clock ? CLOCK_TERM.on : CLOCK_TERM.off}</Text>
          </View>
          <Switch
            value={clock}
            onValueChange={onClockChange}
            trackColor={{ false: tealAlpha(0.15), true: colors.primary }}
            thumbColor={colors.white}
            accessibilityLabel={CLOCK_TERM.label}
          />
        </View>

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
  clockRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: tealAlpha(0.04),
  },
  clockText: { flex: 1 },
  clockHint: { color: colors.textMid, fontSize: 12.5, marginTop: 3, lineHeight: 17 },
  footnote: { color: colors.textLight, fontSize: 12, marginTop: 12, lineHeight: 17 },
  done: { marginTop: 16, minHeight: 50, borderRadius: 16, backgroundColor: colors.teal, alignItems: "center", justifyContent: "center" },
  doneText: { color: colors.white, fontSize: 16, fontWeight: "800" },
});
