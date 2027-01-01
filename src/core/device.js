/** A phone or tablet: fingers only. Its browser closes a page that takes too much memory: see also handOver.js. */
export const HANDHELD = globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false;

/** Call when a texture's canvas is fully drawn. On a phone it halves a large one in place; returns the same canvas. */
export function fit(canvas) {
  const { width: w, height: h } = canvas;
  if (!HANDHELD || w * h <= 2 ** 18) return canvas;
  const small = document.createElement('canvas');
  small.width = w / 2;
  small.height = h / 2;
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
  canvas.width = small.width; // empties it and resets its context
  canvas.height = small.height;
  canvas.getContext('2d').drawImage(small, 0, 0);
  small.width = small.height = 0; // gives its memory back at once
  return canvas;
}

const release = (texture) => {
  const { image } = texture;
  if (image.close) image.close();
  else if (image.getContext) image.width = image.height = 0;
  else image.data = null;
};
/** For a texture whose picture never changes: on a phone our copy goes once the graphics chip has its own. Returns the texture. */
export function once(texture) {
  if (HANDHELD) texture.onUpdate = release;
  return texture;
}
