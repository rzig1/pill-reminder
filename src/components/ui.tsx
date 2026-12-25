import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/lib/theme';
import type { MedForm } from '@/lib/types';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const formIcons: Record<MedForm, IconName> = {
  pill: 'pill',
  capsule: 'pill-multiple',
  liquid: 'bottle-tonic-plus',
  injection: 'needle',
  drops: 'eyedropper',
  inhaler: 'spray',
};

export function Icon(props: ComponentProps<typeof MaterialCommunityIcons>) {
  return <MaterialCommunityIcons {...props} />;
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useTheme();
  return <View style={[{ backgroundColor: c.card, borderRadius: radius.card, overflow: 'hidden' }, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const c = useTheme();
  return <Text style={[styles.sectionTitle, { color: c.textSecondary }]}>{children}</Text>;
}

export function Divider() {
  const c = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: 72 }} />;
}

/** Round badge with the medication's form icon on its colour. */
export function MedBadge({ form, color, size = 44 }: { form: MedForm; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color + '22',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={formIcons[form]} size={size * 0.5} color={color} />
    </View>
  );
}

/** One UI–style round checkbox. */
export function CheckCircle({
  state,
  color,
  onPress,
  accessibilityLabel,
  testID,
}: {
  testID?: string;
  state: 'pending' | 'taken' | 'skipped';
  color: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const c = useTheme();
  const filled = state === 'taken';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: filled }}
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.check,
        {
          borderColor: filled ? color : c.textTertiary,
          backgroundColor: filled ? color : 'transparent',
        },
      ]}
    >
      {filled && <Icon name="check" size={18} color="#fff" />}
      {state === 'skipped' && <Icon name="minus" size={18} color={c.textTertiary} />}
    </Pressable>
  );
}

export function PrimaryButton({
  label,
  onPress,
  color,
  testID,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  testID?: string;
}) {
  const c = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      style={({ pressed }) => [styles.primary, { backgroundColor: color ?? c.primary, opacity: pressed ? 0.85 : 1 }]}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 8,
    marginHorizontal: 8,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    height: 52,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
