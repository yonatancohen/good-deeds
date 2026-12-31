/**
 * The school's default teacher password. It is set in Settings and kept, hashed,
 * in the database: the app can set and apply it, but never read it.
 */
import { supabase } from '@/lib/supabase';

type Failure = { ok: false; message: string };

function mapError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('default password not set')) return 'עוד לא הוגדרה סיסמת ברירת מחדל. אפשר להגדיר אותה בהגדרות.';
  if (m.includes('publicly known')) return 'הסיסמה הזו פורסמה בעבר ואינה בטוחה. בחרו סיסמה אחרת.';
  if (m.includes('at least 8')) return 'הסיסמה חייבת להכיל לפחות 8 תווים.';
  if (m.includes('could not find the function')) return 'יש להריץ את המיגרציה 011_teacher_default_password ב-Supabase.';
  return message;
}

export async function hasTeacherDefaultPassword(): Promise<{ ok: true; isSet: boolean } | Failure> {
  const { data, error } = await supabase.rpc('admin_has_teacher_default_password');
  return error ? { ok: false, message: mapError(error.message) } : { ok: true, isSet: data === true };
}

export async function setTeacherDefaultPassword(password: string): Promise<{ ok: true } | Failure> {
  const { error } = await supabase.rpc('admin_set_teacher_default_password', { p_password: password });
  return error ? { ok: false, message: mapError(error.message) } : { ok: true };
}

/** Reset every active teacher (never admins) to the default password. */
export async function resetAllTeacherPasswords(): Promise<{ ok: true; count: number } | Failure> {
  const { data, error } = await supabase.rpc('admin_reset_teacher_passwords');
  return error ? { ok: false, message: mapError(error.message) } : { ok: true, count: data ?? 0 };
}

export async function resetTeacherPassword(userId: string): Promise<{ ok: true } | Failure> {
  const { error } = await supabase.rpc('admin_reset_teacher_password', { p_user_id: userId });
  return error ? { ok: false, message: mapError(error.message) } : { ok: true };
}
