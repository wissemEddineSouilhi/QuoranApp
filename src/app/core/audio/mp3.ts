const isFrameStart = (bytes: Uint8Array, index: number) =>
  // MPEG 1, couche III : les seuls en-têtes présents dans ces fichiers.
  bytes[index] === 0xff && (bytes[index + 1] & 0xfe) === 0xfa && (bytes[index + 2] & 0xf0) !== 0xf0;

const BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const SAMPLE_RATES = [44_100, 48_000, 32_000];

function frameLength(bytes: Uint8Array, index: number): number {
  const bitrate = BITRATES[bytes[index + 2] >> 4];
  const sampleRate = SAMPLE_RATES[(bytes[index + 2] >> 2) & 3];
  if (!bitrate || !sampleRate) return 0;
  return Math.floor((144_000 * bitrate) / sampleRate) + ((bytes[index + 2] >> 1) & 1);
}

/** Un extrait coupé n'importe où n'est pas lisible partout : on le fait commencer sur une trame entière. */
export function alignMp3(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  for (let index = 0; index + 4 < bytes.length; index++) {
    if (!isFrameStart(bytes, index)) continue;
    const length = frameLength(bytes, index);
    if (length && index + length + 2 < bytes.length && isFrameStart(bytes, index + length)) return bytes.subarray(index);
  }
  throw new Error('Extrait MP3 illisible');
}
