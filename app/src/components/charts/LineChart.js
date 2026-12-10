import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Stop } from 'react-native-svg';
import { s } from '../../styles';
import { C } from '../../theme';
import { AnimatedCircle, AnimatedPath, useTween } from '../animation';

/* ---------- 1 · Progress ---------- */

export function LineChart({ active, labels, values, sel, onSelect }) {
  const [w, setW] = useState(0);
  const H = 200, pl = 22, pr = 22, pt = 18, pb = 34;
  const p = useTween(1, active, 1500);
  const n = values.length;
  const lo = Math.min(...values) - 2.5;
  const hi = Math.max(...values) + 2.5;
  const pts = values.map((v, i) => ({
    x: n === 1 ? w / 2 : pl + i * ((w - pl - pr) / (n - 1)),
    y: pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb),
  }));
  let len = 0;
  for (let i = 1; i < pts.length; i += 1) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' ');
  const base = H - pb;
  const area = w > 0 ? `${line} L${pts[n - 1].x.toFixed(1)} ${base} L${pts[0].x.toFixed(1)} ${base} Z` : '';
  const step = n > 1 ? 0.7 / n : 0.2;
  return (
    <View style={s.chart} onLayout={(e) => setW(e.nativeEvent.layout.width - 24)}>
      {w > 0 && (
        <View style={{ width: w, height: H }}>
          <Svg width={w} height={H}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.lime} stopOpacity="0.30" />
                <Stop offset="1" stopColor={C.lime} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {[0, 1, 2, 3].map((g) => (
              <Line key={g} x1={pl} x2={w - pr} y1={pt + g * ((base - pt) / 3)} y2={pt + g * ((base - pt) / 3)} stroke={C.line} strokeWidth="1" />
            ))}
            <AnimatedPath d={area} fill="url(#area)" fillOpacity={p.interpolate({ inputRange: [0.5, 1], outputRange: [0, 1], extrapolate: 'clamp' })} />
            <AnimatedPath
              d={line} fill="none" stroke={C.lime} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray={[len + 2, len + 2]}
              strokeDashoffset={p.interpolate({ inputRange: [0, 1], outputRange: [len + 2, 0] })}
            />
            {pts.map((q, i) => {
              const isSel = i === sel;
              const R = isSel ? 9 : 6;
              const a = 0.1 + i * step;
              return (
                <React.Fragment key={i}>
                  {isSel && <Circle cx={q.x} cy={q.y} r={15} fill="none" stroke="rgba(163,230,53,0.35)" strokeWidth={2} />}
                  <AnimatedCircle
                    cx={q.x} cy={q.y}
                    r={p.interpolate({ inputRange: [a, a + 0.12], outputRange: [0, R], extrapolate: 'clamp' })}
                    fill={isSel ? C.lime : C.card} stroke={C.lime} strokeWidth={isSel ? 0 : 3.5}
                  />
                </React.Fragment>
              );
            })}
          </Svg>
          {pts.map((q, i) => (
            <Pressable
              key={i} onPress={() => onSelect(i)} hitSlop={6}
              style={{ position: 'absolute', left: q.x - 24, top: 0, width: 48, height: H }}
            >
              <Text style={{ position: 'absolute', left: 6, width: 36, textAlign: 'center', top: H - 24, color: i === sel ? C.lime : C.muted, fontSize: 12, fontWeight: i === sel ? '800' : '400' }}>
                {labels[i]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
