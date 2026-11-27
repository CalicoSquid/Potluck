import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Image,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Constants from "expo-constants";
import * as haptics from "../lib/haptics";
import he from "he";
import { Icon } from "react-native-paper";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import ThemeGiftLine from "./ThemeGiftLine";
import { bottomInset } from "../lib/navInset";
import { colors, tealAlpha, ORIGINAL_GOLD, goldAlpha } from "../constants/colors";
import { loadReadings, dayKey } from "../lib/readings";
import { loadFound, loadOriginalsSet, originalsTotal } from "../lib/originalsStore";
import {
  clearBannedRecipes,
  getBanned,
  unbanRecipe,
} from "../lib/banStore";

const PRIVACY_URL = "https://getsavor.recipes/privacy";
const COFFEE_URL = "https://buymeacoffee.com/calicosquid";

// The app is English-only. `undefined` here means "use the device locale",
// which handed a Spanish tester "sábado" sitting under English chrome — the
// only translated string in the whole app. Pin it until there's a real
// localisation pass to hang it off.
const DATE_LOCALE = "en-GB";

// Originals only joins the tabs once the device has found one: an empty
// "0 / n" grid would turn a side quest into a checklist.
const TABS = [
  { key: "week", label: "This Week" },
  { key: "originals", label: "Originals" },
  { key: "void", label: "The Void" },
];

const foundWhen = (timestamp) =>
  timestamp
    ? `Found ${new Date(timestamp).toLocaleDateString(DATE_LOCALE, { day: "numeric", month: "short", year: "numeric" })}`
    : "Found on the wheel";

// "Today" / "Yesterday" / weekday name for a reading entry.
const relDay = (entry) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (entry.date === dayKey()) return "Today";
  if (entry.date === dayKey(yesterday)) return "Yesterday";
  return new Date(entry.ts).toLocaleDateString(DATE_LOCALE, { weekday: "long" });
};

