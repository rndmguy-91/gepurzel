/** Längste Kante; der Server erzeugt daraus Bild und Vorschau */
const MAX_EDGE = 1600;
const QUALITY = 0.85;

/**
 * Foto fürs Hochladen: verkleinert, richtig gedreht und als JPEG (auch HEIC vom iPhone), Ergebnis
 * Base64. Ortsangaben des Fotos gehen dabei verloren, das ist gewollt.
 */
export async function photoToBase64(file: File): Promise<string> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('Dieses Bildformat kann nicht gelesen werden.');
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL('image/jpeg', QUALITY);
  return url.slice(url.indexOf(',') + 1);
}
