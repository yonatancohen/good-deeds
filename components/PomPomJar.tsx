/**
 * Pompom jar — one pompom per point toward the class goal.
 *   sm: closed jar for class cards
 *   lg: open jar for the class screen; new points drop in
 */
import React from 'react';
import { Platform, View } from 'react-native';
import { Colors } from '@/lib/colors';
import { pompomCount } from '@/lib/jarSim';
import { JarStage } from '@/components/JarStage';

export const POMPOM_JAR_SM = { width: 118, height: 130 } as const;
export const POMPOM_JAR_LG = { width: 300, height: 380 } as const;

/** Phones render every pompom as a view, so they get fewer, larger ones. */
const CAPACITY = Platform.OS === 'web' ? { sm: 50, lg: 100 } : { sm: 24, lg: 50 };

export interface PompomJarProps {
  value: number;
  max: number;
  size?: 'sm' | 'lg';
  /** Lid colour on the small jar */
  lid?: string;
  /** Shakes the jar each time this turns true */
  shake?: boolean;
}

export function PompomJar({ value, max, size = 'sm', lid = Colors.accent, shake }: PompomJarProps) {
  const large = size === 'lg';
  // A goal that fits is shown one-to-one, so the jar is full exactly at the goal.
  const capacity = max > 0 ? Math.max(12, Math.min(CAPACITY[size], max)) : CAPACITY[size];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`צנצנת פונפונים: ${value} מתוך ${max} נקודות`}
    >
      <JarStage
        key={capacity}
        {...(large ? POMPOM_JAR_LG : POMPOM_JAR_SM)}
        count={pompomCount(value, max, capacity)}
        capacity={capacity}
        head={large ? 60 : 0}
        lid={large ? undefined : lid}
        interactive={large}
        shake={shake}
      />
    </View>
  );
}
