// Only the owner sees this card. The server checks who asks and sends totals, never private data.
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { api } from '../../services/api';
import { styles } from '../../styles';

export function OwnerCard({ active, token }) {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    if (!active) return undefined;
    let open = true;
    api.ownerSummary(token).then((res) => {
      if (open) setInfo(res.ok ? res.data : null);
    });
    return () => {
      open = false;
    };
  }, [active, token]);

  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>OWNER</Text>
      {info ? (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Total label="USERS" value={info.users} />
            <Total label={'NEW\nTHIS WEEK'} value={info.new_this_week} />
            <Total label={'ACTIVE\nTHIS WEEK'} value={info.active_this_week} />
          </View>
          <Text style={[styles.hint, { textAlign: 'left', marginTop: 12 }]}>
            Coach: {info.model}. {info.foods} foods, {info.exercises} exercises.
          </Text>
        </>
      ) : (
        <Text style={styles.fieldQuestion}>The numbers show up when the server answers.</Text>
      )}
      <Text style={[styles.hint, { textAlign: 'left', marginTop: 6 }]}>
        Only you see this card. You use the rest of the app like everyone else.
      </Text>
    </View>
  );
}

function Total({ label, value }) {
  return (
    <View style={styles.stripBox}>
      <Text style={styles.stripValue}>{value}</Text>
      <Text style={styles.stripLabel}>{label}</Text>
    </View>
  );
}
