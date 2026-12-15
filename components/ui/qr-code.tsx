import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radii } from '@/constants/theme';

const N = 21;

function buildPath(): string {
  let d = '';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      let on: boolean;
      if (finder) {
        const a = x % 14;
        const b = y % 14;
        on = a === 0 || a === 6 || b === 0 || b === 6 || (a > 1 && a < 5 && b > 1 && b < 5);
      } else {
        on = (x * 7 + y * 13 + x * y) % 3 === 0;
      }
      if (on) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return d;
}

const PATH = buildPath();

/** Decorative placeholder QR; the real one comes from Odoo. */
export function QrCode({ size = 132 }: { size?: number }) {
  return (
    <View
      accessible
      accessibilityLabel="Demo QR code"
      style={{ padding: 10, borderRadius: radii.field, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line }}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${N} ${N}`}>
        <Path d={PATH} fill={colors.ink} />
      </Svg>
    </View>
  );
}
