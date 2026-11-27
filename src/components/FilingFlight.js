import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";

// Prototype: one small copy of tonight's photo files itself into the signature.
// Absolutely positioned and touch-transparent; the actual dish never moves.
// Also used by SpinScreen for a first Savor Original find (gold border), so
// the user sees where the find went: into the menu's Originals tab.
export default function FilingFlight({ ready, image, sourceRef, targetRef, containerRef, onArrive, borderColor = '#ff9800' }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [points, setPoints] = useState(null);
  const callback = useRef(onArrive); callback.current = onArrive;
  useEffect(() => {
    if (!ready || !image) { if (ready) callback.current?.(); return; }
    let active = true;
    let animation;
    const timer = setTimeout(() => {
      const source = sourceRef.current, target = targetRef.current, container = containerRef.current;
      if (!source || !target || !container) { callback.current?.(); return; }
      container.measureInWindow((cx, cy) => source.measureInWindow((sx, sy, sw, sh) =>
        target.measureInWindow((tx, ty, tw, th) => {
          if (!active) return;
          if (!sw || !sh || !tw || !th) { callback.current?.(); return; }
          setPoints({ x: sx + sw / 2 - cx - 28, y: sy + sh / 2 - cy - 28,
            dx: tx + tw / 2 - sx - sw / 2, dy: ty + th / 2 - sy - sh / 2 });
          // Reset first: on SpinScreen the same instance flies once per new
          // find, and a value left at 1 would finish instantly, invisible.
          progress.setValue(0);
          animation = Animated.timing(progress, { toValue: 1, duration: 950,
            easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
          animation.start(({ finished }) => { if (active && finished) { setPoints(null); callback.current?.(); } });
        })));
    }, 550);
    return () => { active = false; clearTimeout(timer); animation?.stop(); };
  }, [ready, image]);
  if (!points) return null;
  return <Animated.Image pointerEvents="none" accessible={false} source={{ uri: image }}
    style={{ position: 'absolute', zIndex: 20, left: points.x, top: points.y,
      width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor,
      opacity: progress.interpolate({ inputRange: [0, .15, .85, 1], outputRange: [0, 1, 1, 0] }),
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, points.dx] }) },
        { translateY: progress.interpolate({ inputRange: [0, .45, 1], outputRange: [0, points.dy * .7 - 24, points.dy] }) },
        { scale: progress.interpolate({ inputRange: [0, .2, 1], outputRange: [.85, 1, .18] }) },
      ] }} />;
}
