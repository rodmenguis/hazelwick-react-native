import { useMemo } from 'react';
import qrcode from 'qrcode-generator';
import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from './theme';

/** Draws a QR code of `value` as one SVG path. Pure JS, no network. */
export function QrCode({ value, size = 168 }: { value: string; size?: number }) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
      }
    }
    return { path: d, count: n };
  }, [value]);

  const quiet = 2;
  const box = count + quiet * 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} accessibilityLabel={`QR code for ${value}`}>
      <Rect x={0} y={0} width={box} height={box} fill={colors.white} />
      <Path d={path} transform={`translate(${quiet} ${quiet})`} fill={colors.ink} />
    </Svg>
  );
}
