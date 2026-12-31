import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, useTheme } from '@/lib/theme';
import { Icon, type IconName } from './ui';

export type SheetAction = {
  label: string;
  icon: IconName;
  onPress: () => void;
  color?: string;
};

/** One UI–style bottom sheet: a title, a list of actions with icons, and Cancel. */
export function ActionSheet({
  visible,
  title,
  subtitle,
  actions,
  cancelLabel,
  onClose,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  actions: SheetAction[];
  cancelLabel: string;
  onClose: () => void;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: c.card, marginBottom: insets.bottom + 12 }]}>
          <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>
            {title}
          </Text>
          {!!subtitle && <Text style={[styles.subtitle, { color: c.textSecondary }]}>{subtitle}</Text>}
          <View style={{ marginTop: 8 }}>
            {actions.map((a) => (
              <Pressable
                key={a.label}
                onPress={() => {
                  onClose();
                  a.onPress();
                }}
                style={({ pressed }) => [styles.action, pressed && { backgroundColor: c.overlay }]}
              >
                <View style={[styles.actionIcon, { backgroundColor: (a.color ?? c.primary) + '1F' }]}>
                  <Icon name={a.icon} size={20} color={a.color ?? c.primary} />
                </View>
                <Text style={[styles.actionText, { color: c.text }]}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.cancel, { backgroundColor: c.input }, pressed && { opacity: 0.7 }]}
          >
            <Text style={[styles.cancelText, { color: c.text }]}>{cancelLabel}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end', paddingHorizontal: 12 },
  sheet: { borderRadius: radius.card, padding: 20 },
  title: { fontSize: 19, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 8, borderRadius: 16 },
  actionIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontSize: 16, fontWeight: '600', flex: 1 },
  cancel: { marginTop: 12, height: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 16, fontWeight: '700' },
});
