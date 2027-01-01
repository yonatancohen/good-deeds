import React, { useCallback, useState, useEffect, useRef, useLayoutEffect } from 'react';
import {
  View, TouchableOpacity, ScrollView,
  Platform, StyleSheet, Image, ActivityIndicator,
} from 'react-native';
import { Alert } from '@/lib/alert';
import { Text } from '@/components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import {
  Building2, UserCheck, BookOpen, Gift, Trophy,
  Settings, Globe, LogOut, Users, ChevronLeft,
  GraduationCap, ClipboardList, Star, School,
  AlertCircle, Plus,
} from 'lucide-react-native';
import moment from 'moment';
import 'moment/locale/he';
import '@/lib/i18n';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/hooks/useSettings';
import { supabase } from '@/lib/supabase';
import { Colors, DepthPressable } from '@/components/ui';
import { ScrollReveal } from '@/components/ScrollReveal';
import { useBreakpoint } from '@/lib/responsive';
import { AS, useAdminLayout } from '@/lib/adminStyles';
import { shadow } from '@/lib/shadow';
import { DepthShell } from '@/lib/DepthShell';
import { lipColor } from '@/lib/cardDepth';
import { confirmAction } from '@/lib/confirm';
import { HEBREW_ROW, HEADER_ROW } from '@/lib/rtlLayout';
import type { Tables } from '@/types/supabase';

moment.locale('he');

type ClassRow = Tables<'classes'>;
type GiftRow = Tables<'gifts'>;
type PendingRedemption = {
  id: string;
  redeemed_at: string;
  note: string | null;
  classes: ClassRow | null;
  gifts: GiftRow | null;
};

type ActivityItem = {
  id: string;
  created_at: string;
  text: string;
  sub?: string;
  tone: 'primary' | 'secondary' | 'success';
};

interface MenuTile {
  Icon: React.ComponentType<{ size: number; color: string }>;
  label: string;
  description: string;
  route: string;
  iconBg: string;
  iconColor: string;
}

const MENU: MenuTile[] = [
  { Icon: Building2,     label: 'כיתות',        description: 'הוספה, עריכה ומחיקה של כיתות',             route: '/admin/classes',     iconBg: Colors.secondary, iconColor: '#ffffff' },
  { Icon: GraduationCap, label: 'כיתות ותלמידים', description: 'צפייה, הוספה ומחיקה של תלמידים לפי כיתה', route: '/admin/students',    iconBg: '#6DB6F0',        iconColor: Colors.primaryDark },
  { Icon: UserCheck,     label: 'מורים',         description: 'ניהול מורים והזמנת מורים חדשים',             route: '/admin/teachers',    iconBg: Colors.salmon,    iconColor: Colors.primaryDark },
  { Icon: BookOpen,      label: 'מעשים טובים',  description: 'ניהול רשימת המעשים הטובים ושוויהם',          route: '/admin/deeds',       iconBg: '#FFA36E',        iconColor: Colors.primaryDark },
  { Icon: Gift,          label: 'פרסים',         description: 'ניהול רשימת הפרסים שכיתה יכולה לזכות בהם',   route: '/admin/gifts',       iconBg: Colors.mint,      iconColor: Colors.primaryDark },
  { Icon: Trophy,        label: 'מתנות לכיתה',   description: 'רישום מתנה לכיתה שהגיעה למטרה',               route: '/admin/redemptions', iconBg: Colors.primary,   iconColor: Colors.primaryDark },
  { Icon: ClipboardList, label: 'יומן זיכויים', description: 'צפייה, עריכה ומחיקה של כל הזיכויים',          route: '/admin/credit-log',  iconBg: '#C795E8',        iconColor: Colors.primaryDark },
  { Icon: Settings,      label: 'הגדרות',        description: 'שם בית הספר, שנת לימודים ומטרת נקודות',      route: '/admin/settings',    iconBg: Colors.peach,     iconColor: Colors.primaryDark },
];

const pointer = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

