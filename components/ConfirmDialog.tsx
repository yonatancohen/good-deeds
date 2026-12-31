/**
 * Cross-platform confirmation dialog.
 * On web: renders a beautiful centered modal with overlay.
 * On native: falls back to Alert.alert.
 *
 * Usage:
 *   1. Wrap your app with <ConfirmProvider />
 *   2. Call confirmAction(title, message, onConfirm) anywhere
 *      or Alert.alert(title, message) from '@/lib/alert' for a one-button notice
 */
import React, {
  useEffect, useRef, useState,
} from 'react';
import {
  View, TouchableOpacity, StyleSheet,
  Modal, Animated, Platform,
} from 'react-native';
import { Text } from '@/components/Text';
import { Colors } from '@/components/ui';
import { CircleCheck, Info, TriangleAlert } from 'lucide-react-native';
import { shadow } from '@/lib/shadow';
import { HEBREW_ROW, HEADER_ROW } from '@/lib/rtlLayout';

// ── Module-level bridge (imperative API) ─────────────────────────────────────
type DialogKind = 'confirm' | 'error' | 'success' | 'info';

interface DialogRequest {
  kind: DialogKind;
  title: string;
  message: string;
  buttonLabel: string;
}

type ShowFn = (request: DialogRequest) => Promise<boolean>;
let _show: ShowFn | null = null;

export async function webConfirm(
  title: string,
  message: string,
  confirmLabel = 'מחיקה',
): Promise<boolean> {
  if (!_show) return false;
  return _show({ kind: 'confirm', title, message, buttonLabel: confirmLabel });
}

/** One-button notice. Resolves once it is closed. */
export async function webNotice(
  title: string,
  message: string,
  buttonLabel = 'אישור',
): Promise<void> {
  if (!_show) return;
  // The system alerts put an emoji in the title; here the icon says it.
  const kind = title.startsWith('✅')
    ? 'success'
    : title.startsWith('⚠️') || title === 'שגיאה' ? 'error' : 'info';
  await _show({ kind, title: title.replace(/^(✅|⚠️)\s*/u, ''), message, buttonLabel });
}

const ICONS = {
  confirm: { Icon: TriangleAlert, color: Colors.danger, bg: Colors.dangerLight },
  error:   { Icon: TriangleAlert, color: Colors.danger, bg: Colors.dangerLight },
  success: { Icon: CircleCheck, color: Colors.success, bg: Colors.successLight },
  info:    { Icon: Info, color: Colors.brand, bg: Colors.surface },
};

// ── Provider ──────────────────────────────────────────────────────────────────
interface QueuedDialog extends DialogRequest {
  id: number;
  resolve: (confirmed: boolean) => void;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  // A queue, so a message raised while another is open is not lost.
  const [queue, setQueue] = useState<QueuedDialog[]>([]);
  const nextId = useRef(0);
  const current = queue[0];

  // Only register on web — native uses Alert.alert directly
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    _show = (request) =>
      new Promise<boolean>((resolve) => {
        const id = nextId.current++;
        setQueue((prev) => [...prev, { ...request, id, resolve }]);
      });
    return () => { _show = null; };
  }, []);

  function respond(dialog: QueuedDialog, result: boolean) {
    setQueue((prev) => prev.filter((d) => d.id !== dialog.id));
    dialog.resolve(result);
  }

  return (
    <>
      {children}
      {/* Mounted only while open: web modals stack in mount order, so this lands above any open sheet. */}
      {current && (
        <Dialog key={current.id} dialog={current} onRespond={(result) => respond(current, result)} />
      )}
    </>
  );
}

function Dialog({ dialog, onRespond }: { dialog: DialogRequest; onRespond: (result: boolean) => void }) {
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 260, friction: 24, useNativeDriver: true }),
    ]).start();
  }, []);

  const isConfirm = dialog.kind === 'confirm';
  const { Icon, color, bg } = ICONS[dialog.kind];

  return (
    <Modal visible transparent animationType="none" onRequestClose={() => onRespond(false)}>
      {/* Overlay */}
      <Animated.View style={[S.overlay, { opacity: fadeAnim }]}>
        <TouchableOpacity
          style={S.overlayTouch}
          activeOpacity={1}
          onPress={() => onRespond(false)}
          accessible={false}
        />

        {/* Card */}
        <Animated.View
          accessibilityRole="alert"
          style={[S.card, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}
        >
          {/* Icon */}
          <View style={[S.iconWrap, { backgroundColor: bg }]}>
            <Icon size={26} color={color} />
          </View>

          {/* Text */}
          {!!dialog.title && <Text style={S.title}>{dialog.title}</Text>}
          {!!dialog.message && (
            <Text style={[S.message, !dialog.title && S.messageOnly]}>{dialog.message}</Text>
          )}

          {/* Buttons */}
          <View style={S.btns}>
            {isConfirm && (
              <TouchableOpacity
                onPress={() => onRespond(false)}
                style={S.btnCancel}
                accessibilityRole="button"
                accessibilityLabel="ביטול"
              >
                <Text style={S.btnCancelText}>ביטול</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => onRespond(true)}
              style={[S.btnConfirm, !isConfirm && S.btnOk]}
              accessibilityRole="button"
              accessibilityLabel={dialog.buttonLabel}
            >
              <Text style={[S.btnConfirmText, !isConfirm && S.btnOkText]}>{dialog.buttonLabel}</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(42,11,61,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTouch: {
    ...StyleSheet.absoluteFillObject,
  },
  card: {
    width: 320,
    backgroundColor: '#fff',
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'center',
    ...shadow(Colors.text, 16, 32, 0.18, 24),
  },
  iconWrap: {
    width: 56, height: 56, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 17, fontWeight: '700', color: Colors.text,
    textAlign: 'center', marginBottom: 8,
    fontFamily: 'Fredoka_700Bold',
  } as any,
  message: {
    fontSize: 14, color: Colors.outline,
    textAlign: 'center', lineHeight: 20,
    marginBottom: 4,
  } as any,
  messageOnly: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: Colors.text } as any,
  btns: {
    flexDirection: HEADER_ROW, gap: 10, marginTop: 22, width: '100%',
  },
  btnCancel: {
    flex: 1, height: 46, borderRadius: 12,
    backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  btnCancelText: {
    fontSize: 15, fontWeight: '600', color: Colors.outline,
  } as any,
  btnConfirm: {
    flex: 1, height: 46, borderRadius: 12,
    backgroundColor: Colors.danger,
    alignItems: 'center', justifyContent: 'center',
  },
  btnOk: { backgroundColor: Colors.primary },
  btnOkText: { color: Colors.primaryDark },
  btnConfirmText: {
    fontSize: 15, fontWeight: '700', color: '#fff',
  } as any,
});
