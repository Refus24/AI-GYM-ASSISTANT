import React from 'react';
import { Text, View } from 'react-native';
import { styles } from '../styles';
import { PressableScale, Reveal } from './animation';
import { Avatar } from './Avatar';

export function Header({ kicker, title, letter, photo, onAvatar, onTitle, active }) {
  const left = (
    <View>
      <Text style={styles.kicker}>
        {kicker}
        {onTitle ? '  ▾' : ''}
      </Text>
      <Text style={styles.title}>
        {title}
        {onTitle ? ' ▾' : ''}
      </Text>
    </View>
  );
  return (
    <Reveal active={active} style={styles.head}>
      {onTitle ? (
        <PressableScale onPress={onTitle} to={0.97}>
          {left}
        </PressableScale>
      ) : (
        left
      )}
      {!!onAvatar && (
        <PressableScale onPress={onAvatar} hitSlop={10}>
          <Avatar letter={letter} photo={photo} />
        </PressableScale>
      )}
    </Reveal>
  );
}