function MenuTileCard({
  tile,
  onPress,
  style,
}: {
  tile: MenuTile;
  onPress: () => void;
  style?: object;
}) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const { Icon } = tile;

  const hoverProps =
    Platform.OS === 'web'
      ? ({
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => {
            setHovered(false);
            setPressed(false);
          },
        } as const)
      : {};

  return (
    <DepthShell
      depth={5}
      borderRadius={20}
      pressed={pressed}
      hovered={hovered}
      outerStyle={style}
      {...hoverProps}
    >
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        activeOpacity={1}
        style={[S.tile, pointer]}
        accessibilityRole="button"
        accessibilityLabel={`${tile.label} — ${tile.description}`}
      >
        <View style={[S.tileIconCircle, { backgroundColor: tile.iconBg }]}>
          <Icon size={24} color={tile.iconColor} />
        </View>
        <Text style={S.tileTitle}>{tile.label}</Text>
        <Text style={S.tileDesc} numberOfLines={2}>
          {tile.description}
        </Text>
      </TouchableOpacity>
    </DepthShell>
  );
}

function PendingRedemptionCard({
  item,
  onMarkFulfilled,
  fulfilling,
}: {
  item: PendingRedemption;
  onMarkFulfilled: () => void;
  fulfilling: boolean;
}) {
  const [hovered, setHovered] = useState(false);

  const hoverProps =
    Platform.OS === 'web'
      ? ({
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
        } as const)
      : {};

  return (
    <DepthShell depth={5} borderRadius={20} hovered={hovered} outerStyle={S.pendingOuter} {...hoverProps}>
      <View style={S.pendingTile}>
          <View style={[S.tileIconCircle, S.pendingIconCircle, { backgroundColor: Colors.primary }]}>
            <Trophy size={24} color={Colors.primaryDark} />
          </View>
          <View style={S.pendingTileText}>
            <Text style={S.pendingTitle} numberOfLines={1}>
              כיתה {item.classes?.name ?? '—'} — {item.gifts?.name ?? 'מתנה'}
            </Text>
            <Text style={S.pendingSub} numberOfLines={1}>
              {item.note
                ? item.note
                : `נרשם ${moment(item.redeemed_at).format('DD/MM/YY')}`}
            </Text>
          </View>
          <FulfillBtn onPress={onMarkFulfilled} disabled={fulfilling} />
        </View>
    </DepthShell>
  );
}