const startOfDay = (time) => {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

// Calendar-day age, 0 (today) … 6 (final visible day before the prune).
const ageDays = (entry) =>
  Math.max(
    0,
    Math.round((startOfDay(Date.now()) - startOfDay(entry.ts)) / 86400000),
  );

const BLEACH_MAX = 0.6;
const bleachFor = (age) => (Math.min(age, 6) / 6) * BLEACH_MAX;

const banishedWhen = (timestamp) => {
  if (!timestamp) return "Banished before the void kept records";

  const today = startOfDay(Date.now());
  const day = startOfDay(timestamp);
  const age = Math.round((today - day) / 86400000);

  if (age === 0) return "Banished today";
  if (age === 1) return "Banished yesterday";

  return `Banished ${new Date(timestamp).toLocaleDateString(DATE_LOCALE, {
    month: "short",
    day: "numeric",
  })}`;
};

const AboutSheet = ({ visible, onClose, onVoidChange, initialTab }) => {
  const version = Constants.expoConfig?.version || "";
  const navigation = useNavigation();

  const [readings, setReadings] = useState([]);
  const [voidEntries, setVoidEntries] = useState([]);
  // The caller owns the meaning of the menu tap: normally This Week, and a
  // fresh 86 opens The Void. Initialise directly to that intent so there is
  // no async tab jump on the first visible frame.
  const [tab, setTab] = useState(
    initialTab === "void" || initialTab === "originals" ? initialTab : "week",
  );
  const isVoid = tab === "void";
  const [found, setFound] = useState([]);
  const [originalsCount, setOriginalsCount] = useState(0);
  const insets = useSafeAreaInsets();
  const [voidBusy, setVoidBusy] = useState(false);
  const [voidFeedback, setVoidFeedback] = useState("");
  const [confirmEmptyVoid, setConfirmEmptyVoid] = useState(false);


  // Drag-to-dismiss uses core Animated + PanResponder. The handle has a
  // dedicated responder; the sheet body only takes over on a downward pull
  // while the active scroll view is already at the top.
  const dragY = useRef(new Animated.Value(0)).current;
  const closingRef = useRef(false);
  const activeScrollYRef = useRef(0);

  useEffect(() => {
    if (!visible) return undefined;

    let cancelled = false;
    closingRef.current = false;
    dragY.setValue(0);
    activeScrollYRef.current = 0;
    setVoidFeedback("");
    setConfirmEmptyVoid(false);

    Promise.all([loadReadings(), getBanned(), loadFound(), loadOriginalsSet()])
      .then(([readingList, bannedList, foundList, set]) => {
        if (cancelled) return;
        setReadings(readingList);
        setVoidEntries(bannedList);
        // Newest find first, like This Week.
        setFound([...foundList].reverse());
        // 0 = the full set has never loaded; the badge then shows the count only.
        setOriginalsCount(set.length ? originalsTotal(set, foundList.length) : 0);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [visible, initialTab, dragY]);

  useEffect(() => {
    // Each tab owns its own scroll view. Treat a freshly selected tab as being
    // at the top until that scroll view reports otherwise, so a downward pull
    // can immediately become a sheet-dismiss gesture.
    activeScrollYRef.current = 0;
  }, [tab]);

  const hasReadings = readings.length > 0;

  const openReading = (recipe) => {
    onClose();
    navigation.push("Recipe", { recipe, mode: "history" });
  };

  const openOriginal = (recipe) => {
    if (!recipe) return;
    onClose();
    navigation.push("Recipe", { recipe, mode: "original" });
  };

  // The tab is hidden until the first find, unless the caller asked for it
  // (a tap on gold dots always means there is one).
  const visibleTabs = TABS.filter(
    (t) => t.key !== "originals" || found.length > 0 || initialTab === "originals",
  );

  const publishVoid = (nextEntries) => {
    setVoidEntries(nextEntries);
    onVoidChange?.(nextEntries.map((entry) => entry.id));
  };

  const restoreOne = async (entry) => {
    if (!entry?.id || voidBusy) return;

    setVoidBusy(true);
    try {
      await unbanRecipe(entry.id);
      const next = voidEntries.filter((item) => item.id !== entry.id);
      publishVoid(next);
      setVoidFeedback("Back in circulation.");
      haptics.success();
    } catch {
      setVoidFeedback("The void held on. Try again.");
    } finally {
      setVoidBusy(false);
    }
  };

  // Intentionally no Alert.alert: confirmation is rendered by the custom
  // Potluck overlay at the bottom of this component.
  const releaseEverything = () => {
    if (!voidEntries.length || voidBusy) return;

    haptics.tap();
    setConfirmEmptyVoid(true);
  };

  const emptyTheVoid = async () => {
    if (!voidEntries.length || voidBusy) return;

    setVoidBusy(true);
    try {
      await clearBannedRecipes();
      publishVoid([]);
      setVoidFeedback("The void has been emptied.");
      setConfirmEmptyVoid(false);
      haptics.success();
    } catch {
      setConfirmEmptyVoid(false);
      setVoidFeedback("The void resisted. Try again.");
    } finally {
      setVoidBusy(false);
    }
  };

  const settleSheet = () => {
    Animated.spring(dragY, {
      toValue: 0,
      damping: 20,
      stiffness: 240,
      mass: 0.72,
      useNativeDriver: true,
    }).start();
  };

  const animateClose = () => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.timing(dragY, {
      toValue: 900,
      duration: 190,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  const closeSheet = () => {
    if (confirmEmptyVoid) {
      setConfirmEmptyVoid(false);
      return;
    }
    animateClose();
  };

  // The visible grab-handle gets its own responder so it behaves like the
  // obvious affordance it is: touching anywhere in the 42px header starts a
  // sheet drag immediately. The whole-sheet responder below remains the
  // fallback for deliberate downward pulls from content.
  const handleDragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onPanResponderGrant: () => {
          dragY.stopAnimation();
        },
        onPanResponderMove: (_, gesture) => {
          dragY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > 72 || gesture.vy > 0.8) animateClose();
          else settleSheet();
        },
        onPanResponderTerminate: settleSheet,
        onPanResponderTerminationRequest: () => false,
      }),
    [onClose],
  );

  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        // Content also behaves like a real bottom sheet: when the active
        // scroll view is already at the top, a deliberate downward pull from
        // anywhere in the sheet takes over. Taps and upward scrolling remain
        // untouched; the dedicated header responder above handles the grab
        // affordance independently of scroll position.
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          activeScrollYRef.current <= 1 &&
          gesture.dy > 7 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          activeScrollYRef.current <= 1 &&
          gesture.dy > 7 &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderGrant: () => {
          dragY.stopAnimation();
        },
        onPanResponderMove: (_, gesture) => {
          dragY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > 72 || gesture.vy > 0.8) animateClose();
          else settleSheet();
        },
        onPanResponderTerminate: settleSheet,
        onPanResponderTerminationRequest: () => false,
      }),
    [onClose],
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeSheet}
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={styles.backdrop}
          onPress={closeSheet}
          android_disableSound
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
        />

        <Animated.View
          style={[
            styles.sheet,
            isVoid && styles.sheetVoid,
            {
              paddingBottom: bottomInset(insets) + 10,
              transform: [{ translateY: dragY }],
            },
          ]}
          {...dragResponder.panHandlers}
        >
          <View
            style={styles.sheetHeader}
            accessibilityRole="adjustable"
            accessibilityLabel="Drag down to close"
            {...handleDragResponder.panHandlers}
          >
            <View style={[styles.handle, isVoid && styles.handleVoid]} />
          </View>

          <View style={[styles.tabs, isVoid && styles.tabsVoid]}>
            {visibleTabs.map((item) => (
              <TouchableOpacity
                key={item.key}
                style={styles.tab}
                onPress={() => setTab(item.key)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    isVoid && styles.tabLabelVoid,
                    tab === item.key && styles.tabLabelActive,
                  ]}
                >
                  {item.label}
                </Text>
                {tab === item.key && (
                  <View
                    style={[
                      styles.tabUnderline,
                      item.key === "originals" && styles.tabUnderlineGold,
                    ]}
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>

          {/* One fixed body height for both tabs, so switching tabs, emptying
              the void or returning a dish never makes the sheet jump. */}
          <View style={styles.body}>
            {tab === "week" ? (
              hasReadings ? (
                <ScrollView
                  style={styles.fill}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  onScroll={(event) => {
                    activeScrollYRef.current = event.nativeEvent.contentOffset.y;
                  }}
                  scrollEventThrottle={16}
                >
                  {readings.map((entry) => {
                    const age = ageDays(entry);
                    const bleach = bleachFor(age);
                    return (
                      <TouchableOpacity
                        key={entry.date}
                        style={styles.readingRow}
                        onPress={() => openReading(entry.recipe)}
                        activeOpacity={0.7}
                      >
                        <View style={styles.thumbWrap}>
                          {entry.recipe?.image ? (
                            <Image
                              source={{ uri: entry.recipe.image }}
                              style={styles.thumb}
                            />
                          ) : (
                            <View style={[styles.thumb, styles.thumbFallback]}>
                              <Text style={styles.fallbackEmoji}>🍽️</Text>
                            </View>
                          )}
                          {bleach > 0 && (
                            <View
                              pointerEvents="none"
                              style={[styles.bleach, { opacity: bleach }]}
                            />
                          )}
                        </View>
                        <View style={styles.readingText}>
                          <Text style={styles.readingName} numberOfLines={1}>
                            {he.decode(entry.recipe?.name || "Untitled recipe")}
                          </Text>
                          <View style={styles.readingMeta}>
                            <Text style={styles.readingDay}>{relDay(entry)}</Text>
                            {age >= 6 && (
                              <Text style={styles.fadingTag}>· fading today</Text>
                            )}
                          </View>
                        </View>
                        <Icon
                          source="chevron-right"
                          size={20}
                          color={colors.teal}
                        />
                      </TouchableOpacity>
                    );
                  })}

                  <Text style={styles.fade}>
                    Readings fade after a week. Liked one? Save it to Savor before
                    it&apos;s gone.
                  </Text>
                </ScrollView>
              ) : (
                <View style={styles.emptySection}>
                  <Icon
                    source="calendar-blank-outline"
                    size={34}
                    color={colors.teal}
                  />
                  <Text style={styles.emptyTitle}>No readings yet.</Text>
                  <Text style={styles.emptyBody}>
                    Lock in a dish and the universe will remember it here for a
                    week.
                  </Text>
                </View>
              )
            ) : tab === "originals" ? (
              <View style={styles.fill}>
                <View style={styles.voidHeadingRow}>
                  <View style={styles.voidHeadingCopy}>
                    <Text style={styles.originalsTitle}>Savor Originals</Text>
                    <Text style={styles.originalsIntro}>
                      Recipes from our own kitchen, found on the wheel. Yours to
                      keep.
                    </Text>
                  </View>
                  <View
                    style={styles.originalsBadge}
                    accessibilityLabel={
                      originalsCount
                        ? `${found.length} of ${originalsCount} found`
                        : `${found.length} found`
                    }
                  >
                    <Text style={styles.originalsBadgeText}>
                      {originalsCount ? `${found.length} / ${originalsCount}` : found.length}
                    </Text>
                  </View>
                </View>
                <ScrollView
                  style={styles.fill}
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                  onScroll={(event) => {
                    activeScrollYRef.current = event.nativeEvent.contentOffset.y;
                  }}
                  scrollEventThrottle={16}
                >
                  {found.map((entry) => (
                    <TouchableOpacity
                      key={entry.slug}
                      style={styles.readingRow}
                      onPress={() => openOriginal(entry.recipe)}
                      disabled={!entry.recipe}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.thumbWrap, styles.originalThumbWrap]}>
                        {entry.recipe?.image ? (
                          <Image source={{ uri: entry.recipe.image }} style={styles.thumb} />
                        ) : (
                          <View style={[styles.thumb, styles.thumbFallback]}>
                            <Text style={styles.fallbackEmoji}>★</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.readingText}>
                        <Text style={styles.readingName} numberOfLines={1}>
                          {he.decode(entry.recipe?.name || "A Savor Original")}
                        </Text>
                        <Text style={styles.readingDay}>{foundWhen(entry.foundAt)}</Text>
                      </View>
                      <Icon source="chevron-right" size={20} color={colors.teal} />
                    </TouchableOpacity>
                  ))}
                  <Text style={styles.fade}>
                    Kept on this phone. Want them forever? Save them to Savor.
                  </Text>
                </ScrollView>
              </View>
            ) : (
              <View style={styles.fill}>
                <View style={styles.voidHeadingRow}>
                  <View style={styles.voidHeadingCopy}>
                    <Text style={styles.voidTitle}>The Void</Text>
                    <Text style={styles.voidIntro}>
                      Recipes you&apos;ve 86&apos;d live here, beyond the reach of
                      the wheel.
                    </Text>
                  </View>
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{voidEntries.length}</Text>
                  </View>
                </View>

                {voidEntries.length ? (
                  <ScrollView
                    style={styles.fill}
                    showsVerticalScrollIndicator={false}
                    bounces={false}
                    nestedScrollEnabled
                    directionalLockEnabled
                    keyboardShouldPersistTaps="handled"
                    overScrollMode="never"
                    onScroll={(event) => {
                      activeScrollYRef.current = event.nativeEvent.contentOffset.y;
                    }}
                    scrollEventThrottle={16}
                  >
                    {voidEntries.map((entry) => {
                      const recipe = entry.recipe;
                      return (
                        <View key={entry.id} style={styles.voidRow}>
                          <View style={styles.voidThumbWrap}>
                            {recipe?.image ? (
                              <Image
                                source={{ uri: recipe.image }}
                                style={styles.voidThumb}
                              />
                            ) : (
                              <View
                                style={[styles.voidThumb, styles.voidThumbFallback]}
                              >
                                <Text style={styles.voidFallbackEmoji}>86</Text>
                              </View>
                            )}
                            {/* Banished things lose their colour. */}
                            <View pointerEvents="none" style={styles.voidThumbShade} />
                          </View>

                          <View style={styles.voidText}>
                            <Text style={styles.voidName} numberOfLines={2}>
                              {he.decode(recipe?.name || "Unknown recipe")}
                            </Text>
                            <Text style={styles.voidDate} numberOfLines={1}>
                              {banishedWhen(entry.banishedAt)}
                            </Text>
                          </View>

                          <Pressable
                            onPress={() => restoreOne(entry)}
                            disabled={voidBusy}
                            android_disableSound
                            style={({ pressed }) => [
                              styles.returnButton,
                              pressed && !voidBusy && styles.buttonPressed,
                              voidBusy && styles.buttonDisabled,
                            ]}
                            accessibilityRole="button"
                            accessibilityLabel={`Return ${recipe?.name || "this recipe"} to the wheel`}
                          >
                            <Icon
                              source="undo-variant"
                              size={15}
                              color={colors.offWhite}
                            />
                            <Text style={styles.returnLabel}>Return</Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View style={styles.emptySection}>
                    <Icon
                      source="creation-outline"
                      size={36}
                      color={colors.orange}
                    />
                    <Text style={[styles.emptyTitle, styles.onVoid]}>
                      Nothing in the void.
                    </Text>
                    <Text style={[styles.emptyBody, styles.onVoidMuted]}>
                      The universe is mildly relieved.
                    </Text>
                  </View>
                )}

                <View style={styles.voidFoot}>
                  <Text style={styles.voidFeedback} accessibilityLiveRegion="polite">
                    {voidFeedback || " "}
                  </Text>
                  {voidEntries.length ? (
                    <TouchableOpacity
                      onPress={releaseEverything}
                      disabled={voidBusy}
                      activeOpacity={0.6}
                      hitSlop={{ top: 10, bottom: 10, left: 16, right: 16 }}
                      accessibilityRole="button"
                      style={[styles.emptyVoidLink, voidBusy && styles.buttonDisabled]}
                    >
                      <Icon
                        source="delete-sweep-outline"
                        size={15}
                        color={colors.offWhite}
                      />
                      <Text style={styles.emptyVoidLabel}>Empty the void</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            )}
          </View>

          {/* What used to be the About tab, reduced to what anyone needed
              from it. */}
          <View style={[styles.footer, isVoid && styles.footerVoid]}>
            {!isVoid ? <ThemeGiftLine style={styles.footerGift} /> : null}
            <View style={styles.links}>
              <TouchableOpacity
                onPress={() => Linking.openURL(COFFEE_URL).catch(() => {})}
                hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
                activeOpacity={0.6}
              >
                <Text style={[styles.link, isVoid && styles.onVoidMuted]}>
                  ☕ Buy me a coffee
                </Text>
              </TouchableOpacity>
              <Text style={[styles.linkSeparator, isVoid && styles.onVoidMuted]}>·</Text>
              <TouchableOpacity
                onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})}
                hitSlop={{ top: 10, bottom: 10, left: 12, right: 12 }}
                activeOpacity={0.6}
              >
                <Text style={[styles.link, isVoid && styles.onVoidMuted]}>Privacy</Text>
              </TouchableOpacity>
              {version ? (
                <>
                  <Text style={[styles.linkSeparator, isVoid && styles.onVoidMuted]}>·</Text>
                  <Text style={[styles.credit, isVoid && styles.onVoidMuted]}>
                    v{version}
                  </Text>
                </>
              ) : null}
            </View>
          </View>
        </Animated.View>

        {confirmEmptyVoid ? (
          <View style={styles.confirmLayer} accessibilityViewIsModal>
            <Pressable
              style={styles.confirmBackdrop}
              onPress={() => !voidBusy && setConfirmEmptyVoid(false)}
              android_disableSound
              accessibilityRole="button"
              accessibilityLabel="Cancel emptying the void"
            />

            <View style={styles.confirmCard}>
              <View style={styles.confirmIcon}>
                <Icon
                  source="delete-sweep-outline"
                  size={28}
                  color={colors.white}
                />
              </View>

              <Text style={styles.confirmEyebrow}>COSMIC REVERSAL</Text>
              <Text style={styles.confirmTitle}>Empty the void?</Text>
              <Text style={styles.confirmBody}>
                All {voidEntries.length}{" "}
                {voidEntries.length === 1 ? "recipe" : "recipes"} will return to
                the wheel. The universe accepts no responsibility.
              </Text>

              <View style={styles.confirmActions}>
                <TouchableOpacity
                  style={[
                    styles.confirmCancel,
                    voidBusy && styles.buttonDisabled,
                  ]}
                  onPress={() => setConfirmEmptyVoid(false)}
                  disabled={voidBusy}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                >
                  <Text style={styles.confirmCancelLabel}>Keep them banished</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.confirmRelease,
                    voidBusy && styles.buttonDisabled,
                  ]}
                  onPress={emptyTheVoid}
                  disabled={voidBusy}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={`Empty the void and restore ${voidEntries.length} ${
                    voidEntries.length === 1 ? "recipe" : "recipes"
                  }`}
                >
                  <Icon
                    source="creation-outline"
                    size={17}
                    color={colors.white}
                  />
                  <Text style={styles.confirmReleaseLabel}>
                    {voidBusy ? "Releasing…" : "Empty the void"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
};

// The Void's ground. A shade deeper than the cabinet teal, so the tab reads as
// a different place, not a dark-mode version of This Week.
const VOID_BG = "#0a1516";

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(20,40,41,0.55)",
  },
  // Fixed height (not maxHeight): content changes never resize the sheet.
  sheet: {
    zIndex: 1,
    height: "60%",
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  sheetVoid: { backgroundColor: VOID_BG },
  sheetHeader: {
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: tealAlpha(0.18),
  },
  handleVoid: { backgroundColor: "rgba(255,255,255,0.18)" },

  // ── Tabs ────────────────────────────────────────────────────────────────
  tabs: {
    flexShrink: 0,
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 16,
  },
  tabsVoid: { borderBottomColor: "rgba(255,255,255,0.08)" },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    position: "relative",
  },
  tabLabel: {
    fontFamily: "RalewaySemiBold",
    fontSize: 14,
    color: colors.teal,
    opacity: 0.4,
  },
  tabLabelVoid: { color: colors.offWhite },
  tabLabelActive: { opacity: 1 },
  tabUnderline: {
    position: "absolute",
    bottom: -1,
    left: "22%",
    right: "22%",
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.orange,
  },

  tabUnderlineGold: { backgroundColor: ORIGINAL_GOLD.amber },

  // ── Originals ───────────────────────────────────────────────────────────
  originalsTitle: {
    fontFamily: "RalewayBold",
    fontSize: 22,
    color: colors.teal,
    marginBottom: 6,
  },
  originalsIntro: {
    fontFamily: "Raleway",
    fontSize: 13,
    lineHeight: 19,
    color: colors.teal,
    opacity: 0.55,
  },
  // A quiet tag, not a trophy: gold outline, no glow.
  originalsBadge: {
    minWidth: 52,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: goldAlpha(0.7),
    backgroundColor: goldAlpha(0.08),
  },
  originalsBadgeText: {
    fontFamily: "RalewayBold",
    fontSize: 15,
    color: ORIGINAL_GOLD.deep,
  },
  originalThumbWrap: { borderWidth: 1.5, borderColor: goldAlpha(0.6) },

  body: { flex: 1, minHeight: 0 },
  fill: { flex: 1, minHeight: 0 },

  // ── Shared ──────────────────────────────────────────────────────────────
  fallbackEmoji: { fontFamily: "RalewayBold", fontSize: 17, color: colors.teal },
  voidFallbackEmoji: { fontFamily: "RalewayBold", fontSize: 17, color: colors.primary },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.68 },
  emptySection: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  emptyTitle: {
    marginTop: 10,
    fontFamily: "RalewayBold",
    fontSize: 18,
    color: colors.teal,
  },
  emptyBody: {
    marginTop: 5,
    fontFamily: "Raleway",
    fontSize: 13,
    lineHeight: 19,
    color: colors.teal,
    opacity: 0.55,
    textAlign: "center",
  },
  onVoid: { color: colors.offWhite },
  onVoidMuted: { color: colors.offWhite, opacity: 0.45 },

  // ── Readings list ───────────────────────────────────────────────────────
  readingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 10,
  },
  thumbWrap: { width: 52, height: 52, borderRadius: 12, overflow: "hidden" },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: colors.border,
  },
  thumbFallback: { alignItems: "center", justifyContent: "center" },
  bleach: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.offWhite },
  readingText: { flex: 1 },
  readingName: {
    fontFamily: "RalewayBold",
    fontSize: 15,
    color: colors.teal,
    lineHeight: 20,
  },
  readingMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  readingDay: {
    fontFamily: "Raleway",
    fontSize: 12,
    color: colors.teal,
    opacity: 0.5,
  },
  fadingTag: {
    fontFamily: "RalewaySemiBold",
    fontSize: 12,
    color: colors.orange,
    opacity: 0.85,
  },
  fade: {
    fontFamily: "Raleway",
    fontSize: 12,
    lineHeight: 18,
    color: colors.teal,
    opacity: 0.5,
    textAlign: "center",
    marginTop: 14,
    marginBottom: 6,
  },

  // ── The Void ────────────────────────────────────────────────────────────
  voidHeadingRow: {
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    marginBottom: 12,
  },
  voidHeadingCopy: { flex: 1 },
  voidTitle: {
    fontFamily: "RalewayBold",
    fontSize: 22,
    color: colors.offWhite,
    marginBottom: 6,
  },
  voidIntro: {
    fontFamily: "Raleway",
    fontSize: 13,
    lineHeight: 19,
    color: colors.offWhite,
    opacity: 0.55,
  },
  // Same dress as the 86 button on the reel: orange on black, with a glow.
  countBadge: {
    minWidth: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.black,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.7,
    shadowRadius: 10,
    elevation: 8,
  },
  countBadgeText: {
    fontFamily: "RalewayBold",
    fontSize: 16,
    color: colors.primary,
  },
  voidRow: {
    minHeight: 74,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  voidThumbWrap: {
    width: 54,
    height: 54,
    flexShrink: 0,
    borderRadius: 14,
    overflow: "hidden",
  },
  voidThumb: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  voidThumbShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: VOID_BG,
    opacity: 0.5,
  },
  voidThumbFallback: { alignItems: "center", justifyContent: "center" },
  voidText: { flex: 1, minWidth: 0 },
  voidName: {
    fontFamily: "RalewayBold",
    fontSize: 14,
    lineHeight: 18,
    color: colors.offWhite,
    opacity: 0.78,
    textDecorationLine: "line-through",
    textDecorationColor: colors.primary,
  },
  voidDate: {
    marginTop: 3,
    fontFamily: "Raleway",
    fontSize: 11,
    lineHeight: 14,
    color: colors.offWhite,
    opacity: 0.42,
  },
  returnButton: {
    minHeight: 36,
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  returnLabel: {
    fontFamily: "RalewayBold",
    fontSize: 12,
    color: colors.offWhite,
  },
  voidFoot: {
    flexShrink: 0,
    alignItems: "center",
    paddingTop: 8,
  },
  voidFeedback: {
    minHeight: 17,
    fontFamily: "RalewaySemiBold",
    fontSize: 12,
    lineHeight: 16,
    color: colors.orange,
    textAlign: "center",
  },
  emptyVoidLink: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 4,
    opacity: 0.5,
  },
  emptyVoidLabel: {
    fontFamily: "RalewaySemiBold",
    fontSize: 12,
    color: colors.offWhite,
  },

  // ── Footer (what was About) ─────────────────────────────────────────────
  footer: {
    flexShrink: 0,
    alignItems: "center",
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerVoid: { borderTopColor: "rgba(255,255,255,0.06)" },
  footerGift: { marginBottom: 8 },
  links: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  link: {
    fontFamily: "RalewaySemiBold",
    fontSize: 12,
    color: colors.teal,
    opacity: 0.55,
  },
  linkSeparator: {
    fontFamily: "RalewaySemiBold",
    fontSize: 12,
    color: colors.teal,
    opacity: 0.26,
  },
  credit: {
    fontFamily: "Raleway",
    fontSize: 11,
    color: colors.teal,
    opacity: 0.45,
    letterSpacing: 0.3,
  },

  // ── Empty-void confirmation ─────────────────────────────────────────────
  confirmLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  confirmBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(12, 28, 29, 0.72)",
  },
  confirmCard: {
    zIndex: 1,
    width: "100%",
    maxWidth: 380,
    alignItems: "center",
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: tealAlpha(0.12),
    backgroundColor: colors.white,
    shadowColor: colors.teal,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 22,
    elevation: 16,
  },
  confirmIcon: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    borderRadius: 19,
    backgroundColor: colors.error,
    transform: [{ rotate: "-3deg" }],
  },
  confirmEyebrow: {
    fontFamily: "RalewayBold",
    fontSize: 10,
    lineHeight: 14,
    color: colors.primary,
    letterSpacing: 1.25,
  },
  confirmTitle: {
    marginTop: 3,
    fontFamily: "RalewayBold",
    fontSize: 23,
    lineHeight: 29,
    color: colors.teal,
    textAlign: "center",
  },
  confirmBody: {
    marginTop: 8,
    fontFamily: "Raleway",
    fontSize: 14,
    lineHeight: 21,
    color: colors.teal,
    opacity: 0.66,
    textAlign: "center",
  },
  confirmActions: {
    width: "100%",
    marginTop: 20,
    gap: 9,
  },
  confirmCancel: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: tealAlpha(0.14),
    backgroundColor: tealAlpha(0.035),
  },
  confirmCancelLabel: {
    fontFamily: "RalewayBold",
    fontSize: 13,
    color: colors.teal,
    opacity: 0.72,
  },
  confirmRelease: {
    minHeight: 49,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: colors.error,
    shadowColor: colors.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  confirmReleaseLabel: {
    fontFamily: "RalewayBold",
    fontSize: 14,
    color: colors.white,
  },

});

export default AboutSheet;