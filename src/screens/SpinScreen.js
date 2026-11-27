import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  StyleSheet,
  Animated,
  Easing,
  StatusBar,
  Text,
  Image,
  TouchableOpacity,
  Pressable,
  ScrollView,
  Dimensions,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Icon } from "react-native-paper";
import { useLazyQuery, useApolloClient } from "@apollo/client/react";
import * as haptics from "../lib/haptics";

import {
  colors,
  tealAlpha,
  TEAL_GRADIENT,
  TEAL_SHADOW,
  VOID_GRADIENT,
  ORIGINAL_GOLD,
} from "../constants/colors";
import { getTodaysReading } from "../lib/readings";
import { hasOnboarded, setOnboarded } from "../lib/onboarding";
import {
  banRecipe,
  unbanRecipe,
  getBannedSet,
  hasBanishedBefore,
  markBanishedBefore,
  getBanTally,
  setBanTally,
} from "../lib/banStore";
import {
  banReactionFor,
  banishedAllLine,
  FIRST_BANISH,
  pardonLine,
} from "../lib/banReactions";
import { totalMins, fmtMins, daypartNow } from "../lib/time";
import { decodeRecipe } from "../lib/recipe";
import {
  pick,
  verdictFor,
  IDLE_HEADLINES,
  IDLE_SUBLINES,
  REVEAL_SUBLINES,
  REROLL_LABELS,
} from "../lib/spinCopy";
import { RANDOM_RECIPE, POTLUCK_ORIGINALS } from "../apollo/queries";
import {
  luckForNextSpin,
  recordSpin,
  jackpotLine,
  foundLine,
  JACKPOT_86_LINE,
  JACKPOT_SEALING_LINE,
} from "../lib/luck";
import {
  collectOriginal,
  foundSlugs,
  loadOriginalsSet,
  saveOriginalsSet,
  originalsTotal,
} from "../lib/originalsStore";
import { termVariables, NO_MATCH_LINES, STALE_KICKER, timeTermFor, sameTerms, recipeFitsTerms, mindsClock } from "../lib/terms";
import { loadTerms, saveTerms } from "../lib/termsStore";
import TermsBar from "../components/TermsBar";
import HouseRulesSheet from "../components/HouseRulesSheet";
import { pick as pickLine } from "../lib/spinCopy";
import PotluckButton from "../components/PotluckButton";
import PotluckHeader from "../components/PotluckHeader";
import ComicBackground from "../components/ComicBackground";
import Centerpiece from "../components/Centerpiece";
import TypewriterVerdict from "../components/TypewriterVerdict";
import OnboardingSheet from "../components/OnboardingSheet";
import FilingFlight from "../components/FilingFlight";
import { track } from "../lib/events";

// ── Layout ────────────────────────────────────────────────────────────────────
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const WORDMARK_WIDTH = SCREEN_WIDTH * 0.94;
const WORDMARK_ASPECT = 1500 / 550;
const WORDMARK_HEIGHT = WORDMARK_WIDTH / WORDMARK_ASPECT;
const WORDMARK_COMPACT = 0.55;

const CENTER_SIZE = SCREEN_WIDTH * 0.64;
const SPIN_DURATION = 1800;
// How long the reel holds on gold before a Savor Original is revealed.
const SEALING_MS = 1100;

// The dock's inner height, reserved for every state so the reel above it never
// moves. Tallest state is the revealed one:
//   PotluckButton  8 + 16 + 46 + 16 + 8 = 94  (marginVertical + padding + badge)
//   secondaryRow  12 + 15 + 18 + 15     = 60  (marginTop + padding + label)
// If the dock ever gains or loses a row, this is the number to change.
const DOCK_CONTENT_HEIGHT = 154;

