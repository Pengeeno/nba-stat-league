export async function compressImageToDataUrl(file: File, maxDim = 256): Promise<string> {
  const imageBitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDim / Math.max(imageBitmap.width, imageBitmap.height));
  const width = Math.max(1, Math.round(imageBitmap.width * scale));
  const height = Math.max(1, Math.round(imageBitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
  ctx.drawImage(imageBitmap, 0, 0, width, height);

  let dataUrl = canvas.toDataURL('image/webp', 0.82);
  if (dataUrl.length > 180000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  }
  if (dataUrl.length > 195000) {
    throw new Error('Image is too large even after compression. Please choose a smaller image.');
  }
  return dataUrl;
}
