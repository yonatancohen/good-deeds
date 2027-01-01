import { SafeAreaView } from 'react-native-safe-area-context';
import React, { useEffect, useState, useCallback } from 'react';
import { UserCheck, Trash2, Plus, ChevronRight, FileUp, Pencil, Mail, KeyRound } from 'lucide-react-native';
import { Colors, TactileIconBtn, AddBtn } from '@/components/ui';
import { AS, webPointer, useAdminLayout } from '@/lib/adminStyles';
import { useBreakpoint } from '@/lib/responsive';
import { shadow } from '@/lib/shadow';
import {
  View,
  TouchableOpacity,
  ActivityIndicator,
  
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Alert } from '@/lib/alert';
import { Text, TextInput } from '@/components/Text';
import AdminSheet from '@/components/AdminSheet';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import {
  AUTH_EMAIL_RATE_LIMIT_MESSAGE,
  inviteTeacher,
  sendTeacherSetupEmail,
} from '@/lib/teacherInvite';
import { hasTeacherDefaultPassword, resetAllTeacherPasswords, resetTeacherPassword } from '@/lib/teacherPassword';
import { filterClassesByCurrentYear } from '@/lib/schoolYear';
import { confirmAction } from '@/lib/confirm';
import { safeBack } from '@/lib/navigation';
import * as DocumentPicker from 'expo-document-picker';
import {
  IMPORT_FILE_TYPES,
  TEACHERS_IMPORT_BTN,
  TEACHERS_IMPORT_SHEET_TITLE,
  teachersImportA11y,
} from '@/lib/importCopy';
import { IMPORT_DOCUMENT_TYPES, parseImportFileToRows } from '@/lib/spreadsheetImport';
import type { Tables } from '@/types/supabase';

import { HEBREW_ROW } from '@/lib/rtlLayout';
type UserRow = Tables<'users'>;
type ClassRow = Tables<'classes'>;

interface TeacherWithClasses {
  user: UserRow;
  classIds: string[];
}

interface ParsedTeacher {
  display_name: string;
  email: string;
  status: 'new' | 'skip';
}

