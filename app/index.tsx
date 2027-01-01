import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useState } from 'react';
import { View, ScrollView, Platform, StyleSheet } from 'react-native';
import { Text } from '@/components/Text';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Users, Star, User } from 'lucide-react-native';
import '@/lib/i18n';
import { usePublicData, ClassWithProgress } from '@/hooks/usePublicData';
import { Colors, DepthPressable } from '@/components/ui';
import { JarTile, JarTileSkeleton, TileGrid } from '@/components/JarTile';
import { PomMascot } from '@/components/PomMascot';
import { DepthShell } from '@/lib/DepthShell';
import { useBreakpoint } from '@/lib/responsive';
import { useAdminLayout } from '@/lib/adminStyles';
import { HEBREW_ROW } from '@/lib/rtlLayout';
import { StaggeredItem } from '@/components/StaggeredItem';

const webPtr = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};
const PANEL_ENTER = FadeInDown.springify().damping(16).stiffness(220);

function PointsPill({ name, credits }: { name: string; credits: number }) {
  return (
    <View style={S.pill} accessible accessibilityLabel={`${name}, ${credits} נקודות`}>
      <View style={S.pillBadge}>
        <Text style={S.pillBadgeText}>{credits}</Text>
      </View>
      <Text style={S.pillName}>{name}</Text>
    </View>
  );
}

// ── Open class: who earned the points ─────────────────────────────────────────
function ClassPanel({ item }: { item: ClassWithProgress }) {
  const remaining = item.goal - item.total;
  return (
    <Animated.View entering={PANEL_ENTER}>
      <DepthShell depth={5} borderRadius={28} color={Colors.brandDeep}>
        <View style={S.panel}>
          <Text style={S.panelTitle}>כיתה {item.class.name}</Text>
          <Text style={S.panelSub}>
            {item.goalReached ? 'הגיעה למטרה, כל הכבוד!' : `עוד ${remaining} פונפונים למטרה`}
          </Text>
          {item.classCredits <= 0 && item.students.length === 0 ? (
            <View style={S.noStudents}>
              <Users size={16} color={Colors.muted} />
              <Text style={S.panelSub}>אין נקודות עדיין</Text>
            </View>
          ) : (
            <View style={S.pillGrid}>
              {item.classCredits > 0 && <PointsPill name="נקודות לכיתה" credits={item.classCredits} />}
              {item.students.map((s) => (
                <PointsPill key={s.id} name={`${s.first_name} ${s.last_name}`} credits={s.credits} />
              ))}
            </View>
          )}
        </View>
      </DepthShell>
    </Animated.View>
  );
}

