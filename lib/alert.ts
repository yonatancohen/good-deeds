import { Alert as NativeAlert, Platform, type AlertButton } from 'react-native';
import { webNotice } from '@/components/ConfirmDialog';

/**
 * Same call as React Native's `Alert.alert`, which does nothing on web.
 * - Web:    one-button notice (ConfirmDialog). Closing it any way runs the button's onPress.
 * - Native: the system alert.
 * For a question with a cancel option, use `confirmAction` from '@/lib/confirm'.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: [AlertButton]) {
    if (Platform.OS !== 'web') {
      NativeAlert.alert(title, message, buttons);
      return;
    }
    webNotice(title, message ?? '', buttons?.[0]?.text).then(() => buttons?.[0]?.onPress?.());
  },
};