// ── Screen ──────────────────────────────────────────────────────────────────--
export default function SpinScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();

  // Edge-to-edge is mandatory on SDK 54, so this padding is the only thing
  // between the dock and the nav bar. A reported inset of 0 on Android is a bad
  // reading, not a real "no nav bar" — gesture nav reports ~24 and a
  // three-button bar ~48. Falling back to the old 16 floor put the controls
  // under the buttons on older devices, so treat 0 as the button-nav case.
  const navPad =
    Platform.OS === "android" && insets.bottom === 0
      ? 48
      : Math.max(insets.bottom, 16) + 6;

  const [phase, setPhase] = useState("idle"); // idle | spinning | revealed
  const [recipe, setRecipe] = useState(null);
  const [committedId, setCommittedId] = useState(null); // id of today's locked-in pick, if we opened into one
  const [hadPickOnOpen, setHadPickOnOpen] = useState(false); // drives the header's one-shot pulse
  const [booting, setBooting] = useState(true); // gates first paint until the pick read resolves
  const [showOnboarding, setShowOnboarding] = useState(false); // first-run intro, shown once
  const [sessionSpins, setSessionSpins] = useState(0);
  const [seenIds, setSeenIds] = useState([]);
  // 1.1.0: the user's terms (Time + House Rules), remembered between sessions.
  const [terms, setTerms] = useState({ timeId: "any", rules: [], clock: true });
  // For copy picked inside effects that shouldn't re-run when terms change.
  const termsRef = useRef(terms);
  termsRef.current = terms;
  useEffect(() => {
    let alive = true;
    loadTerms().then((t) => alive && setTerms(t));
    return () => { alive = false; };
  }, []);
  const [rulesOpen, setRulesOpen] = useState(false);
  // Terms changed after a reveal: the dish on screen no longer answers the
  // question. It dims, the verdict says so, and Spin becomes the main action.
  const [staleVerdict, setStaleVerdict] = useState(false);
  // The term's voice line replaces the idle subline once the user picks one.
  const [termTouched, setTermTouched] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [revealSub, setRevealSub] = useState(() => pick(REVEAL_SUBLINES));
  const [bannedIds, setBannedIds] = useState([]); // recipe ids sent to the void
  const [hasBanished, setHasBanished] = useState(false); // picks first-run copy
  const [banishing, setBanishing] = useState(false); // the 86 moment (dish struck out)
  const [banishMsg, setBanishMsg] = useState(null); // void-coded line, under the reel
  const [voidPending, setVoidPending] = useState(false);
  const [dockFloor, setDockFloor] = useState(DOCK_CONTENT_HEIGHT);
  const [copy] = useState(() => ({
    idleHeadline: pick(IDLE_HEADLINES),
    idleSubline: pick(IDLE_SUBLINES),
  }));

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const wordmarkScale = useRef(new Animated.Value(1)).current;
  const spinSeq = useRef(0); // invalidates in-flight spins superseded by a newer action
  const bannedIdsRef = useRef([]);
  const banTallyRef = useRef(0); // lifetime bans, drives reaction tier + milestones
  const banishedAtRef = useRef(0);
  const hasPardonedRef = useRef(false);

  // Keep the wheel's exclusion state and The Void in sync. When an ID leaves
  // the void, also remove it from this session's seen list so restoring really
  // does make it eligible for the very next spin.
  const applyBannedIds = useCallback((ids, { releaseSeen = false } = {}) => {
    const next = [...new Set((ids || []).filter(Boolean))];

    if (releaseSeen) {
      const nextSet = new Set(next);
      const restored = bannedIdsRef.current.filter((id) => !nextSet.has(id));
      if (restored.length) {
        const restoredSet = new Set(restored);
        setSeenIds((prev) => prev.filter((id) => !restoredSet.has(id)));
      }
    }

    bannedIdsRef.current = next;
    setBannedIds(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [banned, entry, banishedBefore, tally] = await Promise.all([
        getBannedSet(),
        getTodaysReading(),
        hasBanishedBefore(),
        getBanTally(),
      ]);

      const lockedId =
        entry?.committed && entry?.recipe?.id ? entry.recipe.id : null;

      // Commitment always wins over an old inconsistent void entry. This can
      // only be needed for data created before locked dishes became protected.
      if (lockedId && banned.has(lockedId)) {
        await unbanRecipe(lockedId);
        banned.delete(lockedId);
      }

      if (cancelled) return;
      applyBannedIds([...banned]);
      setCommittedId(lockedId);
      setHasBanished(banishedBefore);
      banTallyRef.current = tally;

      // Reopen straight onto tonight's committed dish. Fate is a moment;
      // commitment is what lasts.
      if (lockedId) {
        const r = entry.recipe;
        // Today's pick is a Savor Original: it's on screen, so it's gold.
        if (r?.potluckOriginal?.slug) {
          setJackpot({ isNew: false, count: 0, total: 0, lifetime: 0, fitsTerms: true });
        }
        setRecipe(r);
        setSeenIds([r.id]);
        setHadPickOnOpen(true);
        setRevealSub(verdictFor(r, { clock: mindsClock(termsRef.current) }));
        setPhase("revealed");
      }
    })()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBooting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [applyBannedIds]);

  // RecipeScreen can lock a dish while this screen remains mounted underneath
  // it. Refresh both commitment and void state whenever the wheel regains focus
  // so the 86 control becomes impossible immediately on return.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        const [banned, entry] = await Promise.all([
          getBannedSet(),
          getTodaysReading(),
        ]);
        const lockedId =
          entry?.committed && entry?.recipe?.id ? entry.recipe.id : null;

        if (lockedId && banned.has(lockedId)) {
          await unbanRecipe(lockedId);
          banned.delete(lockedId);
        }

        if (!active) return;
        applyBannedIds([...banned], { releaseSeen: true });
        setCommittedId(lockedId);
      })().catch(() => {});

      return () => {
        active = false;
      };
    }, [applyBannedIds]),
  );

  // First open ever → the universe introduces itself, once. Checked separately
  // from the reading read so a storage hiccup on one never blocks the other.
  useEffect(() => {
    let cancelled = false;
    hasOnboarded()
      .then((done) => {
        if (!cancelled && !done) setShowOnboarding(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const dismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    setOnboarded();
  }, []);

  const [fetchRecipe, { loading }] = useLazyQuery(RANDOM_RECIPE, {
    fetchPolicy: "no-cache",
  });

  // ── Savor Originals (1.2) ──────────────────────────────────────────────────
  // `jackpot` describes the Original on the reel, or null for a normal dish:
  // { isNew, count, total, lifetime, fitsTerms }. The full set is cached so
  // the "n / total" survives offline and grows as Originals are added.
  const client = useApolloClient();
  const [jackpot, setJackpot] = useState(null);
  const originalsSetRef = useRef([]);
  const refreshOriginalsSet = useCallback(async () => {
    try {
      const { data } = await client.query({ query: POTLUCK_ORIGINALS, fetchPolicy: "no-cache" });
      const list = (data?.potluckOriginals || []).map(decodeRecipe);
      if (list.length) {
        originalsSetRef.current = list;
        saveOriginalsSet(list);
      }
    } catch {
      // Offline: the cached set (below) stands in.
    }
    return originalsSetRef.current;
  }, [client]);
  useEffect(() => {
    loadOriginalsSet().then((cached) => {
      if (!originalsSetRef.current.length) originalsSetRef.current = cached;
    });
    refreshOriginalsSet();
  }, [refreshOriginalsSet]);

  // Dev builds only: long-press the header's dots to make the next spin a
  // jackpot, picked on the device from the real set (unfound first, house
  // rules respected) so no production counter moves. __DEV__ is false in
  // release builds, so this never ships as a working path.
  const devJackpotRef = useRef(false);
  const armDevJackpot = __DEV__
    ? () => {
        devJackpotRef.current = true;
        haptics.success();
      }
    : undefined;
  const devJackpotPick = async (excludeIds, found) => {
    const set = originalsSetRef.current.length ? originalsSetRef.current : await refreshOriginalsSet();
    const fits = set.filter(
      (r) => !excludeIds.includes(r.id) && recipeFitsTerms(r, { timeId: "any", rules: termsRef.current.rules }, 0),
    );
    const unfound = fits.filter((r) => !found.includes(r.potluckOriginal.slug));
    const pool = unfound.length ? unfound : fits;
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  };

  // The shared spin engine. `extraExclude` lets a 86 drop the just-banned dish in
  // the same breath it spins a replacement; `keepCurrentOnFail` decides whether a
  // failed fetch falls back onto the current dish (a reroll) or to idle (a 86,
  // where the current dish is the one we just cast out).
  const runSpin = useCallback(
    ({ extraExclude = [], keepCurrentOnFail = true } = {}) => {
      if (phase === "spinning" || phase === "sealing" || loading) return;

      const seq = ++spinSeq.current;
      setErrorMsg(null);
      setSessionSpins((n) => n + 1);
      setBanishing(false);
      setBanishMsg(null);
      setVoidPending(false);
      setPhase("spinning");

      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 0.94,
          duration: 100,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.back(2)),
          useNativeDriver: true,
        }),
      ]).start();

      const excludeIds = [...seenIds, ...bannedIds, ...extraExclude];
      const forceJackpot = __DEV__ && devJackpotRef.current;
      devJackpotRef.current = false;

      const fetchPromise = Promise.all([luckForNextSpin(), foundSlugs()]).then(
        async ([luck, found]) => {
          if (forceJackpot) {
            const forced = await devJackpotPick(excludeIds, found);
            if (forced) return { data: { randomRecipe: forced } };
          }
          return fetchRecipe({
            variables: {
              excludeIds,
              // Mind the clock off: no daypart, so the server draws any meal.
              ...(mindsClock(terms) ? { daypart: daypartNow() } : {}),
              source: "app",
              ...termVariables(terms.timeId, terms.rules),
              // The jackpot: luck from this device's counts (lib/luck.js);
              // collector mode so an Original can be any Original that fits
              // the House Rules, unfound first.
              ...(luck ? { luck, collector: true, foundOriginals: found } : {}),
            },
          });
        },
      ).then((res) => {
        const img = res?.data?.randomRecipe?.image;
        if (img) Image.prefetch(img).catch(() => {});
        return res;
      });

      const minSpin = new Promise((r) => setTimeout(r, SPIN_DURATION));

      const recover = (msg) => {
        if (seq !== spinSeq.current) return;
        if (!(keepCurrentOnFail && recipe)) setJackpot(null);
        setPhase(keepCurrentOnFail && recipe ? "revealed" : "idle");
        setErrorMsg(msg);
      };

      Promise.all([fetchPromise, minSpin])
        .then(([{ data, error }]) => {
          if (seq !== spinSeq.current) return; // superseded (e.g. an Undo landed)
          if (error)
            return recover(
              "Couldn't reach the server. Check your connection and try again.",
            );
          const picked = decodeRecipe(data?.randomRecipe);
          if (!picked)
            return recover(
              Object.keys(termVariables(terms.timeId, terms.rules)).length
                ? pickLine(NO_MATCH_LINES)
                : bannedIds.length || extraExclude.length
                  ? banishedAllLine()
                  : "The universe drew a blank — spin again.",
            );

          const isOriginal = !!picked.potluckOriginal?.slug;
          // Counts and collection are written before the reveal, so a find is
          // kept even if the user leaves straight away.
          return Promise.all([
            recordSpin(isOriginal),
            isOriginal ? collectOriginal(picked) : null,
          ]).then(([lifetime, collected]) => {
            if (seq !== spinSeq.current) return;
            const fitsTerms = recipeFitsTerms(picked, termsRef.current, totalMins(picked));
            setJackpot(
              isOriginal
                ? {
                    isNew: collected.isNew,
                    count: collected.count,
                    // 0 when the set never loaded; foundLine then omits it.
                    total: originalsSetRef.current.length
                      ? originalsTotal(originalsSetRef.current, collected.count)
                      : 0,
                    lifetime,
                    fitsTerms,
                  }
                : null,
            );
            setRecipe(picked);
            setStaleVerdict(false);
            setSeenIds((prev) => [...prev, picked.id]);
            setRevealSub(
              isOriginal
                ? jackpotLine({ lifetime, isNew: collected.isNew, fitsTerms })
                : verdictFor(picked, { clock: mindsClock(termsRef.current) }),
            );
            if (!isOriginal) {
              setPhase("revealed");
              return;
            }
            // The jackpot beat: the reel stops on gold and holds, silent,
            // on "…hold on. That one's ours." Then the reveal.
            setPhase("sealing");
            setTimeout(() => {
              if (seq === spinSeq.current) setPhase("revealed");
            }, SEALING_MS);
          });
        })
        .catch(() => recover("Something went wrong. Give it another spin."));
    },
    [phase, loading, seenIds, bannedIds, recipe, scaleAnim, fetchRecipe, terms],
  );

  // Done's "Spin again" returns here with a fresh `respin` stamp: spin once,
  // as soon as the wheel has finished booting. Each stamp spins only once.
  const respin = route?.params?.respin;
  const handledRespin = useRef(null);
  useEffect(() => {
    if (!respin || booting || handledRespin.current === respin) return;
    handledRespin.current = respin;
    haptics.tap();
    runSpin();
  }, [respin, booting, runSpin]);

  // Spinning out of a banish is the normal way to leave the moment. The dish
  // still on screen is the one we just cast out, so a failed fetch must land at
  // idle — restoring it un-struck would hand back a "See the recipe" button for
  // something that is now banned.
  const handleSpin = useCallback(() => {
    haptics.tap();
    runSpin({ keepCurrentOnFail: !banishing });
  }, [runSpin, banishing]);

  // 86: a beat, not an ending. No spin, no confirm, no timer — the dish stays on
  // the reel struck out, an angered haptic fires, and a void-coded card takes the
  // stage under it. First banish ever gets the "what have I done" line; every one
  // after gets the cheeky pool. The moment holds until the user spins out of it,
  // so they decide how long the universe gets to sulk.
  const handle86 = useCallback(() => {
    if (
      banishing ||
      !recipe ||
      phase !== "revealed" ||
      loading ||
      recipe.id === committedId
    ) {
      return;
    }
    const victim = recipe;
    const first = !hasBanished;

    // Angered: the reject click.
    haptics.reject();

    // Lifetime, not void size — so restoring a dish and re-banishing it can't
    // replay a milestone you've already heard.
    const count = ++banTallyRef.current;
    setBanTally(count);
    applyBannedIds(
      bannedIdsRef.current.includes(victim.id)
        ? bannedIdsRef.current
        : [...bannedIdsRef.current, victim.id],
    );
    banRecipe(victim).catch(() => {
      applyBannedIds(bannedIdsRef.current.filter((id) => id !== victim.id));
    });
    if (first) {
      setHasBanished(true);
      markBanishedBefore();
    }

    // An Original keeps its place in the collection; it just won't come up
    // again (its id is in the Void like any other).
    setBanishMsg(jackpot ? JACKPOT_86_LINE : first ? FIRST_BANISH : banReactionFor(count));
    banishedAtRef.current = Date.now();
    setBanishing(true); // recipe stays as the struck victim; phase stays "revealed"
    setVoidPending(true); // the header's signature pulses once on open, then dies
  }, [
    banishing,
    recipe,
    phase,
    loading,
    committedId,
    hasBanished,
    applyBannedIds,
    jackpot,
  ]);

  // The way back out. Lives in the exact slot the 86 button occupied, so the
  // finger that just did it doesn't have to go looking. Tally decrements —
  // an undone banish shouldn't burn a milestone line.
  const handleUndo86 = useCallback(() => {
    if (!banishing || !recipe) return;
    const pardoned = recipe;
    haptics.tap();
    banTallyRef.current = Math.max(0, banTallyRef.current - 1);
    setBanTally(banTallyRef.current);
    // No releaseSeen — the dish is still on the reel, so it stays "seen" and
    // can't be handed straight back on the next spin.
    applyBannedIds(bannedIdsRef.current.filter((id) => id !== pardoned.id));
    unbanRecipe(pardoned.id).catch(() => {});
    setBanishing(false);
    setVoidPending(false);
    setBanishMsg(null);
    setRevealSub(
      pardonLine(Date.now() - banishedAtRef.current, !hasPardonedRef.current),
    );
    hasPardonedRef.current = true;
    // Terms may have changed mid-banish; the pardoned dish has to answer to
    // the current ones.
    setStaleVerdict(!recipeFitsTerms(pardoned, terms, totalMins(pardoned)));
  }, [banishing, recipe, applyBannedIds, terms]);

  const handleVoidChange = useCallback(
    (ids) => {
      // The Void is a modal inside the header, not a navigation push, so focus
      // never changes and useFocusEffect never refires. This is the only sync
      // path — and since the banish moment now persists until the next spin,
      // the struck dish can be pardoned from in there while it's still on the
      // reel. If that happens, stop claiming it's gone.
      const settle = (next) => {
        applyBannedIds(next, { releaseSeen: true });
        if (banishing && recipe && !(next || []).includes(recipe.id)) {
          setBanishing(false);
          setBanishMsg(null);
          setStaleVerdict(!recipeFitsTerms(recipe, terms, totalMins(recipe)));
        }
      };

      if (Array.isArray(ids)) {
        settle(ids);
        return;
      }

      getBannedSet()
        .then((set) => settle([...set]))
        .catch(() => {});
    },
    [applyBannedIds, banishing, recipe, terms],
  );

  const handleSeeRecipe = useCallback(() => {
    if (!recipe || banishing) return;
    track("recipe_click");
    navigation.navigate("Recipe", { recipe });
  }, [recipe, banishing, navigation]);

  // Sealing (the jackpot beat) counts as spinning for every control.
  const isSealing = phase === "sealing";
  const isSpinning = phase === "spinning" || isSealing;
  const isRevealed = phase === "revealed" && !!recipe;
  const showOriginal = isRevealed && !!jackpot && !banishing;
  // First-find flight (trial, 27 Nov): a small copy of the photo files itself
  // into the header dots, which are already gold.
  const flightContainerRef = useRef(null);
  const flightSourceRef = useRef(null);
  const flightTargetRef = useRef(null);

  // Once a dish is on screen (first spin, or today's lock on open) the
  // wordmark steps back to ~55% for the session, giving the reel, verdict and
  // meta line the room the terms row took. It never grows back mid-session.
  const compactHeader = isRevealed || sessionSpins > 0;

  // Funnel: one "visit" per app session, and the third spin of a session.
  useEffect(() => { track("visit"); }, []);
  useEffect(() => { if (sessionSpins === 3) track("three_spins"); }, [sessionSpins]);
  useEffect(() => {
    Animated.timing(wordmarkScale, {
      toValue: compactHeader ? WORDMARK_COMPACT : 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // animates layout size
    }).start();
  }, [compactHeader, wordmarkScale]);

  const updateTerms = (next) => {
    if (sameTerms(next, terms)) return;
    // Mid-banish the dish on the reel is already gone, so it can't go stale;
    // the new terms simply apply to the next spin. Undo re-checks them.
    if (isRevealed && !banishing) {
      setStaleVerdict(!recipeFitsTerms(recipe, next, totalMins(recipe)));
    }
    setTerms(next);
    setTermTouched(true);
    setErrorMsg(null);
    saveTerms(next);
  };
  const handleTime = (timeId) => {
    haptics.tick();
    updateTerms({ ...terms, timeId });
  };
  const handleRules = (rules) => updateTerms({ ...terms, rules });
  const handleClock = (clock) => {
    haptics.tick();
    updateTerms({ ...terms, clock });
  };
  const isLocked = isRevealed && recipe?.id === committedId;
  // Mid-banish the reroll copy has to read as an exit, not as another cheeky
  // aside — whichever line the session index happens to have landed on.
  const rerollLabel = banishing
    ? "Spin again"
    : REROLL_LABELS[
        Math.min(Math.max(sessionSpins - 1, 0), REROLL_LABELS.length - 1)
      ];

  const mins = isRevealed ? totalMins(recipe) : 0;
  const timeStr = mins ? fmtMins(mins) : null;
  const yieldStr = isRevealed ? recipe.recipeYield : null;

  return (
    <View ref={flightContainerRef} collapsable={false} style={styles.root}>
      <StatusBar
        barStyle="dark-content"
        translucent
        backgroundColor="transparent"
      />

      {headerHeight > 0 && <ComicBackground headerHeight={headerHeight} />}

      <PotluckHeader
        spinning={isSpinning}
        hasReading={hadPickOnOpen}
        onVoidChange={handleVoidChange}
        onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
        voidPending={voidPending}
        onVoidSeen={() => setVoidPending(false)}
        original={showOriginal}
        onDevLongPress={armDevJackpot}
        filingTargetRef={flightTargetRef}
      />

      <View style={styles.body}>
        {/* Scroll is insurance, not layout. With `flexGrow: 1` on the content
            container this measures and behaves exactly like the plain View it
            replaced — hero stays flex:1, the reel stays centred, nothing moves.
            It only becomes scrollable on a screen too short to hold the tallest
            state, where the alternative was silent clipping. Bounce and
            over-scroll are off so it never feels loose when it isn't needed. */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          <View style={styles.wordmarkSlot}>
            <Animated.Image
              source={require("../../assets/potluck_wordmark.webp")}
              style={{
                width: wordmarkScale.interpolate({ inputRange: [0, 1], outputRange: [0, WORDMARK_WIDTH] }),
                height: wordmarkScale.interpolate({ inputRange: [0, 1], outputRange: [0, WORDMARK_HEIGHT] }),
              }}
              resizeMode="contain"
            />
          </View>

          <View style={styles.hero}>
            {!booting && (
              <Pressable
                onPress={isRevealed ? handleSeeRecipe : handleSpin}
                // Dev builds only: long-press the wheel to replay onboarding.
                onLongPress={__DEV__ ? () => setShowOnboarding(true) : undefined}
                disabled={isSpinning || loading || banishing}
                style={({ pressed }) => [
                  styles.wheelTap,
                  staleVerdict && isRevealed && { opacity: 0.45 },
                  pressed && !isSpinning && { transform: [{ scale: 0.97 }] },
                ]}
              >
                <View ref={flightSourceRef} collapsable={false}>
                <Centerpiece
                  phase={phase}
                  recipe={recipe}
                  size={CENTER_SIZE}
                  banished={banishing}
                  original={showOriginal}
                  firstFind={!!jackpot?.isNew}
                  badge={
                    isRevealed && !banishing && recipe?.id === committedId
                      ? jackpot ? "★ LOCKED IN" : "LOCKED IN"
                      : showOriginal
                        ? "★ SAVOR ORIGINAL"
                        : null
                  }
                />
                </View>
              </Pressable>
            )}

            <View style={styles.content}>
              {booting ? null : banishing ? (
                // No card, no border, no eyebrow. The struck-out reel above
                // already says "banished" and the Undo pill below already says
                // "reversible" — a black slab in between was the third element
                // saying the same thing, and it was the loudest. The reaction is
                // a verdict in a wounded voice, so it goes in the verdict's slot
                // and types itself out with a beat instead of landing all at once.
                <View
                  style={styles.banishBlock}
                  accessibilityLiveRegion="polite"
                  accessibilityRole="alert"
                >
                  <TypewriterVerdict text={banishMsg} tone="void" />
                </View>
              ) : isRevealed ? (
                <>
                  {showOriginal && !staleVerdict ? (
                    // First find: says where it went (and that there's more).
                    <Text style={styles.originalBanner} numberOfLines={1}>
                      {jackpot.isNew ? foundLine(jackpot.count, jackpot.total) : "★ A Savor Original"}
                    </Text>
                  ) : null}
                  <TypewriterVerdict text={staleVerdict ? STALE_KICKER : revealSub} />
                  {(timeStr || yieldStr) && (
                    <View style={styles.metaRow}>
                      {timeStr && (
                        <Text style={styles.metaText}>⏱ {timeStr}</Text>
                      )}
                      {timeStr && yieldStr ? (
                        <View style={styles.metaDot} />
                      ) : null}
                      {yieldStr && (
                        <Text style={styles.metaText} numberOfLines={1}>
                          🍽 {yieldStr}
                        </Text>
                      )}
                    </View>
                  )}
                  {/* A failed reroll keeps the current dish on screen — surface
                    the error *below* the verdict so it reads as "that spin
                    didn't take", not "this dish is broken". */}
                  {errorMsg ? (
                    <Text style={styles.errorLine} numberOfLines={2}>
                      {errorMsg}
                    </Text>
                  ) : null}
                </>
              ) : isSealing ? (
                <Text style={[styles.headline, styles.sealingLine]}>{JACKPOT_SEALING_LINE}</Text>
              ) : isSpinning ? (
                <Text style={styles.headline}>The universe is deciding…</Text>
              ) : errorMsg ? (
                // "You've 86'd everything" runs long — clipping it to two lines
                // ate the punchline.
                <Text style={styles.errorText} numberOfLines={4}>
                  {errorMsg}
                </Text>
              ) : (
                // The subline now lives in the dock, under the Spin button —
                // close to the thing it's talking about, and it fills the slot
                // the reserved shelf leaves empty at idle.
                <Text style={styles.headline}>{copy.idleHeadline}</Text>
              )}
            </View>
          </View>
        </ScrollView>

        {/* The dock. A fixed shelf the controls live on, flush to the bottom
            edge — so the hero above it is a constant size and the reel cannot
            drift when the buttons change. */}
        <View style={[styles.dock, { paddingBottom: navPad }]}>
          {!booting && (
            <TermsBar
              timeId={terms.timeId}
              rules={terms.rules}
              onTime={handleTime}
              onOpenRules={() => setRulesOpen(true)}
              // Live during the 86 moment too: "not that, and I've only got
              // 20 minutes" is exactly when people reach for the terms.
              disabled={isSpinning}
            />
          )}
          <HouseRulesSheet
            visible={rulesOpen}
            rules={terms.rules}
            onChange={handleRules}
            clock={mindsClock(terms)}
            onClockChange={handleClock}
            onClose={() => setRulesOpen(false)}
          />
          <View
            style={styles.dockInner}
            onLayout={(e) => {
              const h = e.nativeEvent.layout.height;
              if (isRevealed && h > dockFloor) setDockFloor(h);
            }}
          >
            {booting ? null : isRevealed && !staleVerdict ? (
              <>
                {/* Nothing moves during a banish — the primary slot keeps its
                  place and just goes dark and dead. The joke is the copy. */}
                <PotluckButton
                  icon={
                    banishing ? "silverware-clean" : "silverware-fork-knife"
                  }
                  title={banishing ? "Gone." : "See the recipe"}
                  subtitle={
                    banishing ? "You did this." : "Ingredients, steps, the lot"
                  }
                  gradientColors={banishing ? VOID_GRADIENT : TEAL_GRADIENT}
                  shadowColor={banishing ? colors.tealDark : TEAL_SHADOW}
                  onPress={handleSeeRecipe}
                  disabled={banishing}
                />
                <View style={styles.secondaryRow}>
                  <TouchableOpacity
                    onPress={handleSpin}
                    style={styles.rerollBtn}
                    activeOpacity={0.7}
                    disabled={isSpinning || loading}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Icon source="refresh" size={18} color={colors.teal} />
                    <Text
                      style={styles.rerollBtnLabel}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                    >
                      {rerollLabel}
                    </Text>
                  </TouchableOpacity>
                  {banishing ? (
                    <TouchableOpacity
                      onPress={handleUndo86}
                      style={styles.undoPill}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      accessibilityRole="button"
                      accessibilityLabel="Undo the 86 — bring this dish back"
                    >
                      <Icon
                        source="undo-variant"
                        size={16}
                        color={colors.primary}
                      />
                      <Text style={styles.undoPillLabel}>Undo</Text>
                    </TouchableOpacity>
                  ) : isLocked ? (
                    <View
                      style={styles.lockedPill}
                      accessibilityRole="text"
                      accessibilityLabel="This recipe is locked in and cannot be 86'd"
                    >
                      <Icon source="lock" size={15} color={colors.teal} />
                      <Text style={styles.lockedPillLabel}>Locked</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={handle86}
                      style={styles.banBtn}
                      activeOpacity={0.7}
                      disabled={isSpinning || loading}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      accessibilityLabel="86 this recipe — banish it from the wheel"
                    >
                      <Text style={styles.banBtnLabel}>86</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            ) : (
              <Animated.View
                style={[styles.ctaWrap, { transform: [{ scale: scaleAnim }] }]}
              >
                <PotluckButton
                  icon="dice-multiple"
                  title="Spin"
                  subtitle={
                    isSpinning
                      ? "The wheel decides…"
                      : "Let the universe pick dinner"
                  }
                  gradientColors={TEAL_GRADIENT}
                  shadowColor={TEAL_SHADOW}
                  onPress={handleSpin}
                  loading={isSpinning}
                />
                {/* Held while spinning so the shelf doesn't twitch mid-spin —
                  the wheel is the thing that should be moving, not the copy. */}
                <View style={styles.dockSublineSlot}>
                  <Text style={styles.dockSubline} numberOfLines={2}>
                    {isSpinning ? " " : termTouched ? timeTermFor(terms.timeId).line : copy.idleSubline}
                  </Text>
                </View>
              </Animated.View>
            )}
          </View>
        </View>
      </View>

      <FilingFlight
        ready={showOriginal && !!jackpot?.isNew}
        image={recipe?.image}
        sourceRef={flightSourceRef}
        targetRef={flightTargetRef}
        containerRef={flightContainerRef}
        borderColor={ORIGINAL_GOLD.amber}
      />

      {!booting && (
        <OnboardingSheet
          visible={showOnboarding}
          onClose={dismissOnboarding}
          rules={terms.rules}
          onRulesChange={handleRules}
        />
      )}
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────--
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.offWhite, overflow: "hidden" },
  // alignItems deliberately absent — centring happens on the ScrollView's
  // content container now; setting it here as well fights the scroll child.
  body: { flex: 1, paddingHorizontal: 16 },
  scroll: { flex: 1, width: "100%" },
  // flexGrow, NOT flex. flexGrow lets the container match the viewport when the
  // content is shorter (so hero's flex:1 still has a height to divide and the
  // reel still centres) while allowing it to exceed the viewport when a state
  // genuinely doesn't fit. `flex: 1` would clamp it to the viewport and we'd be
  // back to clipping.
  scrollContent: { flexGrow: 1, alignItems: "center" },

  wordmarkSlot: { paddingTop: 14, paddingBottom: 4, alignItems: "center" },

  hero: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    // `hero` is flex:1 and centred, so the whole group (reel + this block)
    // re-centres whenever this box changes height — the reel drifts between
    // idle, spinning, revealed and banished, and again mid-reveal as the
    // verdict wraps and the meta row arrives.
    //
    // FIXED height, not minHeight: a floor still lets a tall state grow past it
    // and shunt the reel. One height for every state is the only thing that
    // actually pins it. Anything taller than this box overflows it rather than
    // moving the reel, which is the trade we want.
    //
    // Back to 100 now the banish card is gone: with the reaction typing into
    // the verdict slot, the tallest state is once again a two-line verdict plus
    // the meta row, which is what this number was originally sized for.
    marginTop: 14,
    height: 100,
  },
  headline: {
    fontFamily: "RalewayBold",
    fontSize: 22,
    lineHeight: 28,
    color: colors.teal,
    textAlign: "center",
  },

  sealingLine: { color: ORIGINAL_GOLD.deep },
  originalBanner: {
    fontFamily: "RalewayBold",
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: ORIGINAL_GOLD.deep,
    textAlign: "center",
    marginBottom: 4,
  },

  errorText: {
    fontFamily: "RalewayBold",
    fontSize: 14,
    lineHeight: 20,
    color: colors.error,
    textAlign: "center",
    opacity: 0.9,
  },
  errorLine: {
    fontFamily: "RalewaySemiBold",
    fontSize: 12,
    lineHeight: 16,
    color: colors.error,
    textAlign: "center",
    opacity: 0.8,
    marginTop: 8,
  },

  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  metaText: {
    fontFamily: "RalewaySemiBold",
    fontSize: 13,
    color: colors.teal,
    opacity: 0.6,
  },
  metaDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.teal,
    opacity: 0.35,
    marginHorizontal: 10,
  },

  // ── The dock ──────────────────────────────────────────────────────────────
  // `hero` is flex:1 and this is its sibling, so any height change down here
  // steals space from the hero and re-centres the reel. The revealed state
  // carries a second row the idle and spinning states don't — 60pt taller — so
  // the reel stepped up the moment a dish landed.
  //
  // Reserving the height on `dockInner` rather than on the outer box is the
  // part that matters: RN sizes min/height border-box, so a reservation on the
  // padded outer element gets eaten by its own paddingBottom, which varies with
  // the device's inset. The inner box has no padding, so its height is exactly
  // the height of the controls and nothing else.
  //
  // Full-bleed via negative margins against `body`'s 16pt gutter, so the shelf
  // meets both screen edges while its contents stay on the same grid as the
  // rest of the screen.
  //
  // Deliberately NOT a card: no radius, no shadow, no lift. The rounded, raised
  // version read as a panel bolted onto the screen — one more surface in an app
  // whose whole pitch is that there's nothing to navigate. Flat and edge-to-edge,
  // it's just where the screen ends and the controls begin. The hairline is the
  // only thing marking it, and it's doing structural work (the comic dots run
  // right up to it), not decorative.
  // No explicit width: `body` no longer centres its children, so a definite
  // width would be laid out from the left edge and the negative margins would
  // pull it 32pt off-centre. Letting it stretch means the margin box fills
  // `body` and the bleed lands evenly on both screen edges.
  dock: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingTop: 5,
    backgroundColor: colors.offWhite,
    borderTopWidth: 1,
    borderColor: tealAlpha(0.08),
  },
 dockInner: {
    width: "100%",
    minHeight: DOCK_CONTENT_HEIGHT,
    // flex-start, not center. The primary button is the same element in both
    // states, so it has to occupy the same y in both — centring meant the idle
    // state's shorter content floated it down and it visibly hopped on reveal.
    // The spare idle height goes to the subline slot below instead of pooling
    // under everything as a gap.
    justifyContent: "flex-start",
  },
  ctaWrap: { width: "100%", flex: 1 },
  // Takes whatever's left of the reservation and centres the line inside it, so
  // the idle shelf reads as full rather than top-heavy.
  dockSublineSlot: { flex: 1, justifyContent: "center" },
  dockSubline: {
    fontFamily: "Raleway",
    fontSize: 13,
    lineHeight: 18,
    color: colors.teal,
    opacity: 0.5,
    textAlign: "center",
    paddingHorizontal: 12,
  },

  wheelTap: { alignItems: "center", justifyContent: "center" },

  secondaryRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
    width: "100%",
  },
  rerollBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: tealAlpha(0.22),
    backgroundColor: tealAlpha(0.03),
  },
  rerollBtnLabel: {
    fontFamily: "RalewaySemiBold",
    fontSize: 14,
    color: colors.teal,
    opacity: 0.85,
    textAlign: "center",
    flexShrink: 1,
  },
  lockedPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    paddingVertical: 15,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: tealAlpha(0.13),
    backgroundColor: tealAlpha(0.045),
  },
  lockedPillLabel: {
    fontFamily: "RalewaySemiBold",
    fontSize: 13,
    color: colors.teal,
    opacity: 0.7,
  },
  // Void colourway: the button that sends a dish to the void is already dressed
  // as the void. Same dark ground + orange pairing as the onboarding
  // aside and The Void well, so the whole mechanic reads as one place.
  banBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.tealDark,
  },
  banBtnLabel: {
    fontFamily: "RalewaySemiBold",
    fontSize: 14,
    color: colors.primary,
  },
  // The way back. Same geometry as banBtn so the row never shifts width; orange
  // on the void ground, but at border weight 3 so it reads as the live control
  // in the row rather than the dead stamp it replaced.
  undoPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: colors.primary + "59",
    backgroundColor: colors.tealDark,
  },
  undoPillLabel: {
    fontFamily: "RalewaySemiBold",
    fontSize: 14,
    color: colors.primary,
  },
});