// ── Main screen ────────────────────────────────────────────────────────────────
export default function PublicScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { data, settings, loading, error } = usePublicData();
  const { isDesktop, isLarge } = useBreakpoint();
  const { pageContent } = useAdminLayout();
  const [openId, setOpenId] = useState<string | null>(null);
  const cols = isLarge ? 4 : isDesktop ? 3 : 2;

  return (
    <SafeAreaView style={S.screen} edges={['top', 'left', 'right']}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={S.scrollBody} showsVerticalScrollIndicator={false}>
        <View style={pageContent}>

          {/* ── Hero ── */}
          <View style={S.topRow}>
            <Text style={S.school} numberOfLines={1}>
              {settings?.school_name ?? t('appName')}
            </Text>
            <DepthPressable
              onPress={() => router.push('/auth/login')}
              style={[S.loginBtn, webPtr]}
              depth={4}
              borderRadius={16}
              accessibilityLabel="כניסה לצוות בית הספר"
              accessibilityRole="link"
            >
              <User size={18} color={Colors.primaryDark} />
              <Text style={S.loginText}>כניסת צוות</Text>
            </DepthPressable>
          </View>
          <View style={[S.hero, isDesktop && S.heroDesktop]}>
            <View style={S.heroText}>
              <Text style={[S.heroTitle, isDesktop && S.heroTitleDesktop]} accessibilityRole="header">
                תפסתי אותך בטוב
              </Text>
              <Text style={S.heroSub}>ביחד אוספים פונפונים ומגיעים למטרה</Text>
              {settings?.current_year ? (
                <Text style={S.heroYear}>שנת לימודים {settings.current_year}</Text>
              ) : null}
            </View>
            {/* Sits behind the tiles, peeking over their top edge */}
            <View style={S.mascot} pointerEvents="none">
              <PomMascot size={isDesktop ? 210 : 158} />
            </View>
          </View>

          {/* ── Classes ── */}
          {loading ? (
            <TileGrid
              items={Array.from({ length: cols * 2 }, (_, i) => i)}
              cols={cols}
              render={() => <JarTileSkeleton onBrand />}
            />
          ) : error ? (
            <View style={S.errorCard}>
              <Text style={S.errorText}>{error}</Text>
            </View>
          ) : data.length === 0 ? (
            <View style={S.empty}>
              <Star size={30} color={Colors.primary} />
              <Text style={S.emptyText}>{t('noClasses')}</Text>
            </View>
          ) : (
            <TileGrid
              items={data}
              cols={cols}
              render={(item, index) => (
                <StaggeredItem index={index} style={{ flexGrow: 1 }}>
                  <JarTile
                    name={item.class.name}
                    grade={item.class.grade}
                    value={item.total}
                    goal={item.goal}
                    prizesWon={item.prizesWonCount}
                    expanded={openId === item.class.id}
                    onPress={() => setOpenId((id) => (id === item.class.id ? null : item.class.id))}
                    onBrand
                  />
                </StaggeredItem>
              )}
              below={(row) => {
                const open = row.find((item) => item.class.id === openId);
                return open ? <ClassPanel key={open.class.id} item={open} /> : null;
              }}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.brand },
  scrollBody: { paddingBottom: 36 },

  topRow: { flexDirection: HEBREW_ROW, alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingTop: 16 },
  school: {
    flexShrink: 1, color: Colors.lilac, fontSize: 16, fontWeight: '600',
    writingDirection: 'rtl', textAlign: 'right',
  },
  loginBtn: {
    flexDirection: HEBREW_ROW, alignItems: 'center', gap: 7,
    height: 44, paddingHorizontal: 15, borderRadius: 16, backgroundColor: Colors.primary,
  },
  loginText: { color: Colors.primaryDark, fontSize: 15, fontFamily: 'Fredoka_600SemiBold', writingDirection: 'rtl' },

  hero: { flexDirection: HEBREW_ROW, alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 14 },
  heroDesktop: { paddingTop: 22 },
  heroText: { flex: 1, paddingBottom: 30 },
  heroTitle: {
    fontSize: 40, lineHeight: 43, color: '#fff',
    fontFamily: 'Fredoka_700Bold', textAlign: 'right', writingDirection: 'rtl',
  },
  heroTitleDesktop: { fontSize: 60, lineHeight: 66 },
  heroSub: { fontSize: 16, lineHeight: 21, color: '#F3E2FD', marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
  heroYear: { fontSize: 14, color: Colors.lilac, marginTop: 4, textAlign: 'right', writingDirection: 'rtl' },
  mascot: { marginBottom: -26, marginRight: -6 },

  panel: { backgroundColor: Colors.card, borderRadius: 28, padding: 20 },
  panelTitle: { fontSize: 22, color: Colors.text, fontFamily: 'Fredoka_700Bold', textAlign: 'right', writingDirection: 'rtl' },
  panelSub: { fontSize: 15, color: Colors.muted, textAlign: 'right', writingDirection: 'rtl' },
  noStudents: { flexDirection: HEBREW_ROW, alignItems: 'center', gap: 7, marginTop: 14 },
  pillGrid: { flexDirection: HEBREW_ROW, flexWrap: 'wrap', gap: 8, marginTop: 14 },
  pill: {
    flexDirection: HEBREW_ROW, alignItems: 'center', gap: 8,
    backgroundColor: Colors.primaryLight, borderRadius: 999,
    paddingVertical: 5, paddingRight: 6, paddingLeft: 14,
  },
  pillBadge: {
    minWidth: 30, height: 30, borderRadius: 15, paddingHorizontal: 7,
    alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary,
  },
  pillBadgeText: { color: Colors.primaryDark, fontSize: 15, fontFamily: 'Fredoka_700Bold' },
  pillName: { color: Colors.primaryDark, fontSize: 15, fontWeight: '600', writingDirection: 'rtl' },

  empty: { alignItems: 'center', paddingVertical: 56, gap: 12 },
  emptyText: { color: '#fff', fontSize: 18, textAlign: 'center', writingDirection: 'rtl', fontFamily: 'Fredoka_600SemiBold' },
  errorCard: { backgroundColor: Colors.dangerLight, borderRadius: 20, padding: 18 },
  errorText: { color: Colors.danger, fontSize: 15, textAlign: 'center', writingDirection: 'rtl' },
});
