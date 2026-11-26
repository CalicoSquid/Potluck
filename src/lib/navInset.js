// ── Bottom nav inset ──────────────────────────────────────────────────────────
// Edge-to-edge is mandatory on SDK 54, so screens pad themselves above the
// system nav bar. Some Android devices (seen on an Honor LLY-LX1 with
// three-button nav) report an inset of 0 even though a ~48dp bar is drawn,
// which left onboarding's button and the Done screen's Savor card under it.
// Treat 0 on Android as the button-nav case, as SpinScreen already did.

import { Platform } from "react-native";

export const bottomInset = (insets) =>
  Platform.OS === "android" && (!insets || insets.bottom === 0) ? 48 : insets?.bottom || 0;
