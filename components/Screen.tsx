/**
 * Full-screen page shell. Content runs to the bottom edge of the phone, so
 * scrolling content must end with `useSafeAreaInsets().bottom` of extra space
 * (`listPad` from useAdminLayout already has it).
 */
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, useSafeAreaInsets, type Edges } from 'react-native-safe-area-context';
import { Colors } from '@/lib/colors';

// `bottom: 'off'` is spelled out because on web the library still pads edges that are only left out.
const EDGES: Edges = { top: 'additive', left: 'additive', right: 'additive', bottom: 'off' };

interface ScreenProps {
  style?: StyleProp<ViewStyle>;
  /** Colour behind the phone's status bar. Matches the lilac page header by default. */
  topColor?: string;
  children?: React.ReactNode;
}

export function Screen({ style, topColor = Colors.lilac, children }: ScreenProps) {
  const { top } = useSafeAreaInsets();
  return (
    <SafeAreaView style={[S.fill, style]} edges={EDGES}>
      {top > 0 && <View style={[S.statusBar, { height: top, backgroundColor: topColor }]} />}
      {children}
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  fill: { flex: 1 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0 },
});
