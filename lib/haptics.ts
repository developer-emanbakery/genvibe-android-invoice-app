import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export function tapLight(): void {
  if (Platform.OS === 'web') return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}
