import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Stop } from 'react-native-svg';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { AnimatedCircle, AnimatedPath, useTween } from '../animation';

export function LineChart({ active, labels, values, sel, onSelect }) {
  const [width, setWidth] = useState(0);
  const HEIGHT = 200,
    PAD_LEFT = 22,
    PAD_RIGHT = 22,
    PAD_TOP = 18,
    PAD_BOTTOM = 34;
  const progress = useTween(1, active, 1500);
  const count = values.length;
  const minY = Math.min(...values) - 2.5;
  const maxY = Math.max(...values) + 2.5;
  const points = values.map((v, i) => ({
    x: count === 1 ? width / 2 : PAD_LEFT + i * ((width - PAD_LEFT - PAD_RIGHT) / (count - 1)),
    y: PAD_TOP + (1 - (v - minY) / (maxY - minY)) * (HEIGHT - PAD_TOP - PAD_BOTTOM),
  }));
  let len = 0;
  for (let i = 1; i < points.length; i += 1)
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  const line = points
    .map((point, i) => `${i ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const base = HEIGHT - PAD_BOTTOM;
  const area =
    width > 0
      ? `${line} L${points[count - 1].x.toFixed(1)} ${base} L${points[0].x.toFixed(1)} ${base} Z`
      : '';
  const step = count > 1 ? 0.7 / count : 0.2;
  return (
    <View style={styles.chart} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 24)}>
      {width > 0 && (
        <View style={{ width: width, height: HEIGHT }}>
          <Svg width={width} height={HEIGHT}>
            <Defs>
              <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.lime} stopOpacity="0.30" />
                <Stop offset="1" stopColor={colors.lime} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {[0, 1, 2, 3].map((g) => (
              <Line
                key={g}
                x1={PAD_LEFT}
                x2={width - PAD_RIGHT}
                y1={PAD_TOP + g * ((base - PAD_TOP) / 3)}
                y2={PAD_TOP + g * ((base - PAD_TOP) / 3)}
                stroke={colors.line}
                strokeWidth="1"
              />
            ))}
            <AnimatedPath
              d={area}
              fill="url(#area)"
              fillOpacity={progress.interpolate({
                inputRange: [0.5, 1],
                outputRange: [0, 1],
                extrapolate: 'clamp',
              })}
            />
            <AnimatedPath
              d={line}
              fill="none"
              stroke={colors.lime}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={[len + 2, len + 2]}
              strokeDashoffset={progress.interpolate({
                inputRange: [0, 1],
                outputRange: [len + 2, 0],
              })}
            />
            {points.map((point, i) => {
              const isSel = i === sel;
              const radius = isSel ? 9 : 6;
              const a = 0.1 + i * step;
              return (
                <React.Fragment key={i}>
                  {isSel && (
                    <Circle
                      cx={point.x}
                      cy={point.y}
                      r={15}
                      fill="none"
                      stroke="rgba(163,230,53,0.35)"
                      strokeWidth={2}
                    />
                  )}
                  <AnimatedCircle
                    cx={point.x}
                    cy={point.y}
                    r={progress.interpolate({
                      inputRange: [a, a + 0.12],
                      outputRange: [0, radius],
                      extrapolate: 'clamp',
                    })}
                    fill={isSel ? colors.lime : colors.card}
                    stroke={colors.lime}
                    strokeWidth={isSel ? 0 : 3.5}
                  />
                </React.Fragment>
              );
            })}
          </Svg>
          {points.map((point, i) => (
            <Pressable
              key={i}
              onPress={() => onSelect(i)}
              hitSlop={6}
              style={{
                position: 'absolute',
                left: point.x - 24,
                top: 0,
                width: 48,
                height: HEIGHT,
              }}
            >
              <Text
                style={{
                  position: 'absolute',
                  left: 6,
                  width: 36,
                  textAlign: 'center',
                  top: HEIGHT - 24,
                  color: i === sel ? colors.lime : colors.muted,
                  fontSize: 12,
                  fontWeight: i === sel ? '800' : '400',
                }}
              >
                {labels[i]}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
