/**
 * Class Detail Screen — /teacher/classId
 *
 * Layout (mobile, scrollable):
 *   1. Back header
 *   2. PompomJar (class total vs. goal) — centred, top of content
 *   3. "הוספת נקודות לכיתה" CTA
 *   4. Student list (each row: name, credits, per-student actions)
 */

import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
} from 'react-native';
import { Alert } from '@/lib/alert';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { Text, TextInput } from '@/components/Text';
import { Screen } from '@/components/Screen';
import { recallClass } from '@/lib/classSnapshot';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Plus, ClipboardList, Users, Trash2, Pencil, Trophy, Upload, Gift, AlertTriangle } from 'lucide-react-native';

import { PompomJar } from '@/components/PomPomJar';
import { SegmentedControl } from '@/components/SegmentedControl';
import { hapticSuccess } from '@/lib/haptics';
import { StaggeredItem } from '@/components/StaggeredItem';
import AdminSheet from '@/components/AdminSheet';
import StudentCsvUploadSheet from '@/components/StudentCsvUploadSheet';
import { Colors, TactileIconBtn, AddBtn, DepthPressable } from '@/components/ui';
import { AS } from '@/lib/adminStyles';

import { useClassStudents, CreditEventWithDetails, ClassCreditEventWithDetails } from '@/hooks/useClassStudents';
import { useDeeds } from '@/hooks/useDeeds';
import { useSettings } from '@/hooks/useSettings';
import { useCountUp } from '@/hooks/useCountUp';
import { useAuth } from '@/contexts/AuthContext';
import { useAdminLayout } from '@/lib/adminStyles';
import { confirmAction } from '@/lib/confirm';
import { safeBack } from '@/lib/navigation';
import { resolveClassGoal } from '@/lib/classGoal';
import { supabase } from '@/lib/supabase';

import type { Tables } from '@/types/supabase';
import moment from 'moment';
import 'moment/locale/he';

import { rosterImportA11y } from '@/lib/importCopy';
import { HEBREW_ROW } from '@/lib/rtlLayout';
moment.locale('he');

type StudentRow = Tables<'students'>;
type DeedRow    = Tables<'deeds'>;
type ClassRow   = Tables<'classes'>;

const ptr = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

// ── Give Credit Modal (per student) ──────────────────────────────────────────

interface GiveCreditSheetProps {
  visible: boolean;
  student: StudentRow | null;
  deeds: DeedRow[];
  userId: string;
  onClose: () => void;
  onSuccess: (studentId: string, amount: number) => void;
}

