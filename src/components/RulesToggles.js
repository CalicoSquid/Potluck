// ── RulesToggles ──────────────────────────────────────────────────────────────
// The House Rules switches, shared by HouseRulesSheet and onboarding so both
// behave identically (vegan covers vegetarian, which shows on and locked).

import React from "react";
import { View, Text, Switch, StyleSheet } from "react-native";
import { colors, tealAlpha } from "../constants/colors";
import { HOUSE_RULES, normalizeRules } from "../lib/terms";

export default function RulesToggles({ rules, onChange, dark = false }) {
  const active = new Set(normalizeRules(rules));
  const toggle = (id, value) => {
    const next = new Set(active);
    if (value) next.add(id);
    else next.delete(id);
    onChange(normalizeRules([...next]));
  };
  return (
    <View>
      {HOUSE_RULES.map((r) => {
        const locked = r.id === "vegetarian" && active.has("vegan");
        return (
          <View key={r.id} style={[styles.row, dark && styles.rowDark]}>
            <Text style={[styles.label, dark && styles.labelDark]}>
              {r.emoji}  {r.label}
              {locked ? <Text style={styles.hint}>  · covered by vegan</Text> : null}
            </Text>
            <Switch
              value={active.has(r.id) || locked}
              disabled={locked}
              onValueChange={(v) => toggle(r.id, v)}
              trackColor={{ false: dark ? "rgba(255,255,255,0.2)" : tealAlpha(0.15), true: colors.primary }}
              thumbColor={colors.white}
              accessibilityLabel={r.label}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowDark: { borderBottomColor: "rgba(255,255,255,0.12)" },
  label: { color: colors.teal, fontSize: 16, fontWeight: "600" },
  labelDark: { color: colors.white },
  hint: { color: colors.textLight, fontSize: 12, fontWeight: "500" },
});
