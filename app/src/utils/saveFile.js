// Give the user a text file: a download in the browser, a folder of their choice on a phone.
import { Platform } from 'react-native';

export async function saveFile(name, text) {
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return;
  }
  const { Directory } = require('expo-file-system');
  const folder = await Directory.pickDirectoryAsync();
  folder.createFile(name, 'application/json').write(text);
}
