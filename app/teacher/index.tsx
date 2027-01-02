/**
 * Teacher Home — Class Cards
 *
 * Jar tiles grouped by grade; responsive RTL grid (2–4 columns).
 */

import { Screen } from '@/components/Screen';
import { rememberClass } from '@/lib/classSnapshot';
import React, { useMemo } from 'react';
import {
  View,
  ScrollView,
  ActivityIndicator,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Text } from '@/components/Text';
import { useRouter } from 'expo-router';
import { LogOut, ClipboardList, ShieldCheck } from 'lucide-react-native';

import { AS, useAdminLayout } from '@/lib/adminStyles';
import { Colors, DepthPressable } from '@/components/ui';
import { StaggeredItem } from '@/components/StaggeredItem';
import { JarTile, TileGrid } from '@/components/JarTile';
import { useAuth } from '@/contexts/AuthContext';
import { resolveClassGoal } from '@/lib/classGoal';
import { useSettings } from '@/hooks/useSettings';
import { supabase } from '@/lib/supabase';
import { useRefreshOnReturn } from '@/hooks/useRefreshOnReturn';
import { useTeacherClassesWithProgress } from '@/hooks/useTeacherClassesWithProgress';
import '@/lib/i18n';
import { groupClassesByGrade } from '@/lib/classGrades';
import { BP } from '@/lib/responsive';

import { HEBREW_ROW, HEADER_ROW } from '@/lib/rtlLayout';
// ── Styles ────────────────────────────────────────────────────────────────────
const ptr = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};
const S = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },

  // ── Header (bar shell: AS.header + AS.headerInner) ──
  headerText: { flex: 1 },
  headerTitle: {
    fontSize: 24, fontWeight: '700', color: Colors.primaryDark,
    fontFamily: 'Fredoka_700Bold',
    textAlign: 'right', writingDirection: 'rtl',
  } as any,
  headerSub: {
    fontSize: 14, color: Colors.muted, marginTop: 1,
    textAlign: 'right', writingDirection: 'rtl',
  } as any,
  headerBtns: { flexDirection: HEADER_ROW, gap: 8 },
  headerIconBtn: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center',
  },
  headerBtn: {
    backgroundColor: Colors.card, borderRadius: 16, paddingHorizontal: 14,
    height: 44, flexDirection: HEADER_ROW, alignItems: 'center', gap: 6,
  },
  headerBtnText: { color: Colors.primaryDark, fontSize: 14, fontWeight: '700', fontFamily: 'Fredoka_700Bold' } as any,

  // ── Scroll content ──
  scrollBody: { flexGrow: 1 },
  scrollContent: { width: '100%' },

  // ── Grade sections + card grid ──
  gradeSections: {
    width: '100%',
    paddingTop: 16,
  },
  gradeSection: {
    width: '100%',
    marginTop: 20,
  },
  gradeSectionFirst: {
    marginTop: 0,
  },
  gradeSectionHeader: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  gradeSectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: Colors.primaryDark,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
  } as object,
  gradeSectionLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  // ── Empty state ──
  empty: { alignItems: 'center', paddingVertical: 80, paddingHorizontal: 32 },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17, fontWeight: '700', color: Colors.muted,
    textAlign: 'center', fontFamily: 'Fredoka_700Bold', writingDirection: 'rtl',
  } as any,
  emptyHint: {
    fontSize: 13, color: Colors.outline,
    textAlign: 'center', marginTop: 6, writingDirection: 'rtl',
  } as any,

  // ── Error banner ──
  errorBanner: {
    margin: 16, backgroundColor: Colors.warningSurface,
    borderWidth: 1, borderColor: Colors.primary,
    borderRadius: 16, paddingHorizontal: 20, paddingVertical: 16,
  },
  errorText: {
    color: Colors.warning, fontSize: 14, textAlign: 'center', writingDirection: 'rtl',
  } as any,
});

// ── Component ─────────────────────────────────────────────────────────────────
function gridColumns(screenWidth: number): number {
  if (screenWidth < BP.md) return 2;
  if (screenWidth >= BP.lg) return 4;
  if (screenWidth >= BP.md) return 3;
  return 2;
}