function GiveCreditSheet({ visible, student, deeds, userId, onClose, onSuccess }: GiveCreditSheetProps) {
  const [selectedDeedId, setSelectedDeedId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const sortedDeeds = useMemo(
    () => [...deeds].sort((a, b) => b.amount - a.amount),
    [deeds],
  );
  const selectedDeed = deeds.find((d) => d.id === selectedDeedId);

  async function handleSubmit() {
    if (!student || !selectedDeedId || !selectedDeed) return;
    setSubmitting(true);
    const { error } = await supabase.from('credit_events').insert({
      student_id: student.id,
      deed_id:    selectedDeedId,
      amount:     selectedDeed.amount,
      note:       note.trim() || null,
      given_by:   userId,
    });
    setSubmitting(false);
    if (error) {
      Alert.alert('שגיאה', error.message);
    } else {
      setSelectedDeedId(null);
      setNote('');
      hapticSuccess();
      onSuccess(student.id, selectedDeed.amount);
    }
  }

  function handleClose() {
    setSelectedDeedId(null);
    setNote('');
    onClose();
  }

  const canConfirm = !!selectedDeedId && !submitting;

  return (
    <AdminSheet visible={visible} onClose={handleClose}>
      <Text style={S.sheetTitle} accessibilityRole="header">הוסף נקודה</Text>
      {student && (
        <Text style={S.sheetSub}>עבור {student.first_name} {student.last_name}</Text>
      )}

      <Text style={S.sectionLabel}>בחר מעשה טוב</Text>
      <View style={S.deedRowWrap}>
        {sortedDeeds.map((deed) => {
          const active = selectedDeedId === deed.id;
          return (
            <TouchableOpacity
              key={deed.id}
              onPress={() => setSelectedDeedId(deed.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${deed.name} — ${deed.amount} נקודות`}
              style={[S.deedPill, active ? S.deedPillActive : S.deedPillInactive, ptr]}
            >
              <Text style={[S.deedAmount, active ? S.deedAmountActive : S.deedAmountInactive]}>
                +{deed.amount}
              </Text>
              <Text style={[S.deedName, active ? S.deedNameActive : S.deedNameInactive]}>
                {deed.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[S.sectionLabel, { marginTop: 8 }]}>הערה (אופציונלי)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="לדוגמה: עזרה לחבר בשיעורי בית"
        placeholderTextColor={Colors.outline}
        textAlign="right"
        multiline
        numberOfLines={2}
        style={S.noteInput}
        accessibilityLabel="הערה על המעשה הטוב"
      />

      <View style={[AS.sheetBtns, { marginTop: 4 }]}>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityLabel="אשר הוספת נקודה"
          accessibilityState={{ disabled: !canConfirm }}
          style={[canConfirm ? AS.saveBtn : AS.saveBtnDisabled, ptr]}
        >
          {submitting ? (
            <ActivityIndicator color={Colors.primaryDark} />
          ) : (
            <Text style={AS.saveBtnText}>אשר</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="ביטול"
          style={[AS.cancelBtn, ptr]}
        >
          <Text style={AS.cancelBtnText}>ביטול</Text>
        </TouchableOpacity>
      </View>
    </AdminSheet>
  );
}

// ── Class-wide credit (1–10 points, no per-student attribution) ─────────────

interface ClassCreditSheetProps {
  visible: boolean;
  className: string;
  userId: string;
  classId: string;
  onClose: () => void;
  onSuccess: (amount: number) => void;
}

function ClassCreditSheet({
  visible,
  className,
  userId,
  classId,
  onClose,
  onSuccess,
}: ClassCreditSheetProps) {
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!amount) return;
    setSubmitting(true);
    const { error } = await supabase.from('class_credit_events').insert({
      class_id: classId,
      amount,
      note: note.trim() || null,
      given_by: userId,
    });
    setSubmitting(false);
    if (error) {
      Alert.alert('שגיאה', error.message);
    } else {
      setAmount(null);
      setNote('');
      hapticSuccess();
      onSuccess(amount);
    }
  }

  function handleClose() {
    setAmount(null);
    setNote('');
    onClose();
  }

  const canConfirm = !!amount && !submitting;

  return (
    <AdminSheet visible={visible} onClose={handleClose}>
      <Text style={S.sheetTitle} accessibilityRole="header">הוספת נקודות לכיתה</Text>
      <Text style={S.sheetSub}>כיתה {className} — הנקודות יתווספו לסך הכיתה</Text>

      <Text style={S.sectionLabel}>כמות נקודות</Text>
      <View style={S.amountRow}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const active = amount === n;
          return (
            <TouchableOpacity
              key={n}
              onPress={() => setAmount(n)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${n} נקודות`}
              style={[S.amountBtn, active ? S.amountBtnActive : S.amountBtnInactive, ptr]}
            >
              <Text style={[S.amountBtnText, active && S.amountBtnTextActive]}>{n}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[S.sectionLabel, { marginTop: 8 }]}>הערה (אופציונלי)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="לדוגמה: עזרה בניקיון הכיתה"
        placeholderTextColor={Colors.outline}
        textAlign="right"
        multiline
        numberOfLines={2}
        style={S.noteInput}
        accessibilityLabel="הערה"
      />

      <View style={[AS.sheetBtns, { marginTop: 4 }]}>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityLabel="אשר הוספת נקודות לכיתה"
          style={[canConfirm ? AS.saveBtn : AS.saveBtnDisabled, ptr]}
        >
          {submitting ? (
            <ActivityIndicator color={Colors.primaryDark} />
          ) : (
            <Text style={AS.saveBtnText}>אשר</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={handleClose} style={[AS.cancelBtn, ptr]} accessibilityRole="button" accessibilityLabel="ביטול">
          <Text style={AS.cancelBtnText}>ביטול</Text>
        </TouchableOpacity>
      </View>
    </AdminSheet>
  );
}

// ── Redeem gift (class reached goal) ──────────────────────────────────────────

type GiftRow = Tables<'gifts'>;

interface RedeemGiftSheetProps {
  visible: boolean;
  classId: string;
  className: string;
  userId: string;
  onClose: () => void;
  onSuccess: () => void;
}

function RedeemGiftSheet({
  visible,
  classId,
  className,
  userId,
  onClose,
  onSuccess,
}: RedeemGiftSheetProps) {
  const [gifts, setGifts] = useState<GiftRow[]>([]);
  const [loadingGifts, setLoadingGifts] = useState(false);
  const [selectedGiftId, setSelectedGiftId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  React.useEffect(() => {
    if (!visible) return;
    setSelectedGiftId(null);
    setNote('');
    setLoadingGifts(true);
    supabase
      .from('gifts')
      .select('*')
      .eq('is_active', true)
      .order('name')
      .then(({ data, error }) => {
        setLoadingGifts(false);
        if (!error) setGifts(data ?? []);
      });
  }, [visible]);

  function handleClose() {
    setSelectedGiftId(null);
    setNote('');
    onClose();
  }

  async function submitRedemption() {
    if (!selectedGiftId) return;
    setSaving(true);
    const { error } = await supabase.from('redemption_rounds').insert({
      class_id: classId,
      gift_id: selectedGiftId,
      note: note.trim() || null,
      marked_by: userId,
    });
    setSaving(false);
    if (error) {
      Alert.alert('שגיאה', error.message);
    } else {
      hapticSuccess();
      handleClose();
      onSuccess();
    }
  }

  function handleConfirm() {
    if (!selectedGiftId) {
      Alert.alert('שגיאה', 'יש לבחור מתנה');
      return;
    }
    const giftName = gifts.find((g) => g.id === selectedGiftId)?.name ?? 'מתנה';
    confirmAction(
      'מימוש מתנה',
      `לרשום את "${giftName}" לכיתה ${className}?\nהנקודות יתאפסו והסבב יתחיל מחדש.`,
      submitRedemption,
      'ממש מתנה',
    );
  }

  const canConfirm = !!selectedGiftId && !saving;

  return (
    <AdminSheet visible={visible} onClose={handleClose}>
      <Text style={S.sheetTitle} accessibilityRole="header">מימוש מתנה</Text>
      <Text style={S.sheetSub}>
        כיתה {className} הגיעה למטרה — בחרו עם הכיתה מה המתנה, ורשמו כאן
      </Text>

      <Text style={S.sectionLabel}>מתנה</Text>
      <Text style={S.sectionHint}>המתנה שהכיתה בחרה</Text>

      {loadingGifts ? (
        <ActivityIndicator color={Colors.brand} style={{ marginVertical: 24 }} />
      ) : gifts.length === 0 ? (
        <View style={S.noGiftsBanner}>
          <AlertTriangle size={18} color={Colors.warning} />
          <Text style={S.noGiftsText}>
            אין מתנות פעילות במערכת. פנה/י למנהל להוספת מתנות בקטלוג.
          </Text>
        </View>
      ) : (
        <View style={S.giftPillRow}>
          {gifts.map((gift) => {
            const active = selectedGiftId === gift.id;
            return (
              <TouchableOpacity
                key={gift.id}
                onPress={() => setSelectedGiftId(gift.id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={`מתנה: ${gift.name}`}
                style={[S.giftPill, active ? S.giftPillActive : S.giftPillInactive, ptr]}
              >
                <Text style={[S.giftPillText, active ? S.giftPillTextActive : S.giftPillTextInactive]}>
                  {gift.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <Text style={[S.sectionLabel, { marginTop: 8 }]}>הערה (אופציונלי)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="לדוגמה: פיצה עם הכיתה"
        placeholderTextColor={Colors.outline}
        textAlign="right"
        multiline
        numberOfLines={2}
        style={S.noteInput}
        accessibilityLabel="הערה על המתנה"
      />

      <View style={[AS.sheetBtns, { marginTop: 4 }]}>
        <TouchableOpacity
          onPress={handleConfirm}
          disabled={!canConfirm}
          accessibilityRole="button"
          accessibilityLabel="ממש מתנה"
          style={[canConfirm ? AS.saveBtn : AS.saveBtnDisabled, ptr]}
        >
          {saving ? (
            <ActivityIndicator color={Colors.primaryDark} />
          ) : (
            <Text style={AS.saveBtnText}>ממש מתנה</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={handleClose} style={[AS.cancelBtn, ptr]} accessibilityRole="button" accessibilityLabel="ביטול">
          <Text style={AS.cancelBtnText}>ביטול</Text>
        </TouchableOpacity>
      </View>
    </AdminSheet>
  );
}

// ── Edit class credit entry ───────────────────────────────────────────────────

interface EditClassCreditSheetProps {
  visible: boolean;
  event: ClassCreditEventWithDetails | null;
  onClose: () => void;
  onSaved: () => void;
}

function EditClassCreditSheet({ visible, event, onClose, onSaved }: EditClassCreditSheetProps) {
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (event) {
      setAmount(event.amount);
      setNote(event.note ?? '');
    }
  }, [event]);

  async function handleSubmit() {
    if (!event || !amount) return;
    setSubmitting(true);
    const { error } = await supabase
      .from('class_credit_events')
      .update({ amount, note: note.trim() || null })
      .eq('id', event.id);
    setSubmitting(false);
    if (error) Alert.alert('שגיאה', error.message);
    else onSaved();
  }

  function handleClose() {
    setAmount(null);
    setNote('');
    onClose();
  }

  const canConfirm = !!amount && !submitting;

  return (
    <AdminSheet visible={visible} onClose={handleClose}>
      <Text style={S.sheetTitle} accessibilityRole="header">עריכת נקודות לכיתה</Text>
      <Text style={S.sheetSub}>עדכון כמות או הערה</Text>

      <Text style={S.sectionLabel}>כמות נקודות</Text>
      <View style={S.amountRow}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
          const active = amount === n;
          return (
            <TouchableOpacity
              key={n}
              onPress={() => setAmount(n)}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${n} נקודות`}
              style={[S.amountBtn, active ? S.amountBtnActive : S.amountBtnInactive, ptr]}
            >
              <Text style={[S.amountBtnText, active && S.amountBtnTextActive]}>{n}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[S.sectionLabel, { marginTop: 8 }]}>הערה (אופציונלי)</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder="הערה"
        placeholderTextColor={Colors.outline}
        textAlign="right"
        multiline
        numberOfLines={2}
        style={S.noteInput}
        accessibilityLabel="הערה"
      />

      <View style={[AS.sheetBtns, { marginTop: 4 }]}>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!canConfirm}
          style={[canConfirm ? AS.saveBtn : AS.saveBtnDisabled, ptr]}
          accessibilityRole="button"
          accessibilityLabel="שמור שינויים"
        >
          {submitting ? (
            <ActivityIndicator color={Colors.primaryDark} />
          ) : (
            <Text style={AS.saveBtnText}>שמור</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity onPress={handleClose} style={[AS.cancelBtn, ptr]} accessibilityRole="button" accessibilityLabel="ביטול">
          <Text style={AS.cancelBtnText}>ביטול</Text>
        </TouchableOpacity>
      </View>
    </AdminSheet>
  );
}

// ── Class credit history (inline list) ────────────────────────────────────────

interface ClassCreditHistoryProps {
  events: ClassCreditEventWithDetails[];
  currentUserId: string;
  isAdmin: boolean;
  onEdit: (event: ClassCreditEventWithDetails) => void;
  onDeleted: () => void;
}

function ClassCreditHistory({
  events,
  currentUserId,
  isAdmin,
  onEdit,
  onDeleted,
}: ClassCreditHistoryProps) {
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleDelete(eventId: string) {
    confirmAction(
      'מחיקת נקודות',
      'למחוק את הנקודות שניתנו לכיתה?',
      async () => {
        setDeleting(eventId);
        const { error } = await supabase.from('class_credit_events').delete().eq('id', eventId);
        setDeleting(null);
        if (error) Alert.alert('שגיאה', error.message);
        else onDeleted();
      },
    );
  }

  if (events.length === 0) {
    return (
      <View style={S.tabEmptyCard}>
        <Text style={S.tabEmptyText}>אין נקודות לכיתה בסבב הנוכחי</Text>
      </View>
    );
  }

  return (
    <View style={S.tabList}>
      {events.map((item, index) => {
        const canManage = isAdmin || item.given_by === currentUserId;
        return (
          <StaggeredItem key={item.id} index={index}>
            <ClassCreditItem
              item={item}
              canManage={canManage}
              deleting={deleting === item.id}
              onEdit={() => onEdit(item)}
              onDelete={() => handleDelete(item.id)}
            />
          </StaggeredItem>
        );
      })}
    </View>
  );
}

interface ClassCreditItemProps {
  item: ClassCreditEventWithDetails;
  canManage: boolean;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function ClassCreditItem({
  item,
  canManage,
  deleting,
  onEdit,
  onDelete,
}: ClassCreditItemProps) {
  const meta = `${moment(item.created_at).fromNow()} · ${item.given_by_user?.display_name ?? 'מורה'}`;

  return (
    <View
      style={AS.row}
      accessibilityLabel={`${item.amount} נקודות לכיתה, ${moment(item.created_at).fromNow()}`}
    >
      <View style={S.studentPoints}>
        <Text style={S.studentPointsText}>+{item.amount}</Text>
      </View>
      <View style={AS.rowLeft}>
        <Text style={AS.rowTitle}>נקודות לכיתה</Text>
        {item.note ? <Text style={S.classCreditNote}>{item.note}</Text> : null}
        <Text style={AS.rowSub}>
          {item.amount} נקודות · {meta}
        </Text>
      </View>
      {canManage && (
        <View style={AS.rowActions}>
          <TactileIconBtn
            onPress={onEdit}
            style={AS.iconBtn}
            accessibilityLabel="ערוך נקודות לכיתה"
          >
            <Pencil size={16} color={Colors.muted} />
          </TactileIconBtn>
          <TactileIconBtn
            onPress={() => { if (!deleting) onDelete(); }}
            style={AS.iconBtnDanger}
            accessibilityLabel="מחק נקודות לכיתה"
          >
            {deleting ? (
              <ActivityIndicator size="small" color={Colors.danger} />
            ) : (
              <Trash2 size={16} color={Colors.danger} />
            )}
          </TactileIconBtn>
        </View>
      )}
    </View>
  );
}

// ── History Sheet (per student) ───────────────────────────────────────────────

interface HistorySheetProps {
  visible: boolean;
  student: StudentRow | null;
  events: CreditEventWithDetails[];
  currentUserId: string;
  isAdmin: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

function HistorySheet({ visible, student, events, currentUserId, isAdmin, onClose, onDeleted }: HistorySheetProps) {
  const [deleting, setDeleting] = useState<string | null>(null);

  const studentEvents = events.filter((e) => e.student_id === student?.id);

  async function handleDelete(eventId: string) {
    confirmAction(
      'מחיקת נקודה',
      'למחוק את הנקודה?',
      async () => {
        setDeleting(eventId);
        const { error } = await supabase.from('credit_events').delete().eq('id', eventId);
        setDeleting(null);
        if (error) Alert.alert('שגיאה', error.message);
        else onDeleted();
      },
    );
  }

  return (
    <AdminSheet visible={visible} onClose={onClose}>
      <Text style={S.sheetTitle} accessibilityRole="header">היסטוריית נקודות</Text>
      {student && (
        <Text style={S.sheetSub}>{student.first_name} {student.last_name}</Text>
      )}

      <FlatList
        data={studentEvents}
        keyExtractor={(item) => item.id}
        style={{ maxHeight: 420 }}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Text style={S.emptyText}>אין נקודות עדיין</Text>
        }
        renderItem={({ item }) => {
          const canDelete = isAdmin || item.given_by === currentUserId;
          return (
            <View
              style={S.historyItem}
              accessibilityLabel={`${item.deed?.name ?? 'מעשה טוב'} — ${item.amount} נקודות, ${moment(item.created_at).fromNow()}`}
            >
              <View style={S.historyItemLeft}>
                <View style={S.historyTopRow}>
                  <View style={S.historyAmtBadge}>
                    <Text style={S.historyAmtText}>+{item.amount}</Text>
                  </View>
                  <Text style={S.historyDeedName}>{item.deed?.name ?? 'מעשה טוב'}</Text>
                </View>
                {item.note && <Text style={S.historyNote}>{item.note}</Text>}
                <View style={S.historyMeta}>
                  <Text style={S.historyMetaText}>{moment(item.created_at).fromNow()}</Text>
                  <Text style={S.historyMetaDot}>·</Text>
                  <Text style={S.historyMetaText}>{item.given_by_user?.display_name ?? 'מורה'}</Text>
                </View>
              </View>
              {canDelete && (
                <TouchableOpacity
                  onPress={() => handleDelete(item.id)}
                  disabled={deleting === item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`מחק נקודה: ${item.deed?.name}`}
                  style={[S.deleteBtn, ptr]}
                >
                  {deleting === item.id ? (
                    <ActivityIndicator size="small" color={Colors.danger} />
                  ) : (
                    <Trash2 size={16} color={Colors.danger} />
                  )}
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
    </AdminSheet>
  );
}

// ── Student Row ───────────────────────────────────────────────────────────────

interface StudentItemProps {
  student: StudentRow;
  credits: number;
  onGiveCredit: () => void;
  onViewHistory: () => void;
  onEdit: () => void;
}

function StudentItem({ student, credits, onGiveCredit, onViewHistory, onEdit }: StudentItemProps) {
  const { first_name, last_name } = student;
  return (
    <View
      style={AS.row}
      accessibilityLabel={`${first_name} ${last_name} — ${credits} נקודות`}
    >
      <View style={S.studentPoints}>
        <Text style={S.studentPointsText}>{credits}</Text>
      </View>
      <View style={AS.rowLeft}>
        <Text style={AS.rowTitle}>{first_name} {last_name}</Text>
        <Text style={AS.rowSub}>{credits} נקודות</Text>
      </View>
      <View style={AS.rowActions}>
        <TactileIconBtn
          onPress={onGiveCredit}
          style={S.giveBtn}
          accessibilityLabel={`הוסף נקודה ל${first_name} ${last_name}`}
        >
          <Plus size={20} color="#fff" />
        </TactileIconBtn>
        <TactileIconBtn
          onPress={onViewHistory}
          style={AS.iconBtnSecondary}
          accessibilityLabel={`היסטוריית נקודות של ${first_name} ${last_name}`}
        >
          <ClipboardList size={16} color={Colors.secondary} />
        </TactileIconBtn>
        <TactileIconBtn
          onPress={onEdit}
          style={AS.iconBtn}
          accessibilityLabel={`ערוך ${first_name} ${last_name}`}
        >
          <Pencil size={16} color={Colors.muted} />
        </TactileIconBtn>
      </View>
    </View>
  );
}

// ── Points toast ──────────────────────────────────────────────────────────────

function PointsToast({ text, onDone }: { text: string; onDone: () => void }) {
  React.useEffect(() => {
    const timer = setTimeout(onDone, 2200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(13).stiffness(200)}
      exiting={FadeOut.duration(180)}
      style={S.toast}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
    >
      <Text style={S.toastText}>{text}</Text>
    </Animated.View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ClassDetailScreen() {
  const router = useRouter();
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const { user, isAdmin } = useAuth();          // ← single call, shared below
  const { settings, loading: settingsLoading } = useSettings();
  const { pageContent, isDesktop, bottomInset } = useAdminLayout();
  const headerWrap = pageContent;
  const { deeds } = useDeeds();                  // ← single call, passed to sheets

  // Fetch only this one class (not all classes)
  const [classRow, setClassRow] = useState<ClassRow | null>(null);
  const [loadedClassId, setLoadedClassId] = useState<string | null>(null);
  React.useEffect(() => {
    if (!classId) return;
    supabase.from('classes').select('*').eq('id', classId).maybeSingle()
      .then(({ data }) => { setClassRow(data ?? null); setLoadedClassId(classId); });
  }, [classId]);

  const {
    students,
    creditEvents,
    classCreditEvents,
    classLevelCredits,
    loading: studentsLoading,
    error: studentsError,
    refetch,
  } = useClassStudents(classId ?? null);

  const loadedGoal = resolveClassGoal(classRow, settings?.global_goal);

  // Local optimistic state
  const [locallyAddedStudents,   setLocallyAddedStudents]   = useState<Array<{ student: StudentRow; credits: number }>>([]);
  const [localClassCredits, setLocalClassCredits] = useState(0);

  // Sheet visibility
  const [classCreditVisible, setClassCreditVisible] = useState(false);
  const [editingClassCredit, setEditingClassCredit] = useState<ClassCreditEventWithDetails | null>(null);
  const [giveCreditStudent,  setGiveCreditStudent]  = useState<StudentRow | null>(null);
  const [historyStudent,     setHistoryStudent]     = useState<StudentRow | null>(null);
  const [studentSheetVisible,setStudentSheetVisible]= useState(false);
  const [editingStudent,     setEditingStudent]     = useState<StudentRow | null>(null);
  const [studentFirstName,   setStudentFirstName]   = useState('');
  const [studentLastName,    setStudentLastName]    = useState('');
  const [savingStudent,      setSavingStudent]      = useState(false);
  const [uploadVisible,      setUploadVisible]      = useState(false);
  const [redeemVisible,      setRedeemVisible]      = useState(false);
  const [pointsTab,          setPointsTab]          = useState<'class' | 'students'>('class');
  const [studentSearch,      setStudentSearch]      = useState('');

  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  function showToast(amount: number, name: string) {
    setToast({ id: Date.now(), text: `\u2066+${amount}\u2069 ל${name}` });
  }

  React.useEffect(() => {
    setStudentSearch('');
  }, [classId]);

  // Derived student list (with optimistic mutations)
  const visibleStudents = useMemo(
    () => [...students, ...locallyAddedStudents],
    [students, locallyAddedStudents],
  );

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return visibleStudents;
    return visibleStudents.filter(({ student }) => {
      const hay = [
        student.first_name,
        student.last_name,
        `${student.first_name} ${student.last_name}`,
        `${student.last_name} ${student.first_name}`,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [visibleStudents, studentSearch]);

  const studentListLabel = useMemo(() => {
    const total = visibleStudents.length;
    const shown = filteredStudents.length;
    if (studentSearch.trim() && shown !== total) {
      return `תלמידים (${shown} מתוך ${total})`;
    }
    return `תלמידים (${total})`;
  }, [visibleStudents.length, filteredStudents.length, studentSearch]);

  const studentTotal = visibleStudents.reduce((sum, s) => sum + s.credits, 0);
  const loadedTotal  = studentTotal + classLevelCredits + localClassCredits;

  // The jar fills once from zero: from the list's numbers if we came from there,
  // otherwise as soon as points and goal are both loaded.
  const [jarClassId, setJarClassId] = useState<string | null>(null);
  const loaded = !studentsLoading && !settingsLoading && loadedClassId === classId;
  React.useEffect(() => {
    if (loaded) setJarClassId(classId ?? null);
  }, [loaded, classId]);
  const snapshot = jarClassId === classId ? undefined : recallClass(classId);
  const goal = snapshot?.goal ?? loadedGoal;
  const classTotal = snapshot?.total ?? loadedTotal;
  const cappedTotal = Math.min(classTotal, goal);
  const jarTotal = snapshot || jarClassId === classId ? cappedTotal : 0;
  const countShown = useCountUp(jarTotal);

  function refreshCredits() {
    setLocalClassCredits(0);
    refetch();
  }

  // ── Student CRUD ──────────────────────────────────────────────────────────
  function closeStudentSheet() {
    setStudentSheetVisible(false);
    setEditingStudent(null);
    setStudentFirstName('');
    setStudentLastName('');
  }

  function openAddStudent() {
    setEditingStudent(null);
    setStudentFirstName('');
    setStudentLastName('');
    setStudentSheetVisible(true);
  }
  function openEditStudent(s: StudentRow) {
    setEditingStudent(s);
    setStudentFirstName(s.first_name);
    setStudentLastName(s.last_name);
    setStudentSheetVisible(true);
  }

  async function handleSaveStudent() {
    if (!studentFirstName.trim() || !studentLastName.trim()) {
      Alert.alert('שגיאה', 'נא למלא שם פרטי ושם משפחה');
      return;
    }
    if (!classId) return;
    setSavingStudent(true);

    if (editingStudent) {
      const { error } = await supabase
        .from('students')
        .update({ first_name: studentFirstName.trim(), last_name: studentLastName.trim() })
        .eq('id', editingStudent.id);
      setSavingStudent(false);
      if (error) { Alert.alert('שגיאה', error.message); return; }
      setLocallyAddedStudents([]);
      refetch();
    } else {
      const { data: newStudent, error } = await supabase
        .from('students')
        .insert({ first_name: studentFirstName.trim(), last_name: studentLastName.trim(), class_id: classId })
        .select()
        .single();
      setSavingStudent(false);
      if (error) { Alert.alert('שגיאה', error.message); return; }
      setLocallyAddedStudents((prev) => [...prev, { student: newStudent, credits: 0 }]);
    }
    closeStudentSheet();
  }

  // ── Loading / error states ────────────────────────────────────────────────
  if (!classId) {
    return (
      <Screen style={S.screen}>
        <Text style={S.emptyText}>לא נבחרה כיתה</Text>
      </Screen>
    );
  }

  const className = classRow?.name ?? snapshot?.name ?? '';

  const goalReached = goal > 0 && classTotal >= goal;

  const jarBlock = (
    <View style={[S.jarSection, isDesktop && S.jarSectionDesktop]}>
      <View style={S.countRow}>
        <Text style={S.count} accessibilityLabel={String(cappedTotal)}>{countShown}</Text>
        <Text style={S.countOf}>מתוך {goal}</Text>
      </View>
      {goalReached && (
        <View style={S.goalReachedBadge}>
          <Trophy size={16} color={Colors.primaryDark} />
          <Text style={S.goalReachedText}>הכיתה הגיעה למטרה!</Text>
        </View>
      )}
      <PompomJar value={jarTotal} max={goal} size="lg" />
    </View>
  );

  const mainCta = (
    <DepthPressable
      onPress={() => (goalReached ? setRedeemVisible(true) : setClassCreditVisible(true))}
      accessibilityLabel={goalReached ? 'ממש מתנה לכיתה' : 'הוספת נקודות לכיתה'}
      style={[S.cta, goalReached && S.ctaGoal, ptr]}
      depth={6}
      borderRadius={22}
    >
      {goalReached ? <Gift size={22} color={Colors.primaryDark} /> : <Plus size={22} color={Colors.primaryDark} />}
      <Text style={S.ctaText}>{goalReached ? 'ממש מתנה' : 'הוספת נקודות לכיתה'}</Text>
    </DepthPressable>
  );

  const pointsBlock = (
    <>
      <View style={S.pointsTabsSection}>
        <SegmentedControl
          value={pointsTab}
          onChange={setPointsTab}
          segments={[
            { id: 'class', label: 'נקודות לכיתה', count: classCreditEvents.length },
            { id: 'students', label: 'נקודות לתלמידים', count: visibleStudents.length },
          ]}
        />
      </View>

      {pointsTab === 'class' ? (
        <View style={S.pointsTabPanel}>
          {goalReached && <View style={S.classCtaRow}>
            <DepthPressable
              onPress={() => setClassCreditVisible(true)}
              accessibilityLabel="הוספת נקודות לכיתה"
              style={[AS.addBtn, S.classCtaAddBtn, ptr]}
              depth={5}
              borderRadius={16}
              flat
            >
              <Plus size={15} color={Colors.secondary} />
              <Text style={S.classCtaAddBtnText}>הוספת נקודות לכיתה</Text>
            </DepthPressable>
          </View>}
          <ClassCreditHistory
            events={classCreditEvents}
            currentUserId={user?.id ?? ''}
            isAdmin={isAdmin}
            onEdit={setEditingClassCredit}
            onDeleted={refreshCredits}
          />
        </View>
      ) : (
        <View style={S.pointsTabPanel}>
          <View style={S.studentsHeaderRow}>
            <Text style={S.studentsLabel}>{studentListLabel}</Text>
            <TactileIconBtn
              onPress={() => setUploadVisible(true)}
              style={AS.iconBtnSecondary}
              accessibilityLabel={rosterImportA11y()}
            >
              <Upload size={16} color={Colors.secondary} />
            </TactileIconBtn>
          </View>

          {!studentsLoading && !studentsError && visibleStudents.length > 0 && (
            <TextInput
              value={studentSearch}
              onChangeText={setStudentSearch}
              placeholder="חיפוש לפי שם..."
              placeholderTextColor={Colors.outline}
              style={[AS.inputSmall, S.studentSearchInput]}
              textAlign="right"
              accessibilityLabel="חיפוש תלמיד"
              clearButtonMode="while-editing"
            />
          )}

          {studentsLoading ? (
            <ActivityIndicator
              color={Colors.brand}
              style={{ marginVertical: 40 }}
              accessibilityLabel="טוען תלמידים"
            />
          ) : studentsError ? (
            <Text style={[S.emptyText, { color: Colors.danger }]}>{studentsError}</Text>
          ) : visibleStudents.length === 0 ? (
            <View style={S.emptyCard}>
              <View style={S.emptyIconBox}>
                <Users size={24} color={Colors.muted} />
              </View>
              <Text style={S.emptyCardText}>אין תלמידים בכיתה</Text>
              <TactileIconBtn
                onPress={() => setUploadVisible(true)}
                style={[AS.iconBtnSecondary, { marginTop: 12 }]}
                accessibilityLabel={rosterImportA11y('העלאת רשימת תלמידים')}
              >
                <Upload size={16} color={Colors.secondary} />
              </TactileIconBtn>
            </View>
          ) : filteredStudents.length === 0 ? (
            <Text style={S.emptyText}>לא נמצאו תלמידים התואמים לחיפוש</Text>
          ) : (
            <View style={S.tabList}>
              {filteredStudents.map(({ student, credits }, index) => (
                <StaggeredItem key={student.id} index={index}>
                  <StudentItem
                    student={student}
                    credits={credits}
                    onGiveCredit={() => setGiveCreditStudent(student)}
                    onViewHistory={() => setHistoryStudent(student)}
                    onEdit={() => openEditStudent(student)}
                  />
                </StaggeredItem>
              ))}
            </View>
          )}
        </View>
      )}
    </>
  );

  return (
    <Screen style={S.screen}>

      {/* ── Header ── */}
      <View style={AS.header}>
        <View style={[AS.headerInner, headerWrap]}>
          <View style={[AS.headerLeft, S.headerLeft]}>
            <TactileIconBtn
              onPress={() => safeBack(router, '/teacher')}
              accessibilityLabel="חזור"
              style={[AS.backBtn, ptr]}
            >
              <ChevronRight size={20} color={Colors.primaryDark} />
            </TactileIconBtn>
            <View style={S.headerTitleWrap}>
              <Text style={[S.teacherHeaderTitle, S.headerTitleText]} accessibilityRole="header">
                כיתה {className}
              </Text>
              <Text style={S.headerSub}>
                {visibleStudents.length} תלמידים
                {classRow?.grade ? ` · שכבה ${classRow.grade}` : ''}
              </Text>
            </View>
          </View>
          <AddBtn
            onPress={openAddStudent}
            accessibilityLabel="הוסף תלמיד"
            style={ptr}
          />
        </View>
      </View>

      {/* ── Scrollable content ── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={S.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={isDesktop ? [pageContent, S.columns] : S.column}>
          {jarBlock}
          <View style={[S.sheet, { paddingBottom: 32 + bottomInset }, isDesktop ? S.sheetDesktop : pageContent]}>
            <View style={S.ctaWrap}>{mainCta}</View>
            {pointsBlock}
          </View>
        </View>
      </ScrollView>

      {classId ? (
        <StudentCsvUploadSheet
          visible={uploadVisible}
          classId={classId}
          className={className}
          onClose={() => setUploadVisible(false)}
          onImported={() => {
            setUploadVisible(false);
            setLocallyAddedStudents([]);
            refetch();
          }}
        />
      ) : null}

      <ClassCreditSheet
        visible={classCreditVisible}
        className={className}
        userId={user?.id ?? ''}
        classId={classId}
        onClose={() => setClassCreditVisible(false)}
        onSuccess={(amount) => {
          setClassCreditVisible(false);
          showToast(amount, `כיתה ${className}`);
          refreshCredits();
        }}
      />

      {classId && user ? (
        <RedeemGiftSheet
          visible={redeemVisible}
          classId={classId}
          className={className}
          userId={user.id}
          onClose={() => setRedeemVisible(false)}
          onSuccess={() => {
            setLocallyAddedStudents([]);
            refreshCredits();
          }}
        />
      ) : null}

      <EditClassCreditSheet
        visible={!!editingClassCredit}
        event={editingClassCredit}
        onClose={() => setEditingClassCredit(null)}
        onSaved={() => {
          setEditingClassCredit(null);
          refreshCredits();
        }}
      />

      {/* ── Per-Student Give Credit Sheet ── */}
      <GiveCreditSheet
        visible={!!giveCreditStudent}
        student={giveCreditStudent}
        deeds={deeds}
        userId={user?.id ?? ''}
        onClose={() => setGiveCreditStudent(null)}
        onSuccess={(_studentId, amount) => {
          showToast(amount, giveCreditStudent?.first_name ?? '');
          setGiveCreditStudent(null);
          setLocallyAddedStudents([]);
          refetch();
        }}
      />

      {/* ── Per-Student History Sheet ── */}
      <HistorySheet
        visible={!!historyStudent}
        student={historyStudent}
        events={creditEvents}
        currentUserId={user?.id ?? ''}
        isAdmin={isAdmin}
        onClose={() => setHistoryStudent(null)}
        onDeleted={refetch}
      />

      {/* ── Add / Edit Student Sheet ── */}
      <AdminSheet visible={studentSheetVisible} onClose={closeStudentSheet}>
        <Text style={S.sheetTitle} accessibilityRole="header">
          {editingStudent
            ? `ערוך תלמיד — ${editingStudent.first_name} ${editingStudent.last_name}`
            : 'הוסף תלמיד'}
        </Text>

        <Text style={AS.fieldLabel}>שם פרטי</Text>
        <TextInput
          value={studentFirstName}
          onChangeText={setStudentFirstName}
          placeholder="לדוגמה: יוסי"
          placeholderTextColor={Colors.outline}
          textAlign="right"
          style={S.formInput}
          accessibilityLabel="שם פרטי"
          autoCapitalize="words"
        />

        <Text style={AS.fieldLabel}>שם משפחה</Text>
        <TextInput
          value={studentLastName}
          onChangeText={setStudentLastName}
          placeholder="לדוגמה: כהן"
          placeholderTextColor={Colors.outline}
          textAlign="right"
          style={[S.formInput, { marginBottom: 24 }]}
          accessibilityLabel="שם משפחה"
          autoCapitalize="words"
        />

        <View style={AS.sheetBtns}>
          <TouchableOpacity
            onPress={handleSaveStudent}
            disabled={savingStudent || !studentFirstName.trim() || !studentLastName.trim()}
            accessibilityRole="button"
            accessibilityLabel="שמור תלמיד"
            style={[
              (savingStudent || !studentFirstName.trim() || !studentLastName.trim())
                ? AS.saveBtnDisabled
                : AS.saveBtn,
              ptr,
            ]}
          >
            {savingStudent ? (
              <ActivityIndicator color={Colors.primaryDark} />
            ) : (
              <Text style={AS.saveBtnText}>
                {editingStudent ? 'שמור שינויים' : 'הוסף תלמיד'}
              </Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={closeStudentSheet}
            accessibilityRole="button"
            accessibilityLabel="ביטול"
            style={[AS.cancelBtn, ptr]}
          >
            <Text style={AS.cancelBtnText}>ביטול</Text>
          </TouchableOpacity>
        </View>
      </AdminSheet>

      {toast && <PointsToast key={toast.id} text={toast.text} onDone={() => setToast(null)} />}
    </Screen>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  screen:   { flex: 1, backgroundColor: Colors.lilac },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },

  // ── Header — AS.headerInner; larger title on class detail ──
  teacherHeaderTitle: {
    fontSize: 24, fontWeight: '700', color: Colors.primaryDark,
    fontFamily: 'Fredoka_700Bold',
    textAlign: 'right', writingDirection: 'rtl',
  } as any,
  headerLeft: { flex: 1, minWidth: 0 },
  headerTitleWrap: { flex: 1, minWidth: 0 },
  headerTitleText: {
    textAlign: 'right',
    width: '100%',
    writingDirection: 'rtl',
  } as any,
  headerSub: {
    fontSize: 12, color: Colors.muted,
    writingDirection: 'rtl', textAlign: 'right', width: '100%', marginTop: 1,
  } as any,

  // ── Scroll content ──
  scrollContent: { flexGrow: 1 },

  // ── Jar ──
  jarSection: { alignItems: 'center', paddingTop: 4, paddingBottom: 40 },
  jarSectionDesktop: { width: 380, paddingBottom: 0 },
  countRow: { flexDirection: HEBREW_ROW, alignItems: 'baseline', gap: 10 },
  count: { fontSize: 84, lineHeight: 92, color: '#7A2AA8', fontFamily: 'Fredoka_700Bold' },
  countOf: { fontSize: 24, color: Colors.primaryDark, fontFamily: 'Fredoka_600SemiBold', writingDirection: 'rtl' },
  goalReachedBadge: {
    flexDirection: HEBREW_ROW, alignItems: 'center', gap: 7,
    backgroundColor: Colors.peach, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 7,
  },
  goalReachedText: { color: Colors.primaryDark, fontSize: 16, fontFamily: 'Fredoka_600SemiBold', writingDirection: 'rtl' },

  // ── White sheet with the button across its top edge ──
  /** Lets the white sheet reach the bottom even when the list is short. */
  column: { flexGrow: 1 },
  columns: { flexDirection: HEBREW_ROW, alignItems: 'flex-start', gap: 28, paddingTop: 44 },
  sheet: {
    flexGrow: 1, backgroundColor: Colors.card,
    borderTopLeftRadius: 34, borderTopRightRadius: 34,
  },
  sheetDesktop: { flex: 1, minWidth: 0, borderRadius: 34, paddingHorizontal: 28 },
  ctaWrap: { marginTop: -32 },
  cta: {
    flexDirection: HEBREW_ROW, alignItems: 'center', justifyContent: 'center', gap: 9,
    minHeight: 64, borderRadius: 22, backgroundColor: Colors.primary,
  },
  ctaGoal: { backgroundColor: Colors.mint },
  ctaText: { color: Colors.primaryDark, fontSize: 21, fontFamily: 'Fredoka_600SemiBold', writingDirection: 'rtl' },

  toast: {
    position: 'absolute', bottom: 34, alignSelf: 'center',
    backgroundColor: Colors.primaryDark, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 13,
  },
  toastText: { color: '#fff', fontSize: 19, fontFamily: 'Fredoka_600SemiBold', writingDirection: 'rtl' },

  sectionHint: {
    color: Colors.muted,
    fontSize: 12,
    textAlign: 'right',
    marginBottom: 8,
    writingDirection: 'rtl',
  } as any,
  giftPillRow: {
    flexDirection: HEBREW_ROW,
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  giftPill: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    minHeight: 44,
    justifyContent: 'center',
  },
  giftPillActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  giftPillInactive: { backgroundColor: '#fff', borderColor: Colors.border },
  giftPillText: { fontWeight: '600', fontSize: 14, writingDirection: 'rtl' } as any,
  giftPillTextActive: { color: Colors.primaryDark },
  giftPillTextInactive: { color: Colors.text },
  noGiftsBanner: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.warningSurface,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  noGiftsText: {
    flex: 1,
    color: Colors.warning,
    fontSize: 13,
    textAlign: 'right',
    writingDirection: 'rtl',
  } as any,

  pointsTabsSection: {
    marginTop: 20,
    marginBottom: 16,
  },
  pointsTabPanel: {
    minHeight: 120,
  },
  tabList: {
    gap: 0,
  },
  tabEmptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginTop: 8,
  },
  tabEmptyText: {
    color: Colors.muted,
    fontSize: 14,
    textAlign: 'center',
    writingDirection: 'rtl',
  } as any,
  classCtaRow: {
    marginBottom: 8,
    alignItems: 'flex-start',
  },
  classCreditNote: {
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'right',
    marginTop: 2,
    writingDirection: 'rtl',
  } as any,
  classCtaAddBtn: { backgroundColor: Colors.primaryLight, alignSelf: 'flex-start' },
  classCtaAddBtnText: {
    color: Colors.secondary,
    fontWeight: '700',
    fontSize: 14,
    fontFamily: 'Fredoka_700Bold',
    writingDirection: 'rtl',
  } as any,
  amountRow: {
    flexDirection: HEBREW_ROW,
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  amountBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  amountBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  amountBtnInactive: { backgroundColor: '#fff', borderColor: Colors.border },
  amountBtnText: { fontWeight: '700', fontSize: 16, color: Colors.text } as any,
  amountBtnTextActive: { color: Colors.primaryDark },

  studentsHeaderRow: {
    flexDirection: HEBREW_ROW,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  studentsLabel: {
    fontSize: 15, fontWeight: '700', color: Colors.muted,
    writingDirection: 'rtl',
  } as any,
  studentSearchInput: {
    marginBottom: 12,
  },
  studentPoints: {
    minWidth: 46, height: 46, borderRadius: 23, paddingHorizontal: 8,
    backgroundColor: Colors.peach, alignItems: 'center', justifyContent: 'center', marginLeft: 12,
  },
  studentPointsText: { color: Colors.primaryDark, fontSize: 19, fontFamily: 'Fredoka_700Bold' },
  giveBtn: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: Colors.brand,
    alignItems: 'center', justifyContent: 'center',
  },

  // ── Empty card ──
  emptyCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 32,
    alignItems: 'center', borderWidth: 1, borderColor: Colors.surface,
  },
  emptyIconBox: {
    width: 56, height: 56, backgroundColor: Colors.surface, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  emptyCardText: {
    color: Colors.muted, fontSize: 14, textAlign: 'center', writingDirection: 'rtl',
  } as any,
  emptyText: {
    color: Colors.muted, textAlign: 'center', paddingVertical: 32, writingDirection: 'rtl',
  } as any,

  // ── Sheet titles ──
  sheetTitle: {
    fontSize: 17, fontWeight: '700', color: Colors.primaryDark,
    textAlign: 'right', marginBottom: 4,
    fontFamily: 'Fredoka_700Bold', writingDirection: 'rtl',
  } as any,
  sheetSub: {
    color: Colors.muted, fontSize: 14, textAlign: 'right',
    marginBottom: 20, writingDirection: 'rtl',
  } as any,
  sectionLabel: {
    color: Colors.text, fontWeight: '600', fontSize: 14,
    textAlign: 'right', marginBottom: 4, writingDirection: 'rtl',
  } as any,
  deedRowWrap: {
    flexDirection: HEBREW_ROW,
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  deedPill: {
    paddingHorizontal: 16, paddingVertical: 12,
    borderRadius: 14, borderWidth: 2,
    alignItems: 'center', minWidth: 80,
  },
  deedPillActive:   { backgroundColor: Colors.primary, borderColor: Colors.primary },
  deedPillInactive: { backgroundColor: '#fff', borderColor: Colors.border },
  deedAmount: { fontWeight: '700', fontSize: 18 } as any,
  deedAmountActive:   { color: Colors.primaryDark },
  deedAmountInactive: { color: Colors.text },
  deedName: { fontSize: 11, marginTop: 3, textAlign: 'center', writingDirection: 'rtl' } as any,
  deedNameActive:   { color: Colors.primaryDark },
  deedNameInactive: { color: Colors.outline },

  // ── Note input ──
  noteInput: {
    backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border,
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12,
    color: Colors.text, fontSize: 14, textAlign: 'right', marginBottom: 20,
    writingDirection: 'rtl',
    fontFamily: 'Assistant_400Regular',
  } as any,

  // ── Form input ──
  formInput: {
    backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border,
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
    color: Colors.text, fontSize: 16, textAlign: 'right', marginBottom: 12,
    writingDirection: 'rtl',
  } as any,

  // ── History items ──
  historyItem: {
    flexDirection: HEBREW_ROW, alignItems: 'flex-start', justifyContent: 'space-between',
    backgroundColor: Colors.bg, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12,
    marginBottom: 8, borderWidth: 1, borderColor: Colors.surface,
  },
  historyItemLeft: { flex: 1, marginLeft: 12 },
  historyTopRow: { flexDirection: HEBREW_ROW, alignItems: 'center', gap: 8, marginBottom: 2 },
  historyAmtBadge: {
    backgroundColor: Colors.secondarySurface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2,
  },
  historyAmtText: { color: Colors.secondary, fontWeight: '700', fontSize: 12 } as any,
  historyDeedName: {
    color: Colors.text, fontWeight: '500', fontSize: 14,
    textAlign: 'right', writingDirection: 'rtl',
  } as any,
  historyNote: {
    color: Colors.outline, fontSize: 12, textAlign: 'right', marginTop: 2, writingDirection: 'rtl',
  } as any,
  historyMeta: { flexDirection: HEBREW_ROW, alignItems: 'center', gap: 4, marginTop: 4 },
  historyMetaText: { color: Colors.outline, fontSize: 12, writingDirection: 'rtl' } as any,
  historyMetaDot:  { color: Colors.border, fontSize: 12 },
  deleteBtn: {
    backgroundColor: Colors.dangerLight, borderRadius: 12,
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
  },
});