const S = StyleSheet.create({
  teacherCard: {
    backgroundColor: '#fff', borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 12,
    marginBottom: 8,
    borderWidth: 1, borderColor: 'rgba(217,194,232,0.4)',
    ...shadow(Colors.brandDeep, 0, 8, 0.05, 12),
  },
  teacherTop: { flexDirection: HEBREW_ROW, alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  teacherInfo: { flex: 1, minWidth: 0 },
  teacherName: { fontSize: 15, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' } as any,
  teacherEmail: {
    color: Colors.outline,
    fontSize: 12,
    textAlign: 'right',
    writingDirection: 'rtl',
    marginTop: 1,
  } as any,
  teacherActions: { flexDirection: HEBREW_ROW, gap: 6, flexShrink: 0 },
  assignBtn: {
    backgroundColor: Colors.surface, borderRadius: 14, paddingHorizontal: 12, height: 44,
    flexDirection: HEBREW_ROW, alignItems: 'center', gap: 6,
  },
  assignBtnText: { color: Colors.muted, fontSize: 12, fontWeight: '600' } as any,
  classChipRow: { flexDirection: HEBREW_ROW, flexWrap: 'wrap', gap: 6 },
  classChip: {
    backgroundColor: Colors.primaryLight, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4,
  },
  classChipText: { color: Colors.brand, fontSize: 12, fontWeight: '600' } as any,
  noClass: { color: Colors.outline, fontSize: 12, writingDirection: 'rtl' } as any,
  assignSub: { color: Colors.outline, fontSize: 13, textAlign: 'right', marginBottom: 4, writingDirection: 'rtl' } as any,
  assignHint: { color: Colors.outline, fontSize: 12, textAlign: 'right', marginBottom: 12, writingDirection: 'rtl' } as any,
  classRow: {
    flexDirection: HEBREW_ROW, alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, marginBottom: 8, borderRadius: 12, borderWidth: 1, minHeight: 44,
  },
  classRowActive:   { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  classRowInactive: { backgroundColor: '#fff', borderColor: Colors.border },
  classRowText: { fontWeight: '600', fontSize: 14, writingDirection: 'rtl' } as any,
  classRowTextActive:   { color: Colors.brand },
  classRowTextInactive: { color: Colors.text },
  checkbox: {
    width: 20, height: 20, borderRadius: 4, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
  },
  checkboxActive:   { backgroundColor: Colors.primary, borderColor: Colors.primary },
  checkboxInactive: { borderColor: Colors.border },
  checkmark: { color: Colors.primaryDark, fontSize: 11, fontWeight: '700' } as any,
  selectAllRow: {
    flexDirection: HEBREW_ROW, alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, marginBottom: 10,
    borderRadius: 12, borderWidth: 1.5, borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  selectAllText:       { fontWeight: '700', fontSize: 14, color: Colors.brand, writingDirection: 'rtl' } as any,
  selectAllTextActive: { color: Colors.brand },

  // CSV import
  csvPickBtn: {
    backgroundColor: '#fff', borderWidth: 2, borderStyle: 'dashed', borderColor: Colors.border,
    borderRadius: 16, paddingVertical: 36, alignItems: 'center', marginBottom: 12,
  },
  csvPickIcon: {
    width: 56, height: 56, backgroundColor: Colors.primaryLight,
    borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 10,
  },
  csvPickTitle: { color: Colors.text, fontWeight: '600', fontSize: 15, writingDirection: 'rtl' } as any,
  csvPickSub: { color: Colors.outline, fontSize: 12, marginTop: 4, writingDirection: 'rtl' } as any,
  csvInfoBanner: {
    backgroundColor: Colors.secondarySurface, borderWidth: 1, borderColor: Colors.border,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12,
  },
  csvInfoText: { color: Colors.secondary, fontSize: 12, textAlign: 'right', writingDirection: 'rtl' } as any,
  csvErrorBanner: {
    backgroundColor: Colors.dangerLight, borderWidth: 1, borderColor: Colors.dangerBorder,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12,
  },
  csvErrorText: { color: Colors.danger, fontSize: 13, textAlign: 'right', writingDirection: 'rtl' } as any,
  csvSummaryRow: { flexDirection: HEBREW_ROW, gap: 10, marginBottom: 12 },
  csvSummaryCard: { flex: 1, borderRadius: 12, borderWidth: 1, paddingVertical: 10, alignItems: 'center' },
  csvSummaryNew:  { backgroundColor: Colors.successSurface, borderColor: Colors.successLight },
  csvSummarySkip: { backgroundColor: Colors.surface, borderColor: Colors.border },
  csvSummaryNum: { fontSize: 24, fontWeight: '700', marginBottom: 2 } as any,
  csvSummaryNumNew:  { color: Colors.success },
  csvSummaryNumSkip: { color: Colors.outline },
  csvSummaryLabel: { fontSize: 11, fontWeight: '600' } as any,
  csvSummaryLabelNew:  { color: Colors.success },
  csvSummaryLabelSkip: { color: Colors.outline },
  csvTable: {
    backgroundColor: '#fff', borderRadius: 14, borderWidth: 1,
    borderColor: Colors.surface, overflow: 'hidden', marginBottom: 12,
  },
  csvTableHead: {
    flexDirection: HEBREW_ROW, justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 8, backgroundColor: Colors.bg,
    borderBottomWidth: 1, borderBottomColor: Colors.surface,
  },
  csvTableHeadText: { color: Colors.muted, fontSize: 12, fontWeight: '700', writingDirection: 'rtl' } as any,
  csvTableRow: {
    flexDirection: HEBREW_ROW, alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: Colors.bg,
  },
  csvRowName: { color: Colors.text, fontSize: 14, fontWeight: '600', writingDirection: 'rtl' } as any,
  csvRowEmail: { color: Colors.outline, fontSize: 12, writingDirection: 'rtl' } as any,
  csvBadgeNew:  { backgroundColor: Colors.successSurface, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  csvBadgeSkip: { backgroundColor: Colors.surface, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  csvBadgeTextNew:  { color: Colors.success, fontSize: 11, fontWeight: '700' } as any,
  csvBadgeTextSkip: { color: Colors.outline, fontSize: 11, fontWeight: '600' } as any,
});

export default function AdminTeachersScreen() {
  const { listPad, pageContent } = useAdminLayout();
  const { isDesktop } = useBreakpoint();
  const { t } = useTranslation();
  const router = useRouter();
  const [teachers, setTeachers] = useState<TeacherWithClasses[]>([]);
  const [classes, setClasses]   = useState<ClassRow[]>([]);
  const [loading, setLoading]   = useState(true);

  const [inviteVisible, setInviteVisible] = useState(false);
  const [inviteEmail, setInviteEmail]     = useState('');
  const [inviteName, setInviteName]       = useState('');
  const [inviting, setInviting] = useState(false);

  const [editVisible, setEditVisible] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<UserRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // CSV import
  const [csvVisible,    setCsvVisible]    = useState(false);
  const [csvPreview,    setCsvPreview]    = useState<ParsedTeacher[] | null>(null);
  const [csvPickError,  setCsvPickError]  = useState<string | null>(null);
  const [csvImporting,  setCsvImporting]  = useState(false);

  const [assignTeacher, setAssignTeacher] = useState<UserRow | null>(null);
  const [selectedClasses, setSelectedClasses] = useState<Set<string>>(new Set());
  const [assigning, setAssigning] = useState(false);
  const [passwordEmailSendingId, setPasswordEmailSendingId] = useState<string | null>(null);
  const [hasDefaultPassword, setHasDefaultPassword] = useState(false);
  useEffect(() => {
    hasTeacherDefaultPassword().then((res) => setHasDefaultPassword(res.ok && res.isSet));
  }, []);
  const [resettingPasswords, setResettingPasswords] = useState(false);
  const [resettingTeacherId, setResettingTeacherId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [usersRes, classesRes, accessRes, settingsRes] = await Promise.all([
      supabase.from('users').select('*').eq('role', 'teacher').is('deleted_at', null).order('display_name'),
      supabase.from('classes').select('*').is('deleted_at', null).order('name'),
      supabase.from('user_class_access').select('*'),
      supabase.from('settings').select('current_year').limit(1).maybeSingle(),
    ]);

    if (!usersRes.error && !classesRes.error && !accessRes.error) {
      const accessMap = new Map<string, string[]>();
      for (const a of (accessRes.data ?? [])) {
        if (!accessMap.has(a.user_id)) accessMap.set(a.user_id, []);
        accessMap.get(a.user_id)!.push(a.class_id);
      }
      setTeachers((usersRes.data ?? []).map((u) => ({ user: u, classIds: accessMap.get(u.id) ?? [] })));
      setClasses(
        filterClassesByCurrentYear(
          classesRes.data ?? [],
          settingsRes.data?.current_year,
        ),
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  function closeInviteSheet() {
    setInviteVisible(false);
    setInviteEmail('');
    setInviteName('');
  }

  function openInviteSheet() {
    setInviteEmail('');
    setInviteName('');
    setInviteVisible(true);
  }

  function closeEditSheet() {
    setEditVisible(false);
    setEditingTeacher(null);
    setEditName('');
    setEditEmail('');
  }

  async function handleInvite() {
    if (!inviteEmail.trim() || !inviteName.trim()) {
      Alert.alert('שגיאה', 'יש למלא שם ואימייל');
      return;
    }
    setInviting(true);

    try {
      const result = await inviteTeacher({
        email: inviteEmail,
        displayName: inviteName,
      });

      const teacherAdded =
        result.ok || (!result.ok && 'teacherCreated' in result && result.teacherCreated);

      if (teacherAdded) {
        await loadData();
        closeInviteSheet();
      }

      if (!result.ok) {
        Alert.alert(
          result.rateLimited ? 'מגבלת שליחת מיילים' : 'לא הושלם',
          result.message,
        );
        return;
      }

      const title = result.rateLimited
        ? '⚠️ המורה נוסף — מגבלת מיילים'
        : result.emailSent || result.passwordReady
          ? '✅ המורה נוסף'
          : result.passwordReady === false
            ? '⚠️ המורה נוסף — בעיה בסיסמה'
            : '⚠️ המורה נוסף — בעיה במייל';
      Alert.alert(
        title,
        result.adminHint ? `${result.message}\n\n${result.adminHint}` : result.message,
      );
    } finally {
      setInviting(false);
    }
  }

  async function handlePickTeacherCsv() {
    setCsvPickError(null);
    setCsvPreview(null);
    const result = await DocumentPicker.getDocumentAsync({
      type: [...IMPORT_DOCUMENT_TYPES],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    try {
      const rows = await parseImportFileToRows(asset.uri, {
        name: asset.name,
        mimeType: asset.mimeType,
      });
      const normalized = rows.map((r) => ({
        display_name: (r.display_name ?? r['שם מלא'] ?? r.name ?? r['שם'] ?? '').trim(),
        email: (r.email ?? r['אימייל'] ?? '').trim().toLowerCase(),
      })).filter((r) => r.display_name && r.email);

      if (normalized.length === 0) {
        setCsvPickError('לא נמצאו שורות תקינות. עמודות נדרשות: שם מלא, אימייל');
        return;
      }

      const { data: existingUsers } = await supabase.from('users').select('email');
      const existingEmails = new Set((existingUsers ?? []).map((u) => u.email.toLowerCase()));

      setCsvPreview(
        normalized.map((r) => ({
          display_name: r.display_name,
          email: r.email,
          status: existingEmails.has(r.email) ? ('skip' as const) : ('new' as const),
        })),
      );
    } catch (err: unknown) {
      setCsvPickError(
        `שגיאה בפענוח הקובץ: ${err instanceof Error ? err.message : 'שגיאה'}`,
      );
    }
  }

  async function handleImportTeachers() {
    if (!csvPreview) return;
    const toCreate = csvPreview.filter(r => r.status === 'new');
    if (toCreate.length === 0) { Alert.alert('', 'כל המורים בקובץ כבר קיימים במערכת'); return; }

    setCsvImporting(true);
    let created = 0;
    const errors: string[] = [];
    let hitRateLimit = false;
    let anyEmailSent = false;

    for (const teacher of toCreate) {
      const result = await inviteTeacher({
        email: teacher.email,
        displayName: teacher.display_name,
      });
      if (!result.ok) {
        errors.push(`${teacher.email}: ${result.message}`);
        if (result.rateLimited) {
          hitRateLimit = true;
          break;
        }
        continue;
      }
      if (!result.emailSent && !result.passwordReady) {
        const problem = result.passwordReady === false ? 'נוסף ללא סיסמה' : 'נוסף ללא מייל';
        errors.push(`${teacher.email}: ${problem} — ${result.message}`);
        if (result.rateLimited) {
          hitRateLimit = true;
          break;
        }
      }
      if (result.emailSent) anyEmailSent = true;
      created++;
    }

    setCsvImporting(false);

    if (hitRateLimit) {
      const progress =
        created > 0 ? `\n\n${created} מורים נוספו לפני שהמערכת עצרה את השליחה.` : '';
      Alert.alert('מגבלת שליחת מיילים', `${AUTH_EMAIL_RATE_LIMIT_MESSAGE}${progress}`);
    } else if (errors.length > 0) {
      Alert.alert('חלק מהייבוא נכשל', errors.slice(0, 5).join('\n'));
    }
    if (created > 0) {
      setCsvVisible(false);
      setCsvPreview(null);
      const emailNote =
        errors.length > 0
          ? `\n\nשימו לב: ${errors.length} שורות עם בעיות (כולל מייל שלא נשלח).`
          : !anyEmailSent
            ? '\n\nהם יכולים להיכנס עם האימייל וסיסמת בית הספר.'
            : '\n\nאם מייל לא מגיע — בדקו ספאם והגדרות Supabase (ראו DEPLOY.md).';
      Alert.alert('✅', `${created} מורים נוספו.${emailNote}`);
      loadData();
    }
  }

  function openEdit(teacher: UserRow) {
    setEditingTeacher(teacher);
    setEditName(teacher.display_name);
    setEditEmail(teacher.email);
    setEditVisible(true);
  }

  async function handleSaveEdit() {
    if (!editingTeacher) return;
    if (!editName.trim() || !editEmail.trim()) {
      Alert.alert('שגיאה', 'יש למלא שם ואימייל');
      return;
    }
    setEditSaving(true);
    const { error } = await supabase.rpc('admin_update_teacher', {
      p_user_id: editingTeacher.id,
      p_display_name: editName.trim(),
      p_email: editEmail.trim().toLowerCase(),
    });
    setEditSaving(false);
    if (error) {
      const msg =
        error.message.includes('email already in use') ? 'כתובת האימייל כבר בשימוש' :
        error.message.includes('invalid email') ? 'כתובת אימייל לא תקינה' :
        error.message;
      Alert.alert('שגיאה', msg);
      return;
    }
    closeEditSheet();
    loadData();
  }

  function openAssign(teacher: UserRow, currentClassIds: string[]) {
    setAssignTeacher(teacher);
    setSelectedClasses(new Set(currentClassIds));
  }

  async function handleSaveAssignment() {
    if (!assignTeacher) return;
    setAssigning(true);
    const { error: delError } = await supabase.from('user_class_access').delete().eq('user_id', assignTeacher.id);
    if (delError) { setAssigning(false); Alert.alert('שגיאה', delError.message); return; }

    if (selectedClasses.size > 0) {
      const inserts = Array.from(selectedClasses).map((cid) => ({ user_id: assignTeacher.id, class_id: cid }));
      const { error: insError } = await supabase.from('user_class_access').insert(inserts);
      if (insError) { setAssigning(false); Alert.alert('שגיאה', insError.message); return; }
    }

    setAssigning(false);
    setAssignTeacher(null);
    loadData();
  }

  function toggleClass(classId: string) {
    setSelectedClasses((prev) => {
      const next = new Set(prev);
      if (next.has(classId)) next.delete(classId);
      else next.add(classId);
      return next;
    });
  }

  function toggleAllClasses() {
    if (selectedClasses.size === classes.length) {
      setSelectedClasses(new Set());
    } else {
      setSelectedClasses(new Set(classes.map((c) => c.id)));
    }
  }

  async function handleDeleteTeacher(teacher: UserRow) {
    confirmAction(
      t('areYouSure'),
      `למחוק את המורה ${teacher.display_name}?`,
      async () => {
        const { error } = await supabase
          .from('users')
          .update({ deleted_at: new Date().toISOString() })
          .eq('id', teacher.id);
        if (error) Alert.alert('שגיאה', error.message);
        else loadData();
      },
    );
  }

  function handleSendPasswordEmail(teacher: UserRow) {
    confirmAction(
      'שליחת מייל איפוס סיסמה',
      `לשלוח ל-${teacher.display_name} (${teacher.email}) קישור לקביעת סיסמה?`,
      async () => {
        setPasswordEmailSendingId(teacher.id);
        const result = await sendTeacherSetupEmail(teacher.email);
        setPasswordEmailSendingId(null);
        if (!result.ok) {
          Alert.alert(
            result.rateLimited ? 'מגבלת שליחת מיילים' : 'לא נשלח',
            result.message,
          );
          return;
        }
        Alert.alert(
          '✅ נשלח',
          `נשלח מייל ל-${teacher.email} עם קישור לקביעת סיסמה.\n\nאפשר לשלוח שוב בכל עת מאותו כפתור.`,
        );
      },
      'שלח',
    );
  }

  function handleResetTeacherPassword(teacher: UserRow) {
    confirmAction(
      'איפוס סיסמה',
      `לאפס את הסיסמה של ${teacher.display_name} לסיסמת בית הספר?`,
      async () => {
        setResettingTeacherId(teacher.id);
        const result = await resetTeacherPassword(teacher.id);
        setResettingTeacherId(null);
        if (!result.ok) {
          Alert.alert('שגיאה', result.message);
          return;
        }
        Alert.alert(
          '✅ עודכן',
          `${teacher.display_name} יכול להיכנס עם ${teacher.email} וסיסמת בית הספר.`,
        );
      },
      'אפס סיסמה',
    );
  }

  function handleResetAllTeacherPasswords() {
    confirmAction(
      'איפוס סיסמאות לכל המורים',
      `לאפס את הסיסמה של כל המורים (לא מנהלים) לסיסמת בית הספר?\n\nהמורים יצטרכו להתחבר מחדש.`,
      async () => {
        setResettingPasswords(true);
        const result = await resetAllTeacherPasswords();
        setResettingPasswords(false);
        if (!result.ok) {
          Alert.alert(
            'שגיאה',
            result.message,
          );
          return;
        }
        Alert.alert(
          '✅ עודכן',
          `עודכנו ${result.count} מורים לסיסמת בית הספר.`,
        );
      },
      'אפס הכל',
    );
  }

  return (
    <SafeAreaView style={AS.screen}>
      <View style={AS.header}>
        <View style={[AS.headerInner, pageContent]}>
          <View style={AS.headerLeft}>
            <TactileIconBtn onPress={() => safeBack(router, '/admin')} style={AS.backBtn} accessibilityLabel="חזרה">
              <ChevronRight size={20} color={Colors.primaryDark} />
            </TactileIconBtn>
            <Text style={AS.headerTitle} accessibilityRole="header">{t('teachers')}</Text>
          </View>
          <View style={{ flexDirection: HEBREW_ROW, gap: 8 }}>
            {teachers.length > 0 && (
              <AddBtn
                onPress={() => {
                  if (resettingPasswords) return;
                  handleResetAllTeacherPasswords();
                }}
                light
                accessibilityLabel={`אפס סיסמאות כל המורים לסיסמת בית הספר`}
              >
                {resettingPasswords ? (
                  <ActivityIndicator size="small" color={Colors.primaryDark} />
                ) : (
                  <KeyRound size={18} color={Colors.primaryDark} />
                )}
                {isDesktop && (
                  <Text style={AS.addBtnText}>אפס סיסמאות</Text>
                )}
              </AddBtn>
            )}
            {isDesktop && (
              <AddBtn
                onPress={() => { setCsvVisible(true); setCsvPreview(null); setCsvPickError(null); }}
                light
                accessibilityLabel={teachersImportA11y}
              >
                <FileUp size={18} color={Colors.primaryDark} />
                <Text style={AS.addBtnText}>{TEACHERS_IMPORT_BTN}</Text>
              </AddBtn>
            )}
            <AddBtn onPress={openInviteSheet} accessibilityLabel="הוסף מורה חדש" />
          </View>
        </View>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={Colors.brand} style={{ marginTop: 48 }} accessibilityLabel="טוען מורים" />
      ) : (
        <ScrollView style={AS.list} contentContainerStyle={listPad}>
          <View style={pageContent}>
            {teachers.length === 0 ? (
              <View style={AS.emptyWrap}>
                <View style={[AS.emptyIcon, { backgroundColor: Colors.secondarySurface }]}><UserCheck size={28} color={Colors.secondary} /></View>
                <Text style={AS.emptyTitle}>אין מורים עדיין</Text>
                <Text style={AS.emptyHint}>לחץ על "+ הוספה" כדי להוסיף.</Text>
              </View>
            ) : (
              teachers.map(({ user }) => {
                return (
                  <View key={user.id} style={S.teacherCard} accessibilityLabel={`מורה: ${user.display_name}`}>
                    <View style={S.teacherTop}>
                      <View style={S.teacherInfo}>
                        <Text style={S.teacherName} numberOfLines={1}>
                          {user.display_name}
                        </Text>
                        <Text
                          style={S.teacherEmail}
                          numberOfLines={1}
                          ellipsizeMode="middle"
                        >
                          {user.email}
                        </Text>
                      </View>
                      <View style={S.teacherActions}>
                        <TactileIconBtn
                          onPress={() => {
                            if (resettingTeacherId) return;
                            handleResetTeacherPassword(user);
                          }}
                          style={AS.iconBtn}
                          accessibilityLabel={`אפס סיסמה של ${user.display_name} לסיסמת בית הספר`}
                        >
                          {resettingTeacherId === user.id ? (
                            <ActivityIndicator size="small" color={Colors.primaryDark} />
                          ) : (
                            <KeyRound size={16} color={Colors.primaryDark} />
                          )}
                        </TactileIconBtn>
                        <TactileIconBtn
                          onPress={() => {
                            if (passwordEmailSendingId) return;
                            handleSendPasswordEmail(user);
                          }}
                          style={AS.iconBtn}
                          accessibilityLabel={`שלח מייל איפוס סיסמה ל${user.display_name}`}
                        >
                          {passwordEmailSendingId === user.id ? (
                            <ActivityIndicator size="small" color={Colors.secondary} />
                          ) : (
                            <Mail size={16} color={Colors.secondary} />
                          )}
                        </TactileIconBtn>
                        <TactileIconBtn
                          onPress={() => openEdit(user)}
                          style={AS.iconBtn}
                          accessibilityLabel={`ערוך ${user.display_name}`}
                        >
                          <Pencil size={16} color={Colors.muted} />
                        </TactileIconBtn>
                        <TactileIconBtn
                          onPress={() => handleDeleteTeacher(user)}
                          style={AS.iconBtnDanger}
                          shadowColor="rgba(194,32,63,0.2)"
                          accessibilityLabel={`מחק מורה ${user.display_name}`}
                        >
                          <Trash2 size={16} color={Colors.danger} />
                        </TactileIconBtn>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {/* Edit Teacher Sheet */}
      <AdminSheet visible={editVisible} onClose={closeEditSheet}>
        <Text style={AS.sheetTitle} accessibilityRole="header">
          {editingTeacher ? `ערוך — ${editingTeacher.display_name}` : 'ערוך מורה'}
        </Text>

        <Text style={AS.fieldLabel}>שם המורה</Text>
        <Text style={AS.fieldHint}>שם התצוגה במערכת</Text>
        <TextInput
          value={editName}
          onChangeText={setEditName}
          placeholder="דנה כהן"
          placeholderTextColor={Colors.outline}
          textAlign="right"
          style={AS.input}
          accessibilityLabel="שם המורה"
        />

        <Text style={AS.fieldLabel}>{t('email')}</Text>
        <Text style={AS.fieldHint}>כתובת ההתחברות של המורה</Text>
        <TextInput
          value={editEmail}
          onChangeText={setEditEmail}
          placeholder="dana@school.com"
          placeholderTextColor={Colors.outline}
          keyboardType="email-address"
          autoCapitalize="none"
          textAlign="right"
          style={[AS.input, { marginBottom: 20 }]}
          accessibilityLabel="אימייל"
        />

        <View style={AS.sheetBtns}>
          <TouchableOpacity
            onPress={handleSaveEdit}
            disabled={editSaving || !editName.trim() || !editEmail.trim()}
            style={[(editSaving || !editName.trim() || !editEmail.trim()) ? AS.saveBtnDisabled : AS.saveBtn, webPointer]}
            accessibilityRole="button"
            accessibilityLabel="שמור שינויים"
          >
            {editSaving ? <ActivityIndicator color={Colors.primaryDark} /> : <Text style={AS.saveBtnText}>{t('save')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={closeEditSheet}
            style={[AS.cancelBtn, webPointer]}
            accessibilityRole="button"
            accessibilityLabel="ביטול"
          >
            <Text style={AS.cancelBtnText}>{t('cancel')}</Text>
          </TouchableOpacity>
        </View>
      </AdminSheet>

      {/* Invite Sheet */}
      <AdminSheet visible={inviteVisible} onClose={closeInviteSheet}>
        <Text style={AS.sheetTitle} accessibilityRole="header">{t('inviteTeacher')}</Text>

        <View style={{ backgroundColor: Colors.secondarySurface, borderRadius: 10, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: Colors.border }}>
          <Text style={{ color: Colors.secondary, fontSize: 12, textAlign: 'right', writingDirection: 'rtl', lineHeight: 18 } as any}>
            {hasDefaultPassword
              ? `מורה חדש נוצר עם סיסמת בית הספר שהוגדרה בהגדרות. העבירו למורה את האימייל והסיסמה. אפשר תמיד לשלוח שוב קישור לאיפוס סיסמה מהכפתור עם האייקון של המייל.`
              : 'המורה אמור לקבל מייל עם קישור לקביעת סיסמה. אם לא מגיע — בדקו תיקיית דואר זבל והגדרות אימייל ב-Supabase (Redirect URLs + SMTP).'}
          </Text>
        </View>

        <Text style={AS.fieldLabel}>שם המורה</Text>
        <Text style={AS.fieldHint}>שם התצוגה במערכת</Text>
        <TextInput value={inviteName} onChangeText={setInviteName} placeholder="דנה כהן" placeholderTextColor={Colors.outline} textAlign="right" style={AS.input} accessibilityLabel="שם המורה" />

        <Text style={AS.fieldLabel}>{t('email')}</Text>
        <Text style={AS.fieldHint}>כתובת האימייל לכניסה למערכת</Text>
        <TextInput value={inviteEmail} onChangeText={setInviteEmail} placeholder="dana@school.com" placeholderTextColor={Colors.outline} keyboardType="email-address" autoCapitalize="none" textAlign="right" style={[AS.input, { marginBottom: 20 }]} accessibilityLabel="אימייל" />

        <View style={AS.sheetBtns}>
          <TouchableOpacity
            onPress={handleInvite}
            disabled={inviting || !inviteEmail.trim() || !inviteName.trim()}
            style={[(inviting || !inviteEmail.trim() || !inviteName.trim()) ? AS.saveBtnDisabled : AS.saveBtn, webPointer]}
            accessibilityRole="button" accessibilityLabel="שלח הזמנה"
          >
            {inviting ? <ActivityIndicator color={Colors.primaryDark} /> : <Text style={AS.saveBtnText}>שלח הזמנה</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={closeInviteSheet} style={[AS.cancelBtn, webPointer]} accessibilityRole="button" accessibilityLabel="ביטול">
            <Text style={AS.cancelBtnText}>{t('cancel')}</Text>
          </TouchableOpacity>
        </View>
      </AdminSheet>

      {/* CSV Import Sheet */}
      <AdminSheet visible={csvVisible} onClose={() => setCsvVisible(false)}>
        <Text style={AS.sheetTitle} accessibilityRole="header">{TEACHERS_IMPORT_SHEET_TITLE}</Text>

        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
          {/* Format hint */}
          <View style={S.csvInfoBanner}>
            <Text style={S.csvInfoText}>
              עמודות נדרשות: שם מלא, אימייל{'\n'}
              {`קובץ ${IMPORT_FILE_TYPES}`}{'\n'}
              ייוצרו רק מורים שלא קיימים עדיין במערכת
            </Text>
          </View>

          {/* Pick file or reset */}
          {!csvPreview ? (
            <TouchableOpacity
              onPress={handlePickTeacherCsv}
              style={[S.csvPickBtn, webPointer]}
              accessibilityRole="button" accessibilityLabel={`בחר קובץ ${IMPORT_FILE_TYPES}`}
            >
              <View style={S.csvPickIcon}>
                <FileUp size={26} color={Colors.brand} />
              </View>
              <Text style={S.csvPickTitle}>לחץ לבחירת קובץ</Text>
              <Text style={S.csvPickSub}>{`${IMPORT_FILE_TYPES} — שם מלא, אימייל`}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={handlePickTeacherCsv}
              style={[{ alignSelf: 'flex-end', marginBottom: 12 }, webPointer]}
              accessibilityRole="button" accessibilityLabel="בחר קובץ אחר"
            >
              <Text style={{ color: Colors.brand, fontSize: 13, fontWeight: '600' } as any}>← קובץ אחר</Text>
            </TouchableOpacity>
          )}

          {/* Error */}
          {csvPickError && (
            <View style={S.csvErrorBanner}>
              <Text style={S.csvErrorText}>{csvPickError}</Text>
            </View>
          )}

          {/* Preview */}
          {csvPreview && (() => {
            const newCount  = csvPreview.filter(r => r.status === 'new').length;
            const skipCount = csvPreview.filter(r => r.status === 'skip').length;
            return (
              <>
                <View style={S.csvSummaryRow}>
                  <View style={[S.csvSummaryCard, S.csvSummaryNew]}>
                    <Text style={[S.csvSummaryNum, S.csvSummaryNumNew]}>{newCount}</Text>
                    <Text style={[S.csvSummaryLabel, S.csvSummaryLabelNew]}>מורים חדשים</Text>
                  </View>
                  <View style={[S.csvSummaryCard, S.csvSummarySkip]}>
                    <Text style={[S.csvSummaryNum, S.csvSummaryNumSkip]}>{skipCount}</Text>
                    <Text style={[S.csvSummaryLabel, S.csvSummaryLabelSkip]}>כבר קיימים</Text>
                  </View>
                </View>

                <View style={S.csvTable}>
                  <View style={S.csvTableHead}>
                    <Text style={S.csvTableHeadText}>שם</Text>
                    <Text style={S.csvTableHeadText}>סטטוס</Text>
                  </View>
                  {csvPreview.map((row, i) => (
                    <View key={i} style={[S.csvTableRow, row.status === 'skip' && { opacity: 0.45 }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={S.csvRowName}>{row.display_name}</Text>
                        <Text style={S.csvRowEmail}>{row.email}</Text>
                      </View>
                      <View style={row.status === 'new' ? S.csvBadgeNew : S.csvBadgeSkip}>
                        <Text style={row.status === 'new' ? S.csvBadgeTextNew : S.csvBadgeTextSkip}>
                          {row.status === 'new' ? '✓ חדש' : 'קיים'}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>

                <View style={AS.sheetBtns}>
                  <TouchableOpacity
                    onPress={handleImportTeachers}
                    disabled={csvImporting || newCount === 0}
                    style={[(csvImporting || newCount === 0) ? AS.saveBtnDisabled : AS.saveBtn, webPointer]}
                    accessibilityRole="button"
                    accessibilityLabel={`ייבא ${newCount} מורים`}
                    accessibilityState={{ disabled: csvImporting || newCount === 0 }}
                  >
                    {csvImporting
                      ? <ActivityIndicator color={Colors.primaryDark} />
                      : <Text style={AS.saveBtnText}>
                          {newCount > 0 ? `ייבא ${newCount} מורים${hasDefaultPassword ? '' : ' ושלח מייל'}` : 'אין מורים חדשים'}
                        </Text>}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setCsvVisible(false)} style={[AS.cancelBtn, webPointer]} accessibilityRole="button" accessibilityLabel="ביטול">
                    <Text style={AS.cancelBtnText}>{t('cancel')}</Text>
                  </TouchableOpacity>
                </View>
              </>
            );
          })()}

          <View style={{ height: 16 }} />
        </ScrollView>
      </AdminSheet>

      {/* Class Assignment Sheet */}
      <AdminSheet visible={!!assignTeacher} onClose={() => setAssignTeacher(null)} maxHeightFraction={0.8}>
        <Text style={AS.sheetTitle} accessibilityRole="header">שיוך כיתות</Text>
        <Text style={S.assignSub}>{assignTeacher?.display_name} — בחר כיתות</Text>
        <Text style={S.assignHint}>המורה יוכל לתת נקודות לתלמידי הכיתות שנבחרו</Text>

        {/* Select all toggle */}
        {classes.length > 0 && (() => {
          const allSelected = selectedClasses.size === classes.length;
          return (
            <TouchableOpacity
              onPress={toggleAllClasses}
              style={[S.selectAllRow, webPointer]}
              accessibilityRole="button"
              accessibilityLabel={allSelected ? 'בטל בחירת הכל' : 'בחר הכל'}
            >
              <Text style={[S.selectAllText, allSelected && S.selectAllTextActive]}>
                {allSelected ? 'בטל בחירת הכל' : 'בחר הכל'}
              </Text>
              <View style={[S.checkbox, allSelected ? S.checkboxActive : S.checkboxInactive]}>
                {allSelected && <Text style={S.checkmark}>✓</Text>}
              </View>
            </TouchableOpacity>
          );
        })()}

        <ScrollView showsVerticalScrollIndicator={false}>
          {classes.map((cls) => {
            const checked = selectedClasses.has(cls.id);
            return (
              <TouchableOpacity
                key={cls.id}
                onPress={() => toggleClass(cls.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={`${cls.name}${checked ? ' — מסומן' : ''}`}
                style={[S.classRow, checked ? S.classRowActive : S.classRowInactive, webPointer]}
              >
                <Text style={[S.classRowText, checked ? S.classRowTextActive : S.classRowTextInactive]}>
                  {cls.name}
                </Text>
                <View style={[S.checkbox, checked ? S.checkboxActive : S.checkboxInactive]}>
                  {checked && <Text style={S.checkmark}>✓</Text>}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={[AS.sheetBtns, { marginTop: 16 }]}>
          <TouchableOpacity onPress={handleSaveAssignment} disabled={assigning} style={[assigning ? AS.saveBtnDisabled : AS.saveBtn, webPointer]} accessibilityRole="button" accessibilityLabel="שמור שיוך">
            {assigning ? <ActivityIndicator color={Colors.primaryDark} /> : <Text style={AS.saveBtnText}>{t('save')}</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setAssignTeacher(null)} style={[AS.cancelBtn, webPointer]} accessibilityRole="button" accessibilityLabel="ביטול">
            <Text style={AS.cancelBtnText}>{t('cancel')}</Text>
          </TouchableOpacity>
        </View>
      </AdminSheet>
    </SafeAreaView>
  );
}
