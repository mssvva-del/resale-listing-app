// npm postinstall. expo-image-manipulator resizes photos at iOS "background" priority: on a busy phone a listing waits 20 s or hangs.
// The person is looking at the screen, so it must be userInitiated. package.json > expo.autolinking builds this module from source, or the patch is ignored.
import { readFileSync, writeFileSync } from 'node:fs';
const f = new URL('../node_modules/expo-image-manipulator/ios/ImageManipulatorContext.swift', import.meta.url), s = readFileSync(f, 'utf8');
if (!s.includes('priority: .userInitiated')) {
  const n = s.replaceAll('Task(priority: .background)', 'Task(priority: .userInitiated)');
  if (n === s) throw new Error('expo-image-manipulator changed: check whether tools/patch.mjs is still needed');
  writeFileSync(f, n);
}
