import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import type { LeagueId } from '@/domain/progression';
import { METALS } from '@/theme/league';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

/**
 * A card edged in the league metal: riveted plates on Iron, a polished rim from Silver up.
 * Used sparingly (the panda's home on Today, the league screen, the paywall) so the metal
 * stays special.
 */
export function MetalFrame({
  league,
  children,
  padding = 20,
  style,
}: {
  league: LeagueId;
  children: ReactNode;
  padding?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radius } = useTheme();
  const metal = METALS[league];
  const iron = league === 'iron';
  return (
    <LinearGradient
      colors={metal.sheen}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ borderRadius: radius.xl, padding: iron ? 3 : 2 }, style]}>
      <View style={{ borderRadius: radius.xl - 2, backgroundColor: colors.surface, padding, overflow: 'hidden' }}>
        {children}
        {iron
          ? (['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
              <View
                key={corner}
                pointerEvents="none"
                style={[
                  styles.rivet,
                  { backgroundColor: metal.light, borderColor: metal.dark },
                  corner.includes('t') ? { top: 8 } : { bottom: 8 },
                  corner.includes('l') ? { left: 8 } : { right: 8 },
                ]}
              />
            ))
          : null}
      </View>
    </LinearGradient>
  );
}

/** Power toward the next league, filled with the league metal. */
export function PowerBar({ league, progress, height = 12 }: { league: LeagueId; progress: number; height?: number }) {
  const { colors } = useTheme();
  const metal = METALS[league];
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const w = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, progress));
  useEffect(() => {
    const target = Math.max(height, clamped * width);
    w.set(reduce ? target : withTiming(target, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [clamped, width, height, reduce, w]);
  const fill = useAnimatedStyle(() => ({ width: w.get() }));
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: colors.surfaceSunken, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: height / 2, overflow: 'hidden' }, fill]}>
        <LinearGradient colors={metal.sheen} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

/** The league badge: a shield in the league metal with its initial. */
export function LeagueEmblem({ league, size = 40, locked = false }: { league: LeagueId; size?: number; locked?: boolean }) {
  const { colors } = useTheme();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const metal = METALS[league];
  return (
    <Svg width={size} height={size * 1.15} viewBox="0 0 40 46" accessibilityLabel={`${metal.name} league${locked ? ', locked' : ''}`}>
      <Defs>
        <SvgGradient id={`em${uid}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={locked ? colors.surfaceRaised : metal.sheen[0]} />
          <Stop offset="0.5" stopColor={locked ? colors.border : metal.sheen[1]} />
          <Stop offset="1" stopColor={locked ? colors.surfaceRaised : metal.sheen[2]} />
        </SvgGradient>
      </Defs>
      <Path d="M20 2 L37 8 L35 28 Q32 38 20 44 Q8 38 5 28 L3 8 Z" fill={`url(#em${uid})`} stroke={locked ? colors.borderStrong : metal.dark} strokeWidth={2} />
      <SvgText x={20} y={29} fontSize={17} fontFamily={fonts.black} fontWeight="900" fill={locked ? colors.textSubtle : metal.ink} textAnchor="middle">
        {metal.name[0]}
      </SvgText>
    </Svg>
  );
}

const styles = StyleSheet.create({
  rivet: { position: 'absolute', width: 7, height: 7, borderRadius: 4, borderWidth: 1 },
});
