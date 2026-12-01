import { useEffect, useId } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { leagueIndex, type LeagueId, type PandaMood, type PathId } from '@/domain/progression';
import { METALS, PATH_LOOKS } from '@/theme/league';

const INK = '#141816';
const FUR = '#FAFBF8';
const FUR_SHADE = '#DDE3DE';
const WOOD = '#9A6A3A';
const BLUSH = '#FF9DB0';
/** A soft rim so the black fur reads on a dark background. */
const RIM = '#55625B';

export interface PandaProps {
  league: LeagueId;
  path: PathId | null;
  mood?: PandaMood;
  /** 0–1: how bright the aura is (last 7 days completion). */
  energy?: number;
  size?: number;
  /** Gentle breathing idle animation (off when the OS asks for reduced motion). */
  animated?: boolean;
  /** Spoken label; the panda's name is a nice touch. */
  name?: string;
}

/** Four-point sparkle centred on (x, y). */
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} Q${x + r * 0.18} ${y - r * 0.18} ${x + r} ${y} Q${x + r * 0.18} ${y + r * 0.18} ${x} ${y + r} Q${x - r * 0.18} ${y + r * 0.18} ${x - r} ${y} Q${x - r * 0.18} ${y - r * 0.18} ${x} ${y - r} Z`;

/**
 * The panda: the character the whole app is built around. Its armor is the league metal, its
 * gear and aura come from the chosen path, and its face reacts to how today is going.
 */
export function Panda({ league, path, mood = 'ready', energy = 0.5, size = 160, animated = true, name = 'Panda' }: PandaProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const metal = METALS[league];
  const tier = leagueIndex(league); // 0 iron … 4 diamond
  const aura = path ? PATH_LOOKS[path].aura : metal.light;
  const auraOpacity = 0.18 + 0.5 * Math.max(0, Math.min(1, energy));

  const reduce = useReducedMotion();
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!animated || reduce) return;
    breath.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [animated, reduce, breath]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -3 * breath.get() }, { scale: 1 + 0.02 * breath.get() }],
  }));

  const id = (k: string) => `${k}${uid}`;
  const url = (k: string) => `url(#${id(k)})`;

  return (
    <Animated.View
      style={[{ width: size, height: size * 1.1 }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${name}, a ${METALS[league].name} league${path ? ` ${path}` : ''} panda, feeling ${mood}`}>
      <Svg width={size} height={size * 1.1} viewBox="0 0 200 220">
        <Defs>
          <RadialGradient id={id('aura')} cx="0.5" cy="0.55" r="0.5">
            <Stop offset="0" stopColor={aura} stopOpacity={auraOpacity} />
            <Stop offset="0.7" stopColor={aura} stopOpacity={auraOpacity * 0.35} />
            <Stop offset="1" stopColor={aura} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={id('metal')} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={metal.sheen[0]} />
            <Stop offset="0.45" stopColor={metal.sheen[1]} />
            <Stop offset="1" stopColor={metal.sheen[2]} />
          </LinearGradient>
          <LinearGradient id={id('blade')} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#C9D3DA" />
            <Stop offset="0.5" stopColor="#FFFFFF" />
            <Stop offset="1" stopColor="#9AA6AF" />
          </LinearGradient>
          <RadialGradient id={id('orb')} cx="0.4" cy="0.35" r="0.65">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="1" stopColor={aura} />
          </RadialGradient>
        </Defs>

        {/* Aura: brighter on good weeks */}
        <Circle cx={100} cy={122} r={98} fill={url('aura')} />
        <PathParticles path={path} color={aura} />

        {/* Gear behind the body */}
        {path === 'ranger' ? (
          <G>
            <Path d="M46 104 Q14 150 48 206" stroke={WOOD} strokeWidth={6} fill="none" strokeLinecap="round" />
            <Line x1={46} y1={104} x2={48} y2={206} stroke="#E8E2D2" strokeWidth={1.5} />
          </G>
        ) : null}
        {path === 'mage' ? (
          <G>
            <Rect x={154} y={96} width={7} height={112} rx={3.5} fill={WOOD} />
            <Circle cx={157.5} cy={90} r={16} fill={aura} opacity={0.3} />
            <Circle cx={157.5} cy={90} r={11} fill={url('orb')} />
          </G>
        ) : null}
        {path === 'warrior' ? (
          <G rotation={18} origin="160, 150">
            <Path d="M156 72 L164 72 L166 150 L154 150 Z" fill={url('blade')} />
            <Path d="M160 66 L166 74 L154 74 Z" fill="#E6ECF0" />
            <Rect x={146} y={148} width={28} height={7} rx={3.5} fill={metal.dark} />
            <Rect x={156.5} y={155} width={7} height={22} rx={3} fill={WOOD} />
            <Circle cx={160} cy={180} r={5} fill={metal.base} />
          </G>
        ) : null}

        {/* Legs and body */}
        <Ellipse cx={76} cy={202} rx={18} ry={13} fill={INK} stroke={RIM} strokeWidth={2} />
        <Ellipse cx={124} cy={202} rx={18} ry={13} fill={INK} stroke={RIM} strokeWidth={2} />
        <Ellipse cx={100} cy={160} rx={52} ry={47} fill={FUR} stroke={FUR_SHADE} strokeWidth={2} />
        <Ellipse cx={54} cy={160} rx={14} ry={25} fill={INK} stroke={RIM} strokeWidth={2} rotation={22} origin="54, 160" />
        <Ellipse cx={146} cy={160} rx={14} ry={25} fill={INK} stroke={RIM} strokeWidth={2} rotation={-22} origin="146, 160" />

        {/* Chest plate: the league metal */}
        <Path d="M68 136 Q100 124 132 136 L128 178 Q100 200 72 178 Z" fill={url('metal')} stroke={metal.dark} strokeWidth={2} />
        {tier >= 1 ? <Path d="M78 140 Q92 134 104 136 L84 176 Q78 172 76 166 Z" fill="#FFFFFF" opacity={0.28} /> : null}
        {tier === 0
          ? [
              [77, 143],
              [123, 143],
              [80, 172],
              [120, 172],
            ].map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={2.6} fill={metal.detail} stroke={metal.dark} strokeWidth={0.8} />)
          : null}
        {tier >= 3 ? <Path d="M70 140 Q100 129 130 140" stroke={metal.light} strokeWidth={2.5} fill="none" /> : null}
        {tier >= 4 ? (
          <G opacity={0.7}>
            <Line x1={100} y1={130} x2={86} y2={186} stroke={metal.detail} strokeWidth={1} />
            <Line x1={100} y1={130} x2={114} y2={186} stroke={metal.detail} strokeWidth={1} />
            <Line x1={74} y1={160} x2={126} y2={160} stroke={metal.detail} strokeWidth={1} />
          </G>
        ) : null}
        <PathEmblem path={path} color={metal.ink} />
        {tier >= 2 ? <Circle cx={100} cy={141} r={5} fill={aura} stroke={metal.detail} strokeWidth={1.5} /> : null}

        {/* Shoulder pads (Silver+) and gauntlets (Platinum+) */}
        {tier >= 1 ? (
          <G>
            <Ellipse cx={56} cy={140} rx={18} ry={11} fill={url('metal')} stroke={metal.dark} strokeWidth={1.5} rotation={22} origin="56, 140" />
            <Ellipse cx={144} cy={140} rx={18} ry={11} fill={url('metal')} stroke={metal.dark} strokeWidth={1.5} rotation={-22} origin="144, 140" />
          </G>
        ) : null}
        {tier >= 3 ? (
          <G>
            <Ellipse cx={46} cy={180} rx={11} ry={8} fill={url('metal')} stroke={metal.dark} strokeWidth={1.2} />
            <Ellipse cx={154} cy={180} rx={11} ry={8} fill={url('metal')} stroke={metal.dark} strokeWidth={1.2} />
          </G>
        ) : null}

        {/* Monk prayer beads */}
        {path === 'monk'
          ? Array.from({ length: 9 }, (_, i) => {
              const t = i / 8;
              const x = 70 + 60 * t;
              const y = 132 + 14 * Math.sin(Math.PI * t);
              return <Circle key={i} cx={x} cy={y} r={3.6} fill={i === 4 ? aura : '#8A5A2B'} />;
            })
          : null}

        {/* Head */}
        <Circle cx={50} cy={38} r={21} fill={INK} stroke={RIM} strokeWidth={2.5} />
        <Circle cx={150} cy={38} r={21} fill={INK} stroke={RIM} strokeWidth={2.5} />
        <Circle cx={50} cy={38} r={9} fill="#39423E" />
        <Circle cx={150} cy={38} r={9} fill="#39423E" />
        <Ellipse cx={100} cy={86} rx={64} ry={56} fill={FUR} stroke={FUR_SHADE} strokeWidth={2} />

        {/* Helmet band: every league; rivets on Iron, a gem from Gold, a crown at Diamond */}
        <Path d="M40 76 Q100 26 160 76 L155 87 Q100 44 45 87 Z" fill={url('metal')} stroke={metal.dark} strokeWidth={1.5} />
        {tier === 0 ? (
          <G>
            <Circle cx={60} cy={67} r={2.2} fill={metal.detail} />
            <Circle cx={140} cy={67} r={2.2} fill={metal.detail} />
            <Circle cx={100} cy={52} r={2.2} fill={metal.detail} />
          </G>
        ) : null}
        {tier >= 2 ? <Circle cx={100} cy={52} r={5.5} fill={aura} stroke={metal.detail} strokeWidth={1.5} /> : null}
        {tier >= 4 ? (
          <Path d="M80 46 L86 30 L93 42 L100 24 L107 42 L114 30 L120 46 Q100 38 80 46 Z" fill={url('metal')} stroke={metal.dark} strokeWidth={1.2} />
        ) : null}

        {/* Face */}
        <Ellipse cx={74} cy={94} rx={16} ry={20} fill={INK} rotation={-25} origin="74, 94" />
        <Ellipse cx={126} cy={94} rx={16} ry={20} fill={INK} rotation={25} origin="126, 94" />
        <Eyes mood={mood} />
        {mood === 'happy' || mood === 'radiant' ? (
          <G opacity={0.45}>
            <Circle cx={58} cy={112} r={7} fill={BLUSH} />
            <Circle cx={142} cy={112} r={7} fill={BLUSH} />
          </G>
        ) : null}
        <Path d="M93 106 Q100 101 107 106 Q100 114 93 106 Z" fill={INK} />
        <Mouth mood={mood} />

        {tier >= 4 ? (
          <G fill="#FFFFFF">
            <Path d={sparkle(30, 70, 6)} />
            <Path d={sparkle(172, 56, 5)} />
            <Path d={sparkle(178, 140, 4)} />
          </G>
        ) : null}
      </Svg>
    </Animated.View>
  );
}

function Eyes({ mood }: { mood: PandaMood }) {
  if (mood === 'happy') {
    return (
      <G stroke="#FFFFFF" strokeWidth={3.5} fill="none" strokeLinecap="round">
        <Path d="M68 96 Q76 87 84 96" />
        <Path d="M116 96 Q124 87 132 96" />
      </G>
    );
  }
  if (mood === 'resting') {
    return (
      <G stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round">
        <Path d="M68 94 Q76 100 84 94" />
        <Path d="M116 94 Q124 100 132 94" />
      </G>
    );
  }
  const big = mood === 'radiant';
  const r = big ? 8 : 6.5;
  return (
    <G>
      {mood === 'determined' ? (
        <G stroke={INK} strokeWidth={4.5} strokeLinecap="round">
          <Line x1={60} y1={66} x2={84} y2={74} />
          <Line x1={140} y1={66} x2={116} y2={74} />
        </G>
      ) : null}
      <Circle cx={76} cy={93} r={r} fill="#FFFFFF" />
      <Circle cx={124} cy={93} r={r} fill="#FFFFFF" />
      <Circle cx={77} cy={94} r={r * 0.58} fill={INK} />
      <Circle cx={125} cy={94} r={r * 0.58} fill={INK} />
      <Circle cx={78.6} cy={92} r={1.6} fill="#FFFFFF" />
      <Circle cx={126.6} cy={92} r={1.6} fill="#FFFFFF" />
      {big ? (
        <G fill="#FFFFFF">
          <Circle cx={75} cy={96.5} r={1} />
          <Circle cx={123} cy={96.5} r={1} />
        </G>
      ) : null}
    </G>
  );
}

function Mouth({ mood }: { mood: PandaMood }) {
  switch (mood) {
    case 'radiant':
      return (
        <G>
          <Path d="M88 114 Q100 134 112 114 Z" fill="#3A1A1A" />
          <Path d="M94 122 Q100 128 106 122 Q100 119 94 122 Z" fill={BLUSH} />
        </G>
      );
    case 'happy':
      return <Path d="M89 115 Q100 127 111 115" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />;
    case 'determined':
      return <Path d="M92 119 L108 117" stroke={INK} strokeWidth={3} fill="none" strokeLinecap="round" />;
    case 'resting':
      return <Path d="M95 118 Q100 121 105 118" stroke={INK} strokeWidth={2.5} fill="none" strokeLinecap="round" />;
    default:
      return <Path d="M92 117 Q100 123 108 117" stroke={INK} strokeWidth={2.8} fill="none" strokeLinecap="round" />;
  }
}

/** A small mark of the path on the chest plate. */
function PathEmblem({ path, color }: { path: PathId | null; color: string }) {
  const y = 162;
  switch (path) {
    case 'warrior':
      return <Path d={`M100 ${y - 9} L108 ${y - 5} L106 ${y + 4} Q100 ${y + 10} 94 ${y + 4} L92 ${y - 5} Z`} fill="none" stroke={color} strokeWidth={2} />;
    case 'mage':
      return <Path d={sparkle(100, y, 8)} fill={color} />;
    case 'monk':
      return <Circle cx={100} cy={y} r={6.5} fill="none" stroke={color} strokeWidth={2.2} strokeDasharray="34 8" />;
    case 'ranger':
      return <Path d={`M100 ${y - 9} Q109 ${y} 100 ${y + 9} Q91 ${y} 100 ${y - 9} Z M100 ${y - 6} L100 ${y + 7}`} fill="none" stroke={color} strokeWidth={1.8} />;
    default:
      return null;
  }
}

/** Embers, sparkles, light rays or leaves floating around the panda. */
function PathParticles({ path, color }: { path: PathId | null; color: string }) {
  if (!path) return null;
  const spots: [number, number, number][] = [
    [24, 118, 4],
    [178, 104, 5],
    [36, 176, 3],
    [168, 186, 4],
    [30, 34, 3],
  ];
  if (path === 'mage') {
    return (
      <G fill={color}>
        {spots.map(([x, y, r]) => (
          <Path key={`${x}-${y}`} d={sparkle(x, y, r + 2)} />
        ))}
      </G>
    );
  }
  if (path === 'monk') {
    return (
      <G stroke={color} strokeWidth={2} strokeLinecap="round" opacity={0.7}>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (Math.PI / 3) * i + Math.PI / 6;
          return <Line key={i} x1={100 + 84 * Math.cos(a)} y1={122 + 84 * Math.sin(a)} x2={100 + 96 * Math.cos(a)} y2={122 + 96 * Math.sin(a)} />;
        })}
      </G>
    );
  }
  if (path === 'ranger') {
    return (
      <G fill={color}>
        {spots.map(([x, y, r]) => (
          <Ellipse key={`${x}-${y}`} cx={x} cy={y} rx={r + 3} ry={r} rotation={-35} origin={`${x}, ${y}`} />
        ))}
      </G>
    );
  }
  return (
    <G fill={color}>
      {spots.map(([x, y, r]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity={0.85} />
      ))}
    </G>
  );
}
