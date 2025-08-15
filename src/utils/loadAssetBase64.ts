import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system';

export async function loadAssetBase64(moduleRef: number): Promise<string> {
  const asset = Asset.fromModule(moduleRef);
  if (!asset.downloaded) await asset.downloadAsync();

  if (typeof window !== 'undefined') {
    const res = await fetch(asset.uri);
    const buf = await res.arrayBuffer();
    let bin = '';
    const bytes = new Uint8Array(buf);
    const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK) as any);
    }
    return btoa(bin);
  }
  return FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.Base64 });
}