export default function TeacherHome() {
  const router  = useRouter();
  const { user, isAdmin } = useAuth();
  const { settings, refresh: refreshSettings } = useSettings();
  useRefreshOnReturn(refreshSettings);
  const { classes, loading, error } = useTeacherClassesWithProgress();
  const { width: screenWidth } = useWindowDimensions();
  const { isDesktop, pageContent, bottomInset } = useAdminLayout();
  const globalGoal = settings?.global_goal;

  const displayName = useMemo(() => {
    return user?.display_name ?? user?.email?.split('@')[0] ?? 'מורה';
  }, [user]);

  const cols = useMemo(() => gridColumns(screenWidth), [screenWidth]);
  const classGroups = useMemo(() => groupClassesByGrade(classes), [classes]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace('/');
  }

  if (loading) {
    return (
      <Screen style={AS.centered} topColor={Colors.bg}>
        <ActivityIndicator size="large" color={Colors.brand} />
      </Screen>
    );
  }

  return (
    <Screen style={S.screen}>

      {/* ── Header ── */}
      <View style={[AS.header, isDesktop && AS.headerDesktop]}>
        <View style={[AS.headerInner, pageContent]}>
          <View style={S.headerText}>
            <Text style={S.headerTitle}>שלום, {displayName}</Text>
            <Text style={S.headerSub}>
              {settings?.current_year
                ? `הכיתות שלך · שנת ${settings.current_year}`
                : 'הכיתות שלך'}
            </Text>
          </View>
          <View style={S.headerBtns}>
            {isAdmin && (
              <DepthPressable
                onPress={() => router.replace('/admin')}
                style={[S.headerBtn, ptr]}
                depth={5}
                borderRadius={16}
                accessibilityLabel="עבור לתצוגת מנהל"
              >
                <ShieldCheck size={15} color={Colors.primaryDark} />
                <Text style={S.headerBtnText}>תצוגת מנהל</Text>
              </DepthPressable>
            )}
            {user && (
              <DepthPressable
                onPress={handleLogout}
                style={[S.headerIconBtn, ptr]}
                depth={3}
                borderRadius={14}
                accessibilityLabel="התנתק"
              >
                <LogOut size={20} color={Colors.primaryDark} />
              </DepthPressable>
            )}
          </View>
        </View>
      </View>

      {/* ── Body ── */}
      <ScrollView
        contentContainerStyle={S.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        <View style={[pageContent, S.scrollContent, { paddingBottom: 40 + bottomInset }]}>
          {error ? (
            <View style={S.errorBanner}>
              <Text style={S.errorText}>{error}</Text>
            </View>

          ) : classes.length === 0 ? (
            <View style={S.empty}>
              <View style={S.emptyIcon}>
                <ClipboardList size={28} color={Colors.primaryDark} />
              </View>
              <Text style={S.emptyTitle}>אין כיתות עדיין</Text>
              <Text style={S.emptyHint}>
                {settings?.current_year
                  ? `אין כיתות לשנת לימודים ${settings.current_year}. פנה/י למנהל המערכת להוספת כיתות`
                  : 'פנה/י למנהל המערכת להוספת כיתות'}
              </Text>
            </View>

          ) : (
            <View style={S.gradeSections}>
              {classGroups.map(({ grade, items }, sectionIndex) => (
                <View
                  key={grade}
                  style={[S.gradeSection, sectionIndex === 0 && S.gradeSectionFirst]}
                >
                  <View style={S.gradeSectionHeader} accessibilityRole="header">
                    <Text style={S.gradeSectionTitle}>כיתות {grade}</Text>
                    <View style={S.gradeSectionLine} />
                  </View>
                  <TileGrid
                    items={items}
                    cols={cols}
                    render={(item, index) => (
                      <StaggeredItem index={sectionIndex * 4 + index} style={{ flexGrow: 1 }}>
                        <JarTile
                          name={item.class.name}
                          grade={item.class.grade}
                          value={item.totalCredits}
                          goal={resolveClassGoal(item.class, globalGoal)}
                          studentCount={item.studentCount}
                          onPress={() => {
                            rememberClass(item.class.id, {
                              name: item.class.name,
                              total: item.totalCredits,
                              goal: resolveClassGoal(item.class, globalGoal),
                            });
                            router.push({
                              pathname: '/teacher/classId',
                              params: { classId: item.class.id },
                            });
                          }}
                        />
                      </StaggeredItem>
                    )}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
}
