let regularCache: Uint8Array | null = null;
let boldCache: Uint8Array | null = null;

async function fetchFont(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to load font from ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

export async function loadNotoSansFonts(): Promise<{
  regular: Uint8Array;
  bold: Uint8Array;
}> {
  if (!regularCache) {
    regularCache = await fetchFont('/fonts/NotoSans-Regular.ttf');
  }
  if (!boldCache) {
    boldCache = await fetchFont('/fonts/NotoSans-Bold.ttf');
  }
  return { regular: regularCache, bold: boldCache };
}
