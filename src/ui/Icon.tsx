import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from './theme';

export type IconName =
  | 'card'
  | 'gift'
  | 'chart'
  | 'users'
  | 'list'
  | 'star'
  | 'sliders'
  | 'chevronLeft'
  | 'chevronRight'
  | 'close'
  | 'check'
  | 'plus'
  | 'minus'
  | 'logout'
  | 'lock'
  | 'search'
  | 'user'
  | 'store'
  | 'crown'
  | 'cake';

export function Icon({ name, size = 24, color = colors.ink, strokeWidth = 1.9 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {draw(name, color)}
    </Svg>
  );
}

function draw(name: IconName, color: string) {
  switch (name) {
    case 'card':
      return (
        <>
          <Rect x={3} y={4.5} width={18} height={15} rx={3.5} />
          <Circle cx={8.5} cy={10} r={1} fill={color} />
          <Circle cx={12} cy={10} r={1} fill={color} />
          <Circle cx={15.5} cy={10} r={1} fill={color} />
          <Circle cx={8.5} cy={14.5} r={1} fill={color} />
          <Circle cx={12} cy={14.5} r={1} />
        </>
      );
    case 'gift':
      return (
        <>
          <Path d="M20 12v9H4v-9" />
          <Path d="M2.5 7.5h19V12h-19z" />
          <Path d="M12 21V7.5" />
          <Path d="M12 7.5H8a2.5 2.5 0 1 1 0-5c2.5 0 4 5 4 5z" />
          <Path d="M12 7.5h4a2.5 2.5 0 1 0 0-5c-2.5 0-4 5-4 5z" />
        </>
      );
    case 'chart':
      return (
        <>
          <Path d="M3.5 3.5v17h17" />
          <Path d="M8 15v2.5M12.5 10.5v7M17 6.5v11" />
        </>
      );
    case 'users':
      return (
        <>
          <Circle cx={9} cy={8} r={3.5} />
          <Path d="M2.5 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5" />
          <Path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18 14.8c2 .7 3.2 2.4 3.5 5.2" />
        </>
      );
    case 'list':
      return <Path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01" />;
    case 'star':
      return <Path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.1 1.1-6.5L2.6 9.6l6.5-.9z" />;
    case 'sliders':
      return (
        <>
          <Path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <Circle cx={15} cy={7} r={2} />
          <Circle cx={9} cy={17} r={2} />
        </>
      );
    case 'chevronLeft':
      return <Path d="M15 5l-7 7 7 7" />;
    case 'chevronRight':
      return <Path d="M9 5l7 7-7 7" />;
    case 'close':
      return <Path d="M6 6l12 12M18 6L6 18" />;
    case 'check':
      return <Path d="M4.5 12.5l5 5 10-11" />;
    case 'plus':
      return <Path d="M12 5v14M5 12h14" />;
    case 'minus':
      return <Path d="M5 12h14" />;
    case 'logout':
      return (
        <>
          <Path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4" />
          <Path d="M16 8l4 4-4 4M20 12H9" />
        </>
      );
    case 'lock':
      return (
        <>
          <Rect x={5} y={11} width={14} height={9.5} rx={2.5} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </>
      );
    case 'search':
      return (
        <>
          <Circle cx={11} cy={11} r={6.5} />
          <Path d="M20 20l-4.2-4.2" />
        </>
      );
    case 'user':
      return (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4.5 20.5c.5-4 3.5-6 7.5-6s7 2 7.5 6" />
        </>
      );
    case 'store':
      return (
        <>
          <Path d="M4 9l1.5-5h13L20 9" />
          <Path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9" />
          <Path d="M5 12v8.5h14V12" />
        </>
      );
    case 'cake':
      return (
        <>
          <Rect x={4} y={11} width={16} height={9} rx={2.5} />
          <Path d="M4 15.5c2 1.6 4 1.6 6 0s4-1.6 6 0 3 1 4 0" />
          <Path d="M12 11V8M12 5.2c.9.9.9 1.8 0 2.6-.9-.8-.9-1.7 0-2.6z" />
        </>
      );
    case 'crown':
      return <Path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />;
  }
}