function FulfillBtn({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  const [pressed, setPressed] = useState(false);
  return (
    <DepthShell depth={3} borderRadius={16} pressed={pressed} flat color={lipColor(Colors.primary)}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        disabled={disabled}
        style={[S.fulfillBtn, pointer]}
        accessibilityRole="button"
        accessibilityLabel="סמן כמומש"
        activeOpacity={1}
      >
        {disabled ? (
          <ActivityIndicator size="small" color={Colors.primaryDark} />
        ) : (
          <Text style={S.fulfillBtnText}>סמן כמומש</Text>
        )}
      </TouchableOpacity>
    </DepthShell>
  );
}

function PendingEmptyCard() {
  return (
    <DepthShell depth={5} borderRadius={20} outerStyle={S.pendingOuter}>
      <View style={S.pendingTile}>
          <View style={[S.tileIconCircle, S.pendingIconCircle, { backgroundColor: Colors.surfaceDim }]}>
            <Trophy size={24} color={Colors.muted} />
          </View>
          <View style={S.pendingTileText}>
            <Text style={S.pendingTitle}>אין מתנות למימוש</Text>
            <Text style={S.pendingSub}>כשכיתה תירשם לפרס — תופיע כאן</Text>
          </View>
        </View>
    </DepthShell>
  );
}

const ACTIVITY_DOT: Record<ActivityItem['tone'], string> = {
  primary: Colors.primary,
  secondary: Colors.secondary,
  success: Colors.success,
};

const ACTIVITY_ICON_BG: Record<ActivityItem['tone'], string> = {
  primary: Colors.primaryLight,
  secondary: Colors.secondarySurface,
  success: Colors.successSurface,
};

export default function AdminHomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { settings, refresh } = useSettings();
  const { isDesktop, isLarge, width } = useBreakpoint();
  const { pageContent, contentMaxW, pagePadX } = useAdminLayout();

  const [pendingRedemptions, setPendingRedemptions] = useState<PendingRedemption[]>([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [activeClasses, setActiveClasses] = useState(0);
  const [todayPoints, setTodayPoints] = useState(0);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [fulfillingId, setFulfillingId] = useState<string | null>(null);
  const [splitHeight, setSplitHeight] = useState(0);
  const mainColumnRef = useRef<View>(null);

  const syncSplitHeight = useCallback((height?: number) => {
    if (height != null && height > 0) {
      setSplitHeight(Math.round(height));
      return;
    }
    mainColumnRef.current?.measure((_x, _y, _w, h) => {
      const next = Math.round(h);
      if (next > 0) setSplitHeight(next);
    });
  }, []);

  const menuCols = isDesktop ? 4 : 2;

  const loadDashboard = useCallback(async () => {
    setPendingLoading(true);
    setStatsLoading(true);

    const dayStart = moment().startOf('day').toISOString();
    const dayEnd = moment().endOf('day').toISOString();

    const settingsRes = await supabase
      .from('settings')
      .select('current_year')
      .limit(1)
      .maybeSingle();
    const schoolYear = settingsRes.data?.current_year ?? null;

    let classesQuery = supabase
      .from('classes')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null);
    if (schoolYear) classesQuery = classesQuery.eq('year', schoolYear);

    const [
      pendingRes,
      classesRes,
      studentCreditsRes,
      classCreditsRes,
      activityStudentRes,
      activityClassRes,
    ] = await Promise.all([
      supabase
        .from('redemption_rounds')
        .select('id, redeemed_at, note, classes(*), gifts(*)')
        .eq('fulfilled', false)
        .order('redeemed_at', { ascending: false })
        .limit(50),
      classesQuery,
      supabase
        .from('credit_events')
        .select('amount')
        .gte('created_at', dayStart)
        .lte('created_at', dayEnd),
      supabase
        .from('class_credit_events')
        .select('amount')
        .gte('created_at', dayStart)
        .lte('created_at', dayEnd),
      supabase
        .from('credit_events')
        .select('id, amount, note, created_at, students(first_name, last_name, classes(name))')
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('class_credit_events')
        .select('id, amount, note, created_at, classes(name)')
        .order('created_at', { ascending: false })
        .limit(6),
    ]);

    if (!pendingRes.error) {
      const rows = (pendingRes.data ?? []) as PendingRedemption[];
      setPendingRedemptions(rows.filter((r) => r.classes && !r.classes.deleted_at));
    }
    setPendingLoading(false);

    if (classesRes.error) {
      console.error('classes count:', classesRes.error.message);
      setActiveClasses(0);
    } else {
      setActiveClasses(classesRes.count ?? 0);
    }

    if (studentCreditsRes.error || classCreditsRes.error) {
      console.error(
        'today points:',
        studentCreditsRes.error?.message ?? classCreditsRes.error?.message,
      );
      setTodayPoints(0);
    } else {
      const studentPts = (studentCreditsRes.data ?? []).reduce((s, e) => s + e.amount, 0);
      const classPts = (classCreditsRes.data ?? []).reduce((s, e) => s + e.amount, 0);
      setTodayPoints(studentPts + classPts);
    }

    const feed: ActivityItem[] = [];

    if (!activityStudentRes.error) {
      for (const e of activityStudentRes.data ?? []) {
        const student = e.students as { first_name: string; last_name: string; classes: { name: string } | null } | null;
        const name = student ? `${student.first_name} ${student.last_name}` : 'תלמיד';
        const cls = student?.classes?.name;
        feed.push({
          id: `s-${e.id}`,
          created_at: e.created_at,
          text: `${name} קיבל/ה ${e.amount} נקודות`,
          sub: e.note ?? (cls ? `כיתה ${cls}` : undefined),
          tone: 'success',
        });
      }
    }

    if (!activityClassRes.error) {
      for (const e of activityClassRes.data ?? []) {
        const cls = e.classes as { name: string } | null;
        feed.push({
          id: `c-${e.id}`,
          created_at: e.created_at,
          text: `כיתה ${cls?.name ?? '—'} קיבלה ${e.amount} נקודות`,
          sub: e.note ?? undefined,
          tone: 'secondary',
        });
      }
    }

    feed.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    setActivity(feed.slice(0, 8));
    setStatsLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      loadDashboard();
    }, [loadDashboard]),
  );

  useEffect(() => {
    const channel = supabase
      .channel(`admin-dashboard-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'credit_events' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'class_credit_events' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, loadDashboard)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'redemption_rounds' }, loadDashboard)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadDashboard]);

  useLayoutEffect(() => {
    if (!isLarge) return;
    syncSplitHeight();
    const t = setTimeout(syncSplitHeight, 50);
    return () => clearTimeout(t);
  }, [isLarge, pendingLoading, statsLoading, pendingRedemptions.length, syncSplitHeight]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace('/auth/login');
  }

  function handleMarkFulfilled(r: PendingRedemption) {
    if (!user) return;
    const className = r.classes?.name ?? '—';
    const giftName = r.gifts?.name ?? 'מתנה';
    confirmAction(
      'סימון כמומש',
      `האם לסמן את "${giftName}" לכיתה ${className} כמומש?`,
      async () => {
        setFulfillingId(r.id);
        const { error } = await supabase
          .from('redemption_rounds')
          .update({
            fulfilled: true,
            fulfilled_at: new Date().toISOString(),
            fulfilled_by: user.id,
          })
          .eq('id', r.id);
        setFulfillingId(null);
        if (error) Alert.alert('שגיאה', error.message);
        else loadDashboard();
      },
      'סמן כמומש',
    );
  }

  const menuRows = Array.from(
    { length: Math.ceil(MENU.length / menuCols) },
    (_, i) => MENU.slice(i * menuCols, i * menuCols + menuCols),
  );

  const mobilePadX = isDesktop ? pagePadX : 12;
  const tileWidth = isDesktop
    ? (contentMaxW - pagePadX * 2 - (menuCols - 1) * 16) / menuCols
    : (width - mobilePadX * 2 - 16) / menuCols;

  function renderStats() {
    return (
      <View style={[S.statsRow, isDesktop && S.statsRowDesktop, isLarge && S.statsRowLarge]}>
        <ScrollReveal index={0} style={S.statOuter}>
          <DepthShell depth={4} borderRadius={14} outerStyle={{ flex: 1 }} color={lipColor(Colors.primary)}>
            <View style={[S.statCard, S.statCardPrimary, isDesktop && S.statCardDesktop]}>
              <Star size={isDesktop ? 36 : 26} color={Colors.primaryDark} />
              {statsLoading ? (
                <ActivityIndicator size="small" color={Colors.primaryDark} style={{ marginVertical: 8 }} />
              ) : (
                <Text style={[S.statValue, isDesktop && S.statValueDesktop]}>
                  {todayPoints.toLocaleString('he-IL')}
                </Text>
              )}
              <Text style={S.statLabel}>נקודות היום</Text>
            </View>
          </DepthShell>
        </ScrollReveal>
        <ScrollReveal index={1} style={S.statOuter}>
          <DepthShell depth={4} borderRadius={14} outerStyle={{ flex: 1 }} color={lipColor(Colors.secondaryLight)}>
            <View style={[S.statCard, S.statCardSecondary, isDesktop && S.statCardDesktop]}>
              <School size={isDesktop ? 36 : 26} color={Colors.primaryDark} />
              {statsLoading ? (
                <ActivityIndicator size="small" color={Colors.primaryDark} style={{ marginVertical: 8 }} />
              ) : (
                <Text style={[S.statValue, isDesktop && S.statValueDesktop, { color: Colors.primaryDark }]}>
                  {activeClasses}
                </Text>
              )}
              <Text style={[S.statLabel, { color: Colors.primaryDark }]}>כיתות פעילות</Text>
            </View>
          </DepthShell>
        </ScrollReveal>
      </View>
    );
  }

  function renderPending(compact?: boolean) {
    return (
      <ScrollReveal index={2} style={[S.section, compact && S.sectionCompact]}>
        <View style={S.sectionHeader}>
          <View style={S.sectionTitleRow}>
            <AlertCircle size={20} color={Colors.success} />
            <Text style={S.sectionTitle}>פעולות ממתינות</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/admin/redemptions' as any)}
            style={[S.sectionLink, pointer]}
            accessibilityRole="link"
            accessibilityLabel="פתח את כל המתנות לכיתה"
          >
            <Text style={S.sectionLinkText}>הכל</Text>
            <ChevronLeft size={14} color={Colors.primaryDark} />
          </TouchableOpacity>
        </View>

        {pendingLoading ? (
          <ActivityIndicator
            size="small"
            color={Colors.brand}
            style={{ marginVertical: 16 }}
            accessibilityLabel="טוען מתנות ממתינות"
          />
        ) : pendingRedemptions.length === 0 ? (
          <PendingEmptyCard />
        ) : (
          <View style={S.pendingList}>
            {pendingRedemptions.slice(0, isDesktop ? 3 : 5).map((r, i) => (
              <ScrollReveal key={r.id} index={i + 1}>
                <PendingRedemptionCard
                  item={r}
                  fulfilling={fulfillingId === r.id}
                  onMarkFulfilled={() => handleMarkFulfilled(r)}
                />
              </ScrollReveal>
            ))}
          </View>
        )}
      </ScrollReveal>
    );
  }

  function renderMenuGrid(compact?: boolean) {
    return (
      <ScrollReveal index={3} style={[S.section, compact && S.sectionLast]}>
        <Text style={[S.sectionTitle, S.sectionTitleStandalone]}>ניהול מערכת</Text>
        <View style={[S.grid, isDesktop && { gap: 18 }]}>
          {menuRows.map((row, rowIndex) => (
            <View key={rowIndex} style={[S.gridRow, isDesktop && { gap: 18 }]}>
              {row.map((tile, colIndex) => {
                const staggerIndex = rowIndex * menuCols + colIndex;
                return (
                  <ScrollReveal
                    key={tile.route}
                    index={staggerIndex}
                    style={[
                      { flex: 1, minWidth: 0 },
                      !compact && { width: tileWidth, flex: undefined },
                    ]}
                  >
                    <MenuTileCard
                      tile={tile}
                      onPress={() => router.push(tile.route as any)}
                      style={{ flex: 1, minWidth: 0, width: !compact ? tileWidth : undefined }}
                    />
                  </ScrollReveal>
                );
              })}
              {row.length < menuCols &&
                Array.from({ length: menuCols - row.length }).map((_, j) => (
                  <View key={`pad-${j}`} style={{ flex: 1 }} />
                ))}
            </View>
          ))}
        </View>
      </ScrollReveal>
    );
  }

  function renderActivityTimeline() {
    return (
      <View style={S.activityTimeline}>
        {activity.map((item, idx) => (
          <ScrollReveal key={item.id} index={idx % 8}>
          <View style={S.timelineRow}>
            <View style={S.timelineRail}>
              <View style={[S.timelineDot, { backgroundColor: ACTIVITY_ICON_BG[item.tone] }]}>
                <Plus size={14} color={ACTIVITY_DOT[item.tone]} />
              </View>
              {idx < activity.length - 1 && <View style={S.timelineLine} />}
            </View>
            <View style={S.timelineContent}>
              <Text style={S.timelineText}>{item.text}</Text>
              {item.sub ? <Text style={S.timelineSub}>{item.sub}</Text> : null}
              <Text style={S.timelineTime}>{moment(item.created_at).fromNow()}</Text>
            </View>
          </View>
          </ScrollReveal>
        ))}
      </View>
    );
  }

  function renderActivityLog(sidebar?: boolean) {
    return (
      <ScrollReveal index={4} style={[S.activityPanel, sidebar && S.activityPanelSidebar]}>
        <View style={S.activityHeader}>
          <Text style={S.activityTitle}>יומן פעילות</Text>
          <TouchableOpacity
            onPress={() => router.push('/admin/credit-log' as any)}
            style={pointer}
            accessibilityRole="link"
            accessibilityLabel="פתח את יומן הזיכויים המלא"
          >
            <Text style={S.activityLink}>ראה הכל</Text>
          </TouchableOpacity>
        </View>

        {statsLoading ? (
          <ActivityIndicator size="small" color={Colors.brand} style={{ marginVertical: 24 }} />
        ) : activity.length === 0 ? (
          <Text style={S.activityEmpty}>אין פעילות להצגה עדיין</Text>
        ) : sidebar ? (
          <ScrollView
            style={S.activityTimelineScroll}
            contentContainerStyle={S.activityTimelineScrollContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {renderActivityTimeline()}
          </ScrollView>
        ) : (
          <View style={S.activityList}>
            {activity.map((item, idx) => (
              <ScrollReveal key={item.id} index={idx % 8}>
                <View style={S.activityRow}>
                  <View style={[S.activityDot, { backgroundColor: ACTIVITY_DOT[item.tone] }]} />
                  <Text style={S.activityTime}>{moment(item.created_at).format('HH:mm')}</Text>
                  <Text style={S.activityText} numberOfLines={2}>{item.text}</Text>
                </View>
              </ScrollReveal>
            ))}
          </View>
        )}
      </ScrollReveal>
    );
  }

  function renderPublicLink() {
    return (
      <ScrollReveal index={5}>
      <TouchableOpacity
        onPress={() => router.push('/')}
        style={[S.publicLink, pointer]}
        accessibilityRole="link"
        accessibilityLabel="צפה בדף הציבורי"
      >
        <View style={S.publicIconWrap}>
          <Globe size={22} color={Colors.secondary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={S.publicTitle}>צפה בדף הציבורי</Text>
          <Text style={S.publicSub}>כך רואים ההורים והתלמידים את לוח ההצלחות</Text>
        </View>
        <ChevronLeft size={18} color={Colors.muted} />
      </TouchableOpacity>
      </ScrollReveal>
    );
  }

  return (
    <SafeAreaView style={S.screen} edges={['top']}>

      {/* ── Header ── */}
      <View style={[AS.header, isDesktop && AS.headerDesktop]}>
        <View style={[AS.headerInner, pageContent]}>
          <View style={S.headerBrand}>
            <View style={S.headerAvatarWrap}>
              <Image
                source={require('@/assets/icon.png')}
                style={S.headerAvatar}
                resizeMode="cover"
                accessibilityLabel="תמונת בית הספר"
              />
            </View>
            <View>
              <Text style={S.headerSchool} numberOfLines={1}>
                {settings?.school_name ?? 'תפסתי אותך בטוב'}
              </Text>
              {settings?.current_year && (
                <Text style={S.headerYear}>שנת לימודים {settings.current_year}</Text>
              )}
            </View>
          </View>

          <View style={S.headerActions}>
            <DepthPressable
              onPress={() => router.push('/teacher')}
              style={[S.headerBtn, pointer]}
              depth={5}
              borderRadius={16}
              accessibilityLabel="עבור לתצוגת מורה"
            >
              <Users size={15} color={Colors.primaryDark} />
              <Text style={S.headerBtnText}>תצוגת מורה</Text>
            </DepthPressable>
            <DepthPressable
              onPress={handleLogout}
              style={[S.headerIconBtn, pointer]}
              depth={3}
              borderRadius={14}
              accessibilityLabel="התנתק"
            >
              <LogOut size={18} color={Colors.primaryDark} />
            </DepthPressable>
          </View>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[S.scrollBody, isDesktop && S.scrollBodyDesktop]}
        showsVerticalScrollIndicator={false}
      >
        <View style={[pageContent, !isDesktop && S.scrollContentMobile, S.scrollContent]}>
        <ScrollReveal index={0}>
          <Text style={[S.pageGreeting, isDesktop && S.pageGreetingDesktop]}>
            שלום,{' '}
            <Text style={S.pageGreetingName}>{user?.display_name ?? 'מנהל'}</Text>
          </Text>
        </ScrollReveal>

        {renderStats()}

        {isLarge ? (
          <>
            <View style={S.desktopSplit}>
              <View
                ref={mainColumnRef}
                style={S.desktopMain}
                onLayout={(e) => syncSplitHeight(e.nativeEvent.layout.height)}
              >
                {renderPending(true)}
                {renderMenuGrid(true)}
              </View>
              <View style={[S.desktopSidebar, splitHeight > 0 && { height: splitHeight }]}>
                {renderActivityLog(true)}
              </View>
            </View>
            {renderPublicLink()}
          </>
        ) : (
          <>
            {renderPending()}
            {renderMenuGrid()}
            {renderActivityLog()}
            {renderPublicLink()}
          </>
        )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const S = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },

  // ── Header (bar shell: AS.header + AS.headerInner) ──
  headerBrand: {
    flexDirection: HEADER_ROW,
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  headerAvatarWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
    overflow: 'hidden',
  },
  headerAvatar: { width: '100%', height: '100%' },
  headerSchool: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.primaryDark,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
    textAlign: 'right',
  } as any,
  headerYear: {
    fontSize: 12,
    color: Colors.muted,
    writingDirection: 'rtl',
    textAlign: 'right',
  } as any,
  headerActions: { flexDirection: HEADER_ROW, gap: 8 },
  headerBtn: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 44,
    flexDirection: HEADER_ROW,
    alignItems: 'center',
    gap: 6,
  },
  headerBtnText: {
    color: Colors.primaryDark,
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Fredoka_700Bold',
  } as any,
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Scroll body — RTL wrapper + plain `row` for horizontal bars inside ──
  scrollBody: { flexGrow: 1, paddingBottom: 32 },
  scrollBodyDesktop: { paddingBottom: 48 },
  scrollContent: {
    width: '100%',
  },
  scrollContentMobile: {
    paddingHorizontal: 12,
  },

  pageTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
    textAlign: 'right',
    marginTop: 20,
    marginBottom: 4,
  } as any,
  pageTitleDesktop: { fontSize: 32, marginTop: 28 },
  pageGreeting: {
    fontSize: 17,
    fontWeight: '600',
    color: Colors.muted,
    fontFamily: 'Fredoka_600SemiBold',
    writingDirection: 'rtl',
    textAlign: 'right',
    marginTop: 10,
    marginBottom: 6,
    lineHeight: 22,
  } as any,
  pageGreetingName: {
    fontWeight: '700',
    color: Colors.primaryDark,
    fontFamily: 'Fredoka_700Bold',
  } as any,
  pageGreetingDesktop: {
    fontSize: 22,
    marginTop: 24,
    marginBottom: 12,
  },

  // ── Stats ──
  statsRow: {
    flexDirection: HEBREW_ROW,
    gap: 10,
    marginTop: 4,
    marginBottom: 18,
  },
  statsRowDesktop: { gap: 14, marginTop: 16, marginBottom: 28 },
  statsRowLarge: { gap: 24, marginBottom: 36 },
  statOuter: { flex: 1 },
  statCard: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statCardDesktop: {
    borderRadius: 14,
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  statCardPrimary: { backgroundColor: Colors.primary },
  statCardSecondary: { backgroundColor: Colors.secondaryLight },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.primaryDark,
    fontFamily: 'Fredoka_700Bold',
    marginTop: 4,
  } as any,
  statValueDesktop: {
    fontSize: 28,
    marginTop: 6,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
    opacity: 0.85,
    writingDirection: 'rtl',
    marginTop: 2,
  } as any,

  // ── Sections ──
  section: { marginBottom: 28 },
  sectionCompact: { marginBottom: 20 },
  sectionLast: { marginBottom: 0 },
  sectionHeader: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    width: '100%',
  },
  sectionTitleRow: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
  } as any,
  sectionTitleStandalone: {
    marginBottom: 14,
    textAlign: 'right',
    color: Colors.primaryDark,
  },
  sectionLink: { flexDirection: HEBREW_ROW, alignItems: 'center', gap: 2 },
  sectionLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primaryDark,
    writingDirection: 'rtl',
  } as any,

  // ── Pending redemption cards (menu-tile style) ──
  pendingList: { gap: 14 },
  pendingOuter: {
    paddingBottom: 6,
  },
  pendingTile: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
    minHeight: 88,
  },
  pendingIconCircle: {
    marginBottom: 0,
    flexShrink: 0,
  },
  pendingTileText: {
    flex: 1,
    minWidth: 0,
  },
  pendingTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
    fontFamily: 'Fredoka_700Bold',
  } as any,
  pendingSub: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  } as any,
  fulfillBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 16,
    height: 40,
    paddingHorizontal: 14,
    minWidth: 108,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fulfillBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primaryDark,
    writingDirection: 'rtl',
    fontFamily: 'Fredoka_700Bold',
    textAlign: 'center',
    lineHeight: 18,
    ...(Platform.OS === 'android' ? ({ includeFontPadding: false, textAlignVertical: 'center' } as any) : {}),
  } as any,

  // ── Menu grid (public-page card style) ──
  grid: { gap: 16 },
  gridRow: { flexDirection: HEBREW_ROW, gap: 16, alignItems: 'stretch' },
  tileOuter: {
    marginBottom: 4,
    paddingBottom: 6,
    alignSelf: 'stretch',
  },
  tileLift: {
    borderRadius: 20,
    flex: 1,
  },
  tile: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    overflow: 'hidden',
    height: 172,
  },
  tileIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    ...shadow(Colors.brandDeep, 3, 8, 0.22, 4),
  },
  tileTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
    textAlign: 'center',
    marginBottom: 6,
  } as any,
  tileDesc: {
    fontSize: 12,
    color: Colors.muted,
    writingDirection: 'rtl',
    textAlign: 'center',
    lineHeight: 16,
    height: 32,
  } as any,

  // ── Activity log ──
  activityPanel: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 24,
    flexDirection: 'column',
    overflow: 'hidden',
    ...shadow(Colors.brandDeep, 0, 8, 0.05, 4),
  },
  activityPanelSidebar: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    marginBottom: 0,
  },
  activityHeader: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    width: '100%',
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
  } as any,
  activityLink: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.secondary,
    writingDirection: 'rtl',
  } as any,
  activityEmpty: {
    fontSize: 13,
    color: Colors.muted,
    textAlign: 'center',
    paddingVertical: 24,
    writingDirection: 'rtl',
  } as any,
  activityList: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    overflow: 'hidden',
  },
  activityRow: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(217,194,232,0.35)',
  },
  activityDot: { width: 8, height: 8, borderRadius: 4 },
  activityTime: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.muted,
    minWidth: 36,
    writingDirection: 'rtl',
  } as any,
  activityText: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
  } as any,

  // Timeline (desktop sidebar)
  activityTimelineScroll: { flex: 1, minHeight: 0 },
  activityTimelineScrollContent: { flexGrow: 1 },
  activityTimeline: { gap: 0 },
  timelineRow: {
    flexDirection: HEBREW_ROW,
    gap: 12,
  },
  timelineRail: {
    alignItems: 'center',
    width: 40,
  },
  timelineDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.surfaceDim,
    marginVertical: 2,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 20,
  },
  timelineText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'right',
    writingDirection: 'rtl',
    fontFamily: 'Fredoka_700Bold',
  } as any,
  timelineSub: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  } as any,
  timelineTime: {
    fontSize: 11,
    color: Colors.outline,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 4,
  } as any,

  // ── Desktop split ──
  desktopSplit: {
    flexDirection: HEBREW_ROW,
    gap: 28,
    alignItems: 'flex-start',
  },
  desktopMain: { flex: 2, minWidth: 0 },
  desktopSidebar: {
    flex: 1,
    minWidth: 280,
    position: 'relative',
    overflow: 'hidden',
  },

  // ── Public link ──
  publicLink: {
    marginTop: 20,
    backgroundColor: 'rgba(255,255,255,0.65)',
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(87,26,124,0.25)',
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  publicIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.secondarySurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publicTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primaryDark,
    textAlign: 'right',
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
  } as any,
  publicSub: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 2,
  } as any,
});
