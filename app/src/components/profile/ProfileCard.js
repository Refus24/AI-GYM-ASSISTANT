// The top card of the Profile page: picture, name and level. "Edit" changes the picture and name.
import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { styles } from '../../styles';
import { colors } from '../../theme';
import { pickPhoto } from '../../utils/photo';
import { PressableScale } from '../animation';
import { Avatar } from '../Avatar';

export function ProfileCard({ profile, photo, onChange, onPhoto }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const changePhoto = async (choose) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const picture = await choose();
      const result = picture === null ? {} : await onPhoto(picture);
      if (result?.error) setError(result.error);
    } catch {
      setError('This picture could not be used. Try another one.');
    } finally {
      setBusy(false);
    }
  };
  const toggle = () => {
    if (editing && name.trim()) onChange({ name: name.trim() });
    else setName(profile.name);
    setError('');
    setEditing(!editing);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Avatar letter={profile.name.charAt(0).toUpperCase() || 'R'} photo={photo} size={62} ring />
        <View style={{ marginLeft: 16, flex: 1 }}>
          <Text style={styles.profileName} numberOfLines={1}>
            {profile.name}
          </Text>
          <Text style={styles.profileSub}>
            {profile.level} lifter · {profile.goal}
          </Text>
          <Text style={styles.profileSub2}>Training for {profile.experience}</Text>
        </View>
        <PressableScale onPress={toggle} hitSlop={12} wrapStyle={{ marginLeft: 12 }}>
          <Text style={{ color: colors.lime, fontWeight: '800' }}>{editing ? 'Done' : 'Edit'}</Text>
        </PressableScale>
      </View>

      {editing && (
        <View style={{ marginTop: 14 }}>
          <TextInput
            style={styles.onboardingInput}
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor="#3a4560"
            maxLength={24}
          />
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
            <PressableScale
              onPress={() => changePhoto(pickPhoto)}
              wrapStyle={{ flex: 1 }}
              style={[styles.buttonGhost, { paddingVertical: 12 }]}
            >
              <Text style={styles.buttonGhostText}>
                {busy ? 'Please wait...' : photo ? 'Change photo' : 'Add a photo'}
              </Text>
            </PressableScale>
            {!!photo && (
              <PressableScale
                onPress={() => changePhoto(async () => '')}
                wrapStyle={{ flex: 1 }}
                style={[styles.buttonGhost, { paddingVertical: 12 }]}
              >
                <Text style={styles.buttonGhostText}>Remove photo</Text>
              </PressableScale>
            )}
          </View>
          {!!error && (
            <Text style={{ color: colors.red, fontSize: 13, marginTop: 10 }}>{error}</Text>
          )}
        </View>
      )}
    </View>
  );
}
