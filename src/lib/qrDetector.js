// Détecteurs de QR code pour le lecteur du playground (src/routes/playground/qr-scanner).
//
// - natif : l'API BarcodeDetector du navigateur (Chrome Android, ChromeOS, macOS...), rapide et robuste ;
// - ZXing-C++ en WebAssembly (barcode-detector/ponyfill → zxing-wasm) partout ailleurs, iOS/Safari et
//   Firefox compris, et en second essai sur les images que le détecteur natif ne lit pas.
//
// Le .wasm (~1 Mo, ~400 Ko compressé) est servi par le blog (import ?url → /_app/immutable/assets/),
// et non par le CDN jsDelivr utilisé par défaut : rien ne sort du site, et le service worker
// peut le mettre en cache pour le hors-ligne. Il n'est téléchargé qu'au premier besoin.
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

const FORMATS = ['qr_code'];

/** @type {Promise<any> | undefined} */
let zxing;
/** @type {Promise<any> | undefined} */
let native;

/** Détecteur ZXing (WebAssembly), créé une seule fois. */
export function zxingDetector() {
  zxing ??= import('barcode-detector/ponyfill').then(async ({ BarcodeDetector, prepareZXingModule }) => {
    await prepareZXingModule({
      overrides: { locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) },
      fireImmediately: true,
    });
    return new BarcodeDetector({ formats: FORMATS });
  });
  return zxing;
}

/** Détecteur natif du navigateur, ou null s'il n'existe pas ou ne lit pas les QR codes. */
export function nativeDetector() {
  native ??= (async () => {
    try {
      const Native = globalThis.BarcodeDetector;
      if (Native && (await Native.getSupportedFormats()).includes('qr_code')) {
        return new Native({ formats: FORMATS });
      }
    } catch { /* API présente mais inutilisable */ }
    return null;
  })();
  return native;
}

/** Le détecteur utilisé pour la caméra : natif si possible, sinon ZXing. */
export async function bestDetector() {
  return (await nativeDetector()) ?? (await zxingDetector());
}

/** Nom lisible du moteur, pour l'affichage. */
export async function engineName() {
  return (await nativeDetector()) ? 'BarcodeDetector natif' : 'ZXing (WebAssembly)';
}

/**
 * Cherche un QR code dans une image (photo, capture d'écran...).
 * Essais successifs : détecteur natif, ZXing sur l'image entière, puis ZXing sur des versions réduites
 * (une photo de 12 Mpx où le code est petit, flou ou photographié sur un écran se lit parfois mieux réduite).
 * @param {Blob} file
 * @returns {Promise<string | null>}
 */
export async function scanImageFile(file) {
  // createImageBitmap applique l'orientation EXIF des photos de téléphone
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  try {
    const candidates = [bitmap];
    const longest = Math.max(bitmap.width, bitmap.height);
    for (const size of [1600, 1000, 700]) {
      if (size < longest * 0.9) candidates.push(() => downscale(bitmap, size));
    }

    const detectors = [await nativeDetector(), () => zxingDetector()].filter(Boolean);
    for (const getDetector of detectors) {
      const detector = typeof getDetector === 'function' ? await getDetector() : getDetector;
      // le détecteur natif n'a droit qu'à l'image entière ; ZXing essaie aussi les versions réduites
      const sources = detector === (await nativeDetector()) ? candidates.slice(0, 1) : candidates;
      for (const candidate of sources) {
        const source = typeof candidate === 'function' ? candidate() : candidate;
        try {
          const codes = await detector.detect(source);
          if (codes.length) return codes[0].rawValue;
        } catch { /* image refusée par ce détecteur : on passe au suivant */ }
      }
    }
    return null;
  } finally {
    bitmap.close?.();
  }
}

function downscale(bitmap, size) {
  const scale = size / Math.max(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas;
}
