// Pick a profile picture and make it small and square.
// Saving it again as a new JPEG also drops hidden details such as where the photo was taken.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const SIZE = 384;

// Returns the picture as text ("data:image/jpeg;base64,..."), or null when nothing was picked.
export async function pickPhoto() {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
  });
  if (picked.canceled || !picked.assets?.length) return null;

  const { uri } = picked.assets[0];
  const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(width, height);
  const small = await ImageManipulator.manipulate(uri)
    .crop({
      originX: Math.floor((width - side) / 2),
      originY: Math.floor((height - side) / 2),
      width: side,
      height: side,
    })
    .resize({ width: SIZE, height: SIZE })
    .renderAsync();
  const { base64 } = await small.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
    base64: true,
  });
  return `data:image/jpeg;base64,${base64.replace(/^data:[^,]+,/, '')}`;
}
