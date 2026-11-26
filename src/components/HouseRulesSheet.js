// ── HouseRulesSheet ───────────────────────────────────────────────────────────
// Set-once diet rules. Every spin honours them as a hard limit; the server only
// draws recipes verified to fit (rules + AI agree, or a person decided).

import React from "react";
import { Modal, View, Text, Pressable, Switch, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, tealAlpha } from "../constants/colors";
import { HOUSE_RULES, HOUSE_RULES_LINES, normalizeRules } from "../lib/terms";

export default function HouseRulesSheet({ visible, rules, onChange, onClose }) {
  const insets = useSafeAreaInsets();
  const active = new Set(normalizeRules(rules));
  // Vegan covers vegetarian: show vegetarian as on (and locked) when vegan is.
  const isOn = (id) => active.has(id) || (id === "vegetarian" && active.has("vegan"));

  const toggle = (id, value) => {
    const next = new Set(active);
    if (value) next.add(id);
    else next.delete(id);
    onChange(normalizeRules([...next]));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close house rules" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}>
        <View style={styles.handle} />
        <Text style={styles.kicker}>HOUSE RULES</Text>
        <Text style={styles.title}>Set the terms once.</Text>
        <Text style={styles.line}>{active.size ? HOUSE_RULES_LINES.some : HOUSE_RULES_LINES.none}</Text>

        {HOUSE_RULES.map((r) => {
          const locked = r.id === "vegetarian" && active.has("vegan");
          return (
            <View key={r.id} style={styles.rowItem}>
              <Text style={styles.rowLabel}>
                {r.emoji}  {r.label}
                {locked ? <Text style={styles.rowHint}>  · covered by vegan</Text> : null}
              </Text>
              <Switch
                value={isOn(r.id)}
                disabled={locked}
                onValueChange={(v) => toggle(r.id, v)}
                trackColor={{ false: tealAlpha(0.15), true: colors.primary }}
                thumbColor={colors.white}
                accessibilityLabel={r.label}
              />
            </View>
          );
        })}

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
