import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { NotesSource } from './ai';

/**
 * Turns a photo or PDF into what the cards function accepts. Photos are resized so their long
 * edge is 1568 px (what the model reads best, about 1.6K tokens), which keeps uploads small and
 * the cost per card set predictable.
 */

export const MAX_PDF_BYTES = 3_700_000;
const LONG_EDGE = 1568;

export type PickResult = { ok: true; source: NotesSource; label: string } | { ok: false; cancelled?: boolean; error?: string };

async function photoToSource(asset: ImagePicker.ImagePickerAsset): Promise<PickResult> {
  const ctx = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > LONG_EDGE) {
    ctx.resize(asset.width >= asset.height ? { width: LONG_EDGE } : { height: LONG_EDGE });
  }
  const image = await ctx.renderAsync();
  const saved = await image.saveAsync({ compress: 0.75, format: SaveFormat.JPEG, base64: true });
  if (!saved.base64) return { ok: false, error: 'That photo could not be read.' };
  return { ok: true, source: { kind: 'image', mediaType: 'image/jpeg', data: saved.base64 }, label: 'Photo of your notes' };
}

export async function pickPhoto(from: 'camera' | 'library'): Promise<PickResult> {
  try {
    if (from === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return { ok: false, error: 'Camera access is off. Allow it in your phone settings, or choose a photo instead.' };
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: from === 'camera' };
    const res = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (res.canceled || !res.assets[0]) return { ok: false, cancelled: true };
    return await photoToSource(res.assets[0]);
  } catch (e) {
    console.warn('[notes] photo failed', e);
    return { ok: false, error: 'That photo could not be opened.' };
  }
}

export async function pickPdf(): Promise<PickResult> {
  try {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets[0]) return { ok: false, cancelled: true };
    const asset = res.assets[0];
    if (asset.size && asset.size > MAX_PDF_BYTES) return { ok: false, error: 'That PDF is too large. Use one under 3.5 MB with up to 5 pages.' };
    const data =
      Platform.OS === 'web' || asset.uri.startsWith('data:')
        ? asset.uri.slice(asset.uri.indexOf(',') + 1)
        : await new File(asset.uri).base64();
    if (data.length > (MAX_PDF_BYTES * 4) / 3 + 4) return { ok: false, error: 'That PDF is too large. Use one under 3.5 MB with up to 5 pages.' };
    return { ok: true, source: { kind: 'pdf', data }, label: asset.name || 'PDF' };
  } catch (e) {
    console.warn('[notes] pdf failed', e);
    return { ok: false, error: 'That PDF could not be opened.' };
  }
}
