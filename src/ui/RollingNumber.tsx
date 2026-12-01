import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { Text, type AppTextProps } from './Text';

/**
 * A number that rolls to its new value, so progress feels alive. Screen readers get the final
 * value; reduced motion shows it immediately.
 */
export function RollingNumber({
  value,
  duration = 700,
  format = (n: number) => n.toLocaleString(),
  ...rest
}: { value: number; duration?: number; format?: (n: number) => string } & Omit<AppTextProps, 'children'>) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const a = from.current;
    const b = value;
    const d = reduce ? 0 : duration;
    const start = Date.now();
    let raf = 0;
    const step = () => {
      const k = d === 0 ? 1 : Math.min(1, (Date.now() - start) / d);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (b - a) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = b;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduce]);

  return (
    <Text {...rest} accessibilityLabel={format(value)}>
      {format(shown)}
    </Text>
  );
}
