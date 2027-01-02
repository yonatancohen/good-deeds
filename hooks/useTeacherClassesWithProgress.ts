/**
 * useTeacherClassesWithProgress
 *
 * Extends useTeacherClasses to add a per-class credit total
 * (sum of credit_events since last redemption_round).
 *
 * Because credit_events has no class_id column we:
 *   1. Fetch all students for the teacher's classes → Map<studentId, classId>
 *   2. Fetch last redemption_round per class
 *   3. Fetch all credit_events
 *   4. Filter / sum in JS using the per-class cutoff date
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useRefreshOnReturn } from '@/hooks/useRefreshOnReturn';
import { fetchAll } from '@/lib/fetchAll';
import { filterClassesByCurrentYear } from '@/lib/schoolYear';
import type { Tables } from '@/types/supabase';
import { useAuth } from '@/contexts/AuthContext';

type ClassRow = Tables<'classes'>;

export interface TeacherClassWithProgress {
  class: ClassRow;
  studentCount: number;
  totalCredits: number;   // credits accumulated since last redemption round
  colorIndex: number;     // stable index into CLASS_COLORS palette
}

interface UseTeacherClassesWithProgress {
  classes: TeacherClassWithProgress[];
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useTeacherClassesWithProgress(): UseTeacherClassesWithProgress {
  const { user } = useAuth();
  const [classes, setClasses] = useState<TeacherClassWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasData = useRef(false);

  const load = useCallback(async () => {
    if (!user) return;

    try {
      // ── Step 1: current-year classes for all teachers (no per-teacher access filter) ──
      const [settingsRes, classesRes] = await Promise.all([
        supabase.from('settings').select('current_year').limit(1).maybeSingle(),
        supabase.from('classes').select('*').is('deleted_at', null).order('name'),
      ]);

      if (settingsRes.error) throw settingsRes.error;
      if (classesRes.error) throw classesRes.error;

      const visibleClasses = filterClassesByCurrentYear(
        classesRes.data ?? [],
        settingsRes.data?.current_year,
      );

      if (visibleClasses.length === 0) {
        setClasses([]);
        setError(null);
        setLoading(false);
        return;
      }

      const classIds = visibleClasses.map((c) => c.id);

      // ── Step 2: students, redemptions and all points in parallel ─────────────
      const [studentsRes, redemptionsRes, classCreditsRes, creditsRes] = await Promise.all([
        fetchAll((from, to) =>
          supabase.from('students').select('id, class_id', { count: 'exact' })
            .in('class_id', classIds).order('id').range(from, to)),
        supabase
          .from('redemption_rounds')
          .select('class_id, redeemed_at')
          .in('class_id', classIds)
          .order('redeemed_at', { ascending: false }),
        fetchAll((from, to) =>
          supabase.from('class_credit_events').select('class_id, amount, created_at', { count: 'exact' })
            .in('class_id', classIds).order('id').range(from, to)),
        fetchAll((from, to) =>
          supabase.from('credit_events').select('student_id, amount, created_at', { count: 'exact' })
            .order('id').range(from, to)),
      ]);

      if (studentsRes.error) throw studentsRes.error;
      if (redemptionsRes.error) throw redemptionsRes.error;
      if (classCreditsRes.error) throw classCreditsRes.error;
      if (creditsRes.error) throw creditsRes.error;

      // student → class lookup
      const studentToClass = new Map<string, string>();
      const countByClass = new Map<string, number>();
      for (const s of studentsRes.data ?? []) {
        studentToClass.set(s.id, s.class_id);
        countByClass.set(s.class_id, (countByClass.get(s.class_id) ?? 0) + 1);
      }

      // last redemption per class (already ordered desc — first occurrence wins)
      const lastRedemption = new Map<string, string>();
      for (const r of redemptionsRes.data ?? []) {
        if (!lastRedemption.has(r.class_id)) {
          lastRedemption.set(r.class_id, r.redeemed_at);
        }
      }

      // ── Step 3: sum points since each class's last redemption ────────────────
      const creditsByClass = new Map<string, number>();
      for (const ev of creditsRes.data) {
        const classId = studentToClass.get(ev.student_id);
        if (!classId) continue;
        const cutoff = lastRedemption.get(classId);
        if (cutoff && ev.created_at <= cutoff) continue;
        creditsByClass.set(classId, (creditsByClass.get(classId) ?? 0) + ev.amount);
      }

      for (const cc of classCreditsRes.data ?? []) {
        const cutoff = lastRedemption.get(cc.class_id);
        if (cutoff && cc.created_at <= cutoff) continue;
        creditsByClass.set(
          cc.class_id,
          (creditsByClass.get(cc.class_id) ?? 0) + cc.amount,
        );
      }

      // ── Step 4: assemble result ──────────────────────────────────────────────
      const result: TeacherClassWithProgress[] = visibleClasses.map((c, i) => ({
        class: c,
        studentCount: countByClass.get(c.id) ?? 0,
        totalCredits: creditsByClass.get(c.id) ?? 0,
        colorIndex: i,
      }));

      setClasses(result);
      hasData.current = true;
      setError(null);
    } catch (err: unknown) {
      // A failed refresh keeps the numbers already on screen.
      if (!hasData.current) setError(err instanceof Error ? err.message : 'שגיאה בטעינת כיתות');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();

    const channel = supabase
      .channel(`teacher-classes-progress-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'classes' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'credit_events' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'class_credit_events' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'redemption_rounds' }, load)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  useRefreshOnReturn(load);

  return { classes, loading, error, refetch: load };
}
