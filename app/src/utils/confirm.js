// Ask "are you sure?" before something that changes the user's plan. Works on the phone and in the browser.
import { Alert, Platform } from 'react-native';

export function confirmAction(
  title,
  message,
  onYes,
  yesLabel = 'Change it',
  noLabel = 'Keep my plan',
) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: noLabel, style: 'cancel' },
    { text: yesLabel, onPress: onYes },
  ]);
}
