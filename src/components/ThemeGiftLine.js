import React, { useEffect, useState } from "react";
import { AppState, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Icon } from "react-native-paper";

import { colors, tealAlpha } from "../constants/colors";
import { track } from "../lib/events";
import {
  claimPotluckSavorTheme,
  getInstalledSavorScheme,
  openSavorStore,
} from "../lib/savor";

// ── The free Potluck theme for Savor, as one quiet line ──────────────────────
// Was a full orange CTA in About, louder than anything else in the sheet. Now a
// single line that sits under "Save this to Savor" on Done and in the sheet
// footer.
//
// The gift is a savor://collab link, so it only works once Savor is installed.
// The Play Store can't carry that link through an install, which is why
// "Get Savor" used to lead to a Savor with no theme in it. So the line says the
// order out loud: get Savor, come back here, claim. Tapping "Get Savor" leaves a
// marker; when Potluck returns to the foreground and Savor is now there, the
// line switches to its "Savor's here" state to finish the job.
//
// Potluck can't see Savor's account, so "sent" only means this device handed
// the claim to Savor. Savor's own claim is idempotent, so "Send again" is safe.

const SENT_KEY = "@potluck/savor-theme-handoff-v1"; // shared with 1.0's About
const AWAITING_KEY = "@potluck/savor-theme-awaiting-install-v1";

export default function ThemeGiftLine({ style, align = "center" }) {
  const [scheme, setScheme] = useState(null);
  const [checked, setChecked] = useState(false);
  const [sent, setSent] = useState(false);
  const [awaiting, setAwaiting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const [found, sentFlag, awaitingFlag] = await Promise.all([
        getInstalledSavorScheme(),
        AsyncStorage.getItem(SENT_KEY).catch(() => null),
        AsyncStorage.getItem(AWAITING_KEY).catch(() => null),
      ]);
      if (cancelled) return;
      setScheme(found);
      setSent(sentFlag === "1");
      setAwaiting(awaitingFlag === "1");
      setChecked(true);
    };
    refresh();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  if (!checked) return <View style={[styles.slot, style]} />;

  const claim = async () => {
    if (!scheme) return;
    setSent(true);
    await AsyncStorage.setItem(SENT_KEY, "1").catch(() => {});
    await AsyncStorage.removeItem(AWAITING_KEY).catch(() => {});
    setAwaiting(false);
    const ok = await claimPotluckSavorTheme(scheme);
    if (!ok) {
      setSent(false);
      await AsyncStorage.removeItem(SENT_KEY).catch(() => {});
    }
  };

  const getSavor = async () => {
    // The API only counts known events; heading to Savor's listing is a
    // Savor click either way.
    track("savor_click");
    setAwaiting(true);
    await AsyncStorage.setItem(AWAITING_KEY, "1").catch(() => {});
    openSavorStore();
  };

  const rowStyle = [
    styles.slot,
    { justifyContent: align === "center" ? "center" : "flex-start" },
    style,
  ];

  // No Savor yet.
  if (!scheme) {
    return (
      <TouchableOpacity
        onPress={getSavor}
        activeOpacity={0.6}
        style={rowStyle}
        accessibilityRole="button"
        accessibilityLabel="Get Savor, then come back to Potluck to claim the free Potluck theme"
      >
        <Text style={[styles.line, align === "center" && styles.center]}>
          🎁 Free Potluck theme for Savor.{" "}
          <Text style={styles.link}>
            {awaiting ? "Still waiting on Savor ›" : "Get Savor"}
          </Text>
          {awaiting ? null : ", then come back here to claim it."}
        </Text>
      </TouchableOpacity>
    );
  }

  // Savor installed, gift already handed over.
  if (sent) {
    return (
      <View style={rowStyle}>
        <Icon source="check-circle" size={13} color={colors.teal} />
        <Text style={styles.line}> Potluck theme sent to Savor · </Text>
        <TouchableOpacity
          onPress={claim}
          activeOpacity={0.6}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Send the free Potluck theme to Savor again"
        >
          <Text style={styles.link}>Send again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Savor installed, not claimed yet. If they just came back from the store,
  // say so — that's the moment the old flow lost people.
  return (
    <TouchableOpacity
      onPress={claim}
      activeOpacity={0.6}
      style={[rowStyle, awaiting && styles.arrived]}
      accessibilityRole="button"
      accessibilityLabel="Claim the free Potluck theme in Savor"
    >
      <Text style={[styles.line, align === "center" && styles.center]}>
        {awaiting ? "🎉 Savor's here. " : "🎁 Free Potluck theme for Savor. "}
        <Text style={styles.link}>Claim it ›</Text>
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  slot: {
    minHeight: 22,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  line: {
    fontFamily: "RalewaySemiBold",
    fontSize: 12.5,
    lineHeight: 18,
    // Alpha in the colour, not opacity: the nested orange link inherits a
    // parent's opacity but not its colour.
    color: tealAlpha(0.72),
  },
  center: { textAlign: "center" },
  link: { fontFamily: "RalewayBold", color: colors.primary },
  arrived: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.primary + "12",
  },
});
