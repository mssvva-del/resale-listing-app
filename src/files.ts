import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { Alert, Platform } from 'react-native';
import { T } from './i18n';
import { get, set } from './store';

async function jpeg(uri: string, w: number, h: number, max: number, q: number) {
  const c = ImageManipulator.manipulate(uri);
  if (Math.max(w, h) > max) c.resize(w >= h ? { width: max } : { height: max });
  return (await (await c.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: q, base64: true })).base64!.replace(/^data:[^,]*,/, '');
}
export interface Pic { uri: string; b64: string; w: number; h: number }
export class Denied extends Error {}
/** Photos sent to the model: up to 1024 px, so four of them fit the request. Screenshots stay larger, the text must be readable. */
/** The stores ask for a clear yes before a photo goes to an AI service: asked once, in the app only (the site says it next to the button). */
const agreed = () => new Promise<boolean>((ok) => { if (Platform.OS === 'web' || get().consent) return ok(true); Alert.alert('', T.store.consent, [{ text: T.cancel, style: 'cancel', onPress: () => ok(false) }, { text: T.store.yes, onPress: () => { set({ consent: true }); ok(true); } }], { onDismiss: () => ok(false) }); });
export async function pick(camera: boolean, many = 1, shot = false): Promise<Pic[]> {
  if (!await agreed()) return [];
  if (camera && Platform.OS !== 'web' && !(await Picker.requestCameraPermissionsAsync()).granted) throw new Denied();
  const o: Picker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsMultipleSelection: many > 1, selectionLimit: many, preferredAssetRepresentationMode: Picker.UIImagePickerPreferredAssetRepresentationMode.Current }; // the original file: iOS would convert it first, and jpeg() does that anyway
  const r = camera ? await Picker.launchCameraAsync(o) : await Picker.launchImageLibraryAsync(o);
  if (r.canceled) return [];
  return Promise.all(r.assets.slice(0, many).map(async (a) => ({ uri: a.uri, w: a.width, h: a.height, b64: await jpeg(a.uri, a.width, a.height, shot ? 2000 : 1024, shot ? 0.85 : 0.75) })));
}
export const thumb = async (p: Pic) => 'data:image/jpeg;base64,' + (await jpeg(p.uri, p.w, p.h, 144, 0.55));

export async function saveText(name: string, text: string, mime = 'text/csv') {
  if (Platform.OS === 'web') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return; }
  const f = new File(Paths.cache, name); await f.write(text); await Sharing.shareAsync(f.uri, { mimeType: mime });
}
/** Web: the browser's print window (Save as PDF). App: a PDF file in the share sheet. */
export async function savePdf(html: string) {
  if (Platform.OS !== 'web') { await Sharing.shareAsync((await Print.printToFileAsync({ html })).uri, { mimeType: 'application/pdf' }); return; }
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.srcdoc = html;
  f.onload = () => { f.contentWindow!.focus(); f.contentWindow!.print(); setTimeout(() => f.remove(), 60000); };
  document.body.appendChild(f);
}
