import React from 'react';
import { Text, View } from 'react-native';
import { s } from '../styles';
import { PressableScale, Reveal } from './animation';
import { Avatar } from './Avatar';

export function Header({ kicker, title, letter, onAvatar, onTitle, active }) {
  const left = (
    <View>
      <Text style={s.kicker}>{kicker}{onTitle ? '  ▾' : ''}</Text>
      <Text style={s.title}>{title}{onTitle ? ' ▾' : ''}</Text>
    </View>
  );
  return (
    <Reveal active={active} style={s.head}>
      {onTitle ? <PressableScale onPress={onTitle} to={0.97}>{left}</PressableScale> : left}
      {!!onAvatar && (
        <PressableScale onPress={onAvatar} hitSlop={10}>
          <Avatar letter={letter} />
        </PressableScale>
      )}
    </Reveal>
  );
}
