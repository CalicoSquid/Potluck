// ── TermsBar ──────────────────────────────────────────────────────────────────
// "You set the terms." The Time chips and the House Rules pill, on one row at
// the top of the dock so they never move the reel. Matches the website's chips.

import React from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { colors, tealAlpha } from "../constants/colors";
import { TIME_TERMS, rulesPillLabel, rulesSpokenLabel } from "../lib/terms";

export default function TermsBar({ timeId, rules, onTime, onOpenRules, disabled }) {
  const pill = rulesPillLabel(rules);
  return (
    <View style={styles.row}>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="How long have you got?">
        {TIME_TERMS.map((t) => {
          const active = t.id === timeId;
          return (
            <Pressable
              key={t.id}
              onPress={() => onTime(t.id)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ checked: active, disabled }}
              style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && !active && styles.chipPressed]}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        onPress={onOpenRules}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={pill ? `House rules: ${rulesSpokenLabel(rules)}` : "Set house rules"}
        style={({ pressed }) => [styles.pill, pill && styles.pillOn, pressed && styles.chipPressed]}
      >
        <Text style={[styles.pillText, pill && styles.pillTextOn]} numberOfLines={1}>
          {pill || "Rules"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  chips: {
    flex: 1,
    flexDirection: "row",
    padding: 3,
    gap: 3,
    borderRadius: 14,
    backgroundColor: tealAlpha(0.07),
  },
  chip: { flex: 1, minHeight: 36, borderRadius: 11, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  chipActive: { backgroundColor: colors.teal },
  chipPressed: { backgroundColor: tealAlpha(0.12) },
  chipText: { color: colors.teal, fontSize: 13, fontWeight: "700" },
  chipTextActive: { color: colors.white },
  pill: {
    minHeight: 42,
    maxWidth: 96,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: tealAlpha(0.16),
    alignItems: "center",
    justifyContent: "center",
  },
  pillOn: { borderColor: colors.primary, backgroundColor: "rgba(255,109,0,0.08)" },
  pillText: { color: colors.teal, fontSize: 13, fontWeight: "700" },
  pillTextOn: { color: colors.primary },
});
