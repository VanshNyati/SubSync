import { Asset } from 'expo-asset';

export async function loadAssetText(moduleRef: number): Promise<string> {
  const asset = Asset.fromModule(moduleRef);
  if (!asset.downloaded) await asset.downloadAsync();
  const res = await fetch(asset.uri);
  return await res.text();
}
