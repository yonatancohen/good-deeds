/** Class tile: the jar fills up with the class's points, so it doubles as the progress bar. */
import React, { useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Trophy, Users } from 'lucide-react-native';
import { Text } from '@/components/Text';
import { Skeleton } from '@/components/ui';
import { PompomJar, POMPOM_JAR_SM } from '@/components/PomPomJar';
import { DepthShell } from '@/lib/DepthShell';
import { lipColor } from '@/lib/cardDepth';
import { Colors } from '@/lib/colors';
import { getClassColorScheme } from '@/lib/classColors';
import { HEBREW_ROW } from '@/lib/rtlLayout';

const ptr = Platform.OS === 'web' ? ({ cursor: 'pointer' } as object) : {};
const GAP = 14;

/** "34 / 50" reads left to right even inside Hebrew text. */
export function scoreText(value: number, goal: number): string {
  return `\u2066${value} / ${goal}\u2069`;
}

export interface JarTileProps {
  name: string;
  grade?: string | null;
  value: number;
  goal: number;
  onPress: () => void;
  /** Set when the tile opens a panel below it */
  expanded?: boolean;
  prizesWon?: number;
  studentCount?: number;
  /** Tile sits on the orchid public page */
  onBrand?: boolean;
}

export function JarTile({
  name, grade, value, goal, onPress, expanded, prizesWon = 0, studentCount, onBrand,
}: JarTileProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const reached = goal > 0 && value >= goal;
  const hover = Platform.OS === 'web'
    ? { onMouseEnter: () => setHovered(true), onMouseLeave: () => { setHovered(false); setPressed(false); } }
    : {};

  return (
    <DepthShell
      depth={7}
      borderRadius={28}
      pressed={pressed || expanded}
      hovered={hovered}
      color={reached ? lipColor(Colors.primary) : onBrand ? Colors.brandDeep : undefined}
      outerStyle={S.outer}
      liftStyle={S.lift}
      {...hover}
    >
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={1}
        style={[S.tile, reached && S.tileReached, ptr]}
        accessibilityRole="button"
        accessibilityLabel={`כיתה ${name}, ${value} מתוך ${goal} נקודות${reached ? ', הגיעה למטרה' : ''}`}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
      >
        <PompomJar value={value} max={goal} lid={getClassColorScheme(grade || name).bg} shake={hovered} />
        <Text style={S.name} numberOfLines={1}>{name}</Text>
        <Text style={reached ? S.reached : S.score}>
          {reached ? 'הגיעה למטרה!' : scoreText(value, goal)}
        </Text>
        {studentCount !== undefined && (
          <View style={S.meta}>
            <Users size={13} color={Colors.muted} />
            <Text style={S.metaText}>{studentCount} תלמידים</Text>
          </View>
        )}
        {prizesWon > 0 && (
          <View style={S.meta}>
            <Trophy size={13} color={Colors.muted} />
            <Text style={S.metaText}>{prizesWon === 1 ? 'זכו בפרס אחד' : `זכו ב-${prizesWon} פרסים`}</Text>
          </View>
        )}
      </TouchableOpacity>
    </DepthShell>
  );
}

export function JarTileSkeleton({ onBrand }: { onBrand?: boolean }) {
  return (
    <DepthShell depth={7} borderRadius={28} color={onBrand ? Colors.brandDeep : undefined} outerStyle={S.outer} liftStyle={S.lift}>
      <View style={S.tile}>
        <Skeleton width={POMPOM_JAR_SM.width - 34} height={POMPOM_JAR_SM.height - 22} style={{ borderRadius: 24, marginVertical: 11 }} />
        <Skeleton width={52} height={22} rounded style={{ marginTop: 8 }} />
        <Skeleton width={70} height={14} rounded style={{ marginTop: 8 }} />
      </View>
    </DepthShell>
  );
}

/** Even columns; `below(row)` renders full width under that row (e.g. an open class). */
export function TileGrid<T>({ items, cols, render, below }: {
  items: T[];
  cols: number;
  render: (item: T, index: number) => React.ReactNode;
  below?: (row: T[]) => React.ReactNode;
}) {
  const rows = Array.from({ length: Math.ceil(items.length / cols) }, (_, r) => items.slice(r * cols, (r + 1) * cols));
  return (
    <View style={{ gap: GAP }}>
      {rows.map((row, r) => (
        <React.Fragment key={r}>
          <View style={S.row}>
            {row.map((item, c) => (
              <View key={c} style={S.cell}>{render(item, r * cols + c)}</View>
            ))}
            {Array.from({ length: cols - row.length }, (_, c) => <View key={`pad-${c}`} style={S.cell} />)}
          </View>
          {below?.(row)}
        </React.Fragment>
      ))}
    </View>
  );
}

const S = StyleSheet.create({
  row: { flexDirection: HEBREW_ROW, gap: GAP, alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
  outer: { flexGrow: 1, marginBottom: 0 },
  lift: { flexGrow: 1 },
  tile: {
    flexGrow: 1,
    backgroundColor: '#FBF6FF',
    borderRadius: 28,
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 16,
    paddingHorizontal: 8,
  },
  tileReached: { backgroundColor: Colors.peach },
  name: {
    fontSize: 27, lineHeight: 32, color: Colors.text, marginTop: 4,
    fontFamily: 'Fredoka_700Bold', writingDirection: 'rtl', textAlign: 'center',
  },
  score: { fontSize: 16, color: Colors.muted, fontFamily: 'Fredoka_600SemiBold', textAlign: 'center' },
  reached: { fontSize: 16, color: Colors.primaryDark, fontFamily: 'Fredoka_600SemiBold', textAlign: 'center', writingDirection: 'rtl' },
  meta: { flexDirection: HEBREW_ROW, alignItems: 'center', gap: 5, marginTop: 6 },
  metaText: { fontSize: 13, fontWeight: '600', color: Colors.muted, writingDirection: 'rtl' },
});
