import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Serialize writes across mounts so a quick back/reopen cannot read stale ticks.
const writes = new Map();
const save = (key, value) => {
  const next = (writes.get(key) || Promise.resolve()).catch(() => {}).then(() =>
    AsyncStorage.setItem(key, JSON.stringify(value)));
  writes.set(key, next);
  next.finally(() => { if (writes.get(key) === next) writes.delete(key); }).catch(() => {});
};
export default function useShoppingState(recipeId, ingredients) {
  const signature = JSON.stringify(ingredients || []);
  const key = recipeId ? `potluck_shop_v1:${recipeId}` : null;
  const [state, setState] = useState({ checked: {}, showAmounts: false, includePantry: false });
  const [loadedKey, setLoadedKey] = useState(null);
  const current = useRef(state);
  useEffect(() => {
    let active = true;
    setLoadedKey(null);
    const empty = { checked: {}, showAmounts: false, includePantry: false };
    (async () => {
      let value = empty;
      try {
        if (key) {
          await writes.get(key);
          const stored = JSON.parse(await AsyncStorage.getItem(key) || "null");
          if (stored) value = {
            checked: stored.signature === signature && stored.checked && typeof stored.checked === 'object' ? stored.checked : {},
            showAmounts: stored.showAmounts === true, includePantry: stored.includePantry === true,
          };
        }
      } catch {} // Offline/local-only list still works if storage is unavailable.
      if (active) { current.current = value; setState(value); setLoadedKey(`${key}:${signature}`); }
    })();
    return () => { active = false; };
  }, [key, signature]);
  const ready = loadedKey === `${key}:${signature}`;
  const update = change => {
    if (!ready) return;
    const next = change(current.current);
    current.current = next; setState(next);
    if (key) save(key, { ...next, signature });
  };
  return { ...state, ready,
    toggle: name => update(s => ({ ...s, checked: { ...s.checked, [name]: !s.checked[name] } })),
    toggleAmounts: () => update(s => ({ ...s, showAmounts: !s.showAmounts })),
    togglePantry: () => update(s => ({ ...s, includePantry: !s.includePantry })),
  };
}
