import { Text, View } from 'react-native';

import { useTheme } from '@/lib/theme';
import type { Dose } from '@/lib/types';
import { DoseRow } from './DoseRow';
import { Card, Divider } from './ui';

export function DoseList({ doses, empty }: { doses: Dose[]; empty: string }) {
  const c = useTheme();
  if (doses.length === 0) {
    return (
      <Card style={{ padding: 24 }}>
        <Text style={{ color: c.textSecondary, textAlign: 'center' }}>{empty}</Text>
      </Card>
    );
  }
  return (
    <Card>
      {doses.map((d, i) => (
        <View key={d.key}>
          {i > 0 && <Divider />}
          <DoseRow dose={d} />
        </View>
      ))}
    </Card>
  );
}
