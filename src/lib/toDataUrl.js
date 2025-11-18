export async function fileToDataURL(file, { maxW = 800, maxH = 800, mime = 'image/jpeg', quality = 0.82 } = {}) {
  const img = await new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(Object.assign(new Image(), { src: r.result }));
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  await new Promise((res) => (img.onload = res));

  const { width:w, height:h } = img;
  const ratio = Math.min(1, maxW / w, maxH / h);
  const cw = Math.max(1, Math.round(w * ratio));
  const ch = Math.max(1, Math.round(h * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, cw, ch);
  const dataUrl = canvas.toDataURL(mime, quality);

  if (dataUrl.length > 850_000) { // ~0.85MB of text ⇒ bail out
    throw new Error('Image too large after compression; try a smaller file.');
  }
  return dataUrl;
}
