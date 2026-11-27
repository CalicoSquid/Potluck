// ── Haptics ───────────────────────────────────────────────────────────────────
// One vocabulary for every buzz in the app, so each moment reads the same on
// both platforms.
//
// Android is the reason this file exists. expo-haptics' impactAsync /
// notificationAsync / selectionAsync drive the raw Vibrator on Android, which
// on most phones (the Honor test device especially) feels like a soft, late
// buzz rather than a tap. performAndroidHapticsAsync goes through
// View.performHapticFeedback instead: the same crisp clicks the keyboard and
// system UI use, and it honours the user's system "touch feedback" setting.
//
// Some Android constants only exist on newer API levels (CONFIRM/REJECT on 30+,
// SEGMENT_TICK on 34+) and the native module throws for a missing one, so each
// moment names a fallback that exists on every level.
//
// iOS keeps the Taptic Engine calls it always had.

import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

const A = Haptics.AndroidHaptics;
const isAndroid = Platform.OS === "android";

const android = (primary, fallback) =>
  Haptics.performAndroidHapticsAsync(primary).catch(() =>
    fallback ? Haptics.performAndroidHapticsAsync(fallback).catch(() => {}) : undefined,
  );

const quiet = (promise) => promise.catch(() => {});

// A detent: reel ticks, time chips, toggles.
export const tick = () =>
  isAndroid
    ? android(A.Segment_Tick, A.Clock_Tick)
    : quiet(Haptics.selectionAsync());

// An ordinary button press: spin, undo, share.
export const tap = () =>
  isAndroid
    ? android(A.Virtual_Key)
    : quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));

// Something settles into place: the reel lands, the splash locks.
export const land = () =>
  isAndroid
    ? android(A.Long_Press)
    : quiet(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));

// It worked: locked in, back in circulation, void emptied.
export const success = () =>
  isAndroid
    ? android(A.Confirm, A.Long_Press)
    : quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

// A Savor Original lands: two heavy thumps ~120 ms apart, distinct from the
// single land() of a normal reveal. A first find adds three soft settling
// ticks after it, like coins coming to rest; a repeat find doesn't.
export const jackpot = ({ firstFind = false } = {}) => {
  land();
  setTimeout(land, 120);
  if (firstFind) [380, 470, 560].forEach((ms) => setTimeout(tick, ms));
};

// The universe is displeased: the 86.
export const reject = () =>
  isAndroid
    ? android(A.Reject, A.Long_Press)
    : quiet(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));
