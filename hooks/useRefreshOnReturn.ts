import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

/**
 * Runs `refresh` when the user comes back to this screen: from a screen opened
 * on top of it, or from another app or browser tab. Lists stay mounted under
 * the screens they open, so without this they keep showing old numbers.
 */
export function useRefreshOnReturn(refresh: () => void): void {
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; }, [refresh]);
  const opened = useRef(false);

  useFocusEffect(
    useCallback(() => {
      // The first focus is the screen opening, which loads by itself.
      if (opened.current) latest.current();
      opened.current = true;

      let wasAway = false;
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'background') wasAway = true;
        if (state === 'active' && wasAway) {
          wasAway = false;
          latest.current();
        }
      });
      return () => sub.remove();
    }, []),
  );
}
