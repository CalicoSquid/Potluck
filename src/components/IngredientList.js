import React from "react";
import { View, Text, StyleSheet } from "react-native";

import PotluckCard from "./PotluckCard";
import { colors } from "../constants/colors";

import { formatYield } from "../lib/time";

// `groups` = recipe.ingredientGroups ([{ label, startIndex }]): a heading is
// drawn above the ingredient at each startIndex ("For the sauce").
const IngredientList = ({ ingredients, recipeYield, groups }) => {
  const headings = new Map(
    (Array.isArray(groups) ? groups : [])
      .filter((g) => g && g.label && Number.isInteger(g.startIndex))
      .map((g) => [g.startIndex, String(g.label).replace(/:\s*$/, "")]),
  );
  return (
  <View>
    {recipeYield ? (
      <Text style={styles.yieldText}>{formatYield(recipeYield)}</Text>
    ) : null}
    <PotluckCard>
      {(ingredients || []).map((item, i) => (
        <React.Fragment key={i}>
          {headings.has(i) ? (
            <Text style={[styles.groupHeading, i === 0 && styles.groupHeadingFirst]}>
              {headings.get(i)}
            </Text>
          ) : null}
          <View
            style={[
              styles.row,
              i < ingredients.length - 1 && !headings.has(i + 1) && styles.rowBorder,
            ]}
          >
            <View style={styles.dot} />
            <Text style={styles.text}>{item}</Text>
          </View>
        </React.Fragment>
      ))}
    </PotluckCard>
  </View>
  );
};

const styles = StyleSheet.create({
  groupHeading: {
    fontFamily:        "RalewayBold",
    fontSize:          12,
    letterSpacing:     0.8,
    textTransform:     "uppercase",
    color:             colors.primary,
    paddingHorizontal: 16,
    paddingTop:        16,
    paddingBottom:     2,
  },
  groupHeadingFirst: { paddingTop: 10 },
  yieldText: {
    fontFamily:   "Raleway",
    fontSize:     13,
    color:        colors.teal,
    opacity:      0.55,
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    alignItems:    "flex-start",
    gap:           10,
    paddingVertical:   10,
    paddingHorizontal: 16,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  dot: {
    width:           5,
    height:          5,
    borderRadius:    3,
    backgroundColor: colors.orange,
    opacity:         0.7,
    marginTop:       8,
    flexShrink:      0,
  },
  text: {
    flex:       1,
    fontFamily: "Raleway",
    fontSize:   15,
    color:      colors.teal,
    lineHeight: 22,
  },
});

export default IngredientList;
