import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Share } from "react-native";
import { Icon } from "react-native-paper";

import PotluckCard from "./PotluckCard";
import { colors } from "../constants/colors";
import { expandIngredient } from "../lib/ingredients";
import useShoppingState from "../lib/useShoppingState";
import { formatYield } from "../lib/time";

const label = (item, showAmounts) =>
  showAmounts && item.qty ? `${item.qty} ${item.name}` : item.name;

const ShopTab = ({ ingredients, recipeName, recipeId, recipeYield }) => {
  const { checked, showAmounts, includePantry, ready, toggle, toggleAmounts, togglePantry } = useShoppingState(recipeId, ingredients);

  // Parse once; keep a stable `key` (original index) so checkbox state survives
  // the amounts toggle even when the displayed list changes length.
  // One raw line can expand into several rows (e.g. "1 tsp each cumin and garlic").
  const allItems = React.useMemo(
    () =>
      (ingredients || []).flatMap((raw, idx) =>
        expandIngredient(raw, { includePantry }).map((it, j) => ({ key: `${idx}:${j}`, checkKey: it.name.toLowerCase(), ...it })),
      ),
    [ingredients, includePantry],
  );

  // Displayed list: de-dupe by name when showing bare names; keep every line
  // (with its own amount) when amounts are on.
  const items = React.useMemo(() => {
    if (showAmounts) return allItems;
    const seen = new Set();
    return allItems.filter((it) => {
      const k = it.name.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [allItems, showAmounts]);


  const handleShare = () => {
    const lines  = items.map((it) => `• ${label(it, showAmounts)}`).join("\n");
    const header = recipeYield
      ? `Shopping list for ${recipeName} (${formatYield(recipeYield)}):`
      : `Shopping list for ${recipeName}:`;
    Share.share({ message: `${header}\n\n${lines}` });
  };

  const checkedCount = items.filter((it) => checked[it.checkKey]).length;
  const total        = items.length;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.sectionLabel}>Shopping list</Text>
          {recipeYield ? (
            <Text style={styles.yieldText}>{formatYield(recipeYield)}</Text>
          ) : null}
        </View>

        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.pill, showAmounts && styles.pillOn]}
            disabled={!ready}
            onPress={toggleAmounts}
            activeOpacity={0.7}
          >
            <Icon
              source={showAmounts ? "checkbox-marked" : "checkbox-blank-outline"}
              size={14}
              color={showAmounts ? colors.primary : colors.teal}
            />
            <Text style={[styles.pillLabel, showAmounts && styles.pillLabelOn]}>
              Amounts
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.pill} onPress={handleShare} activeOpacity={0.7}>
            <Icon source="share-variant" size={14} color={colors.primary} />
            <Text style={[styles.pillLabel, styles.pillLabelOn]}>Share</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Always rendered, even at zero. Conditionally mounting this inserted a
          line into the flow and shunted the whole list down the moment the
          first box was ticked — a fade would only have made the jump prettier,
          not absent. Holding the row and swapping its opacity keeps the list
          exactly where the user's thumb left it. */}
      <TouchableOpacity onPress={togglePantry} disabled={!ready} style={styles.pantryToggle}>
        <Text style={styles.pantryLabel}>{includePantry ? "Hide pantry basics" : "Show pantry basics"}</Text>
        <Text style={styles.pantryHint}>{includePantry ? "The full list, including salt, oil and water." : "Salt, oil, water and other basics are tucked away."}</Text>
      </TouchableOpacity>
      <Text
        style={[styles.progress, checkedCount === 0 && styles.progressHidden]}
      >
        {checkedCount} of {total} grabbed
      </Text>

      <PotluckCard style={styles.listCard}>
        {items.map((it, i) => (
          <TouchableOpacity
            key={it.key}
            style={[styles.row, i < items.length - 1 && styles.rowBorder]}
            disabled={!ready}
            onPress={() => toggle(it.checkKey)}
            activeOpacity={0.7}
          >
            <View style={[styles.checkbox, checked[it.checkKey] && styles.checkboxDone]}>
              {checked[it.checkKey] && <Icon source="check" size={14} color="#fff" />}
            </View>
            <Text style={[styles.itemText, checked[it.checkKey] && styles.itemDone]}>
              {label(it, showAmounts)}
            </Text>
          </TouchableOpacity>
        ))}
      </PotluckCard>

      {/* Same reservation as the counter above: this used to appear the instant
          the last box was ticked and push everything below it. */}
      <Text
        style={[
          styles.allDone,
          !(checkedCount === total && total > 0) && styles.progressHidden,
        ]}
      >
        All grabbed — time to cook!
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { gap: 12 },
  pantryToggle: { paddingVertical: 8 },
  pantryLabel: { fontFamily: "RalewayBold", fontSize: 13, color: colors.teal },
  pantryHint: { fontFamily: "Raleway", fontSize: 12, color: colors.teal, opacity: .65, marginTop: 4 },
  headerRow: {
    flexDirection:  "row",
    justifyContent: "space-between",
    alignItems:     "flex-start",
  },
  sectionLabel: {
    fontFamily: "RalewayBold",
    fontSize:   16,
    color:      colors.teal,
  },
  yieldText: {
    fontFamily: "Raleway",
    fontSize:   13,
    color:      colors.teal,
    opacity:    0.55,
    marginTop:  2,
  },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  pill: {
    flexDirection:     "row",
    alignItems:        "center",
    gap:               5,
    paddingVertical:   3,
    paddingHorizontal: 10,
    borderRadius:      20,
    borderWidth:       1,
    borderColor:       colors.border,
    backgroundColor:   "transparent",
  },
  pillOn: {
    borderColor:     colors.primary + "40",
    backgroundColor: colors.primary + "0D",
  },
  pillLabel: {
    fontFamily: "RalewayBold",
    fontSize:   12,
    color:      colors.teal,
    opacity:    0.7,
  },
  pillLabelOn: { color: colors.primary, opacity: 1 },
  progress: {
    fontFamily: "Raleway",
    fontSize:   12,
    color:      colors.teal,
    opacity:    0.55,
    marginTop:  -4,
  },
  // Hidden, not unmounted — the row keeps its height so nothing below moves.
  progressHidden: { opacity: 0 },
  listCard: { padding: 0 },
  row: {
    flexDirection:     "row",
    alignItems:        "center",
    gap:               14,
    paddingVertical:   13,
    paddingHorizontal: 16,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  checkbox: {
    width:          22,
    height:         22,
    borderRadius:   6,
    borderWidth:    2,
    borderColor:    colors.border,
    flexShrink:     0,
    alignItems:     "center",
    justifyContent: "center",
  },
  checkboxDone: {
    backgroundColor: colors.primary,
    borderColor:     colors.primary,
  },
  itemText: {
    flex:       1,
    fontFamily: "Raleway",
    fontSize:   15,
    color:      colors.teal,
    lineHeight: 22,
  },
  itemDone: {
    color:              colors.teal,
    opacity:            0.4,
    textDecorationLine: "line-through",
  },
  allDone: {
    fontFamily: "RalewayBold",
    fontSize:   13,
    color:      colors.primary,
    textAlign:  "center",
    marginTop:  4,
  },
});

export default ShopTab;