import React, { useState } from 'react';
import { Animated, Pressable, Text } from 'react-native';
import { styles } from '../styles';
import { colors } from '../theme';
import { usePop } from './animation';

// details = the AI's reasons (from the server's feedback). Tap the banner to show or hide them.
export function AiBanner({ label, title, sub, details }) {
  const pop = usePop(label + title + sub);
  const [open, setOpen] = useState(false);
  const hasDetails = !!(details && details.length);
  return (
    <Animated.View style={[styles.ai, { transform: [{ scale: pop }] }]}>
      <Pressable disabled={!hasDetails} onPress={() => setOpen((o) => !o)}>
        <Text style={styles.aiLabel}>{label}</Text>
        <Text style={styles.aiTitle}>{title}</Text>
        {!!sub && <Text style={styles.aiSub}>{sub}</Text>}
        {hasDetails &&
          open &&
          details.map((line) => (
            <Text key={line} style={[styles.aiSub, { marginTop: 6 }]}>
              • {line}
            </Text>
          ))}
        {hasDetails && (
          <Text style={[styles.aiSub, { marginTop: 6, color: colors.lime }]}>
            {open ? 'Hide why' : 'Why? Tap to see the reasons'}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}
