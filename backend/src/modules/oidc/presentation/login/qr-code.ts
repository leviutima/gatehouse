import { qrCodeShape } from '../../../../shared/presentation/qr/qr-code-shape.js';

export function qrCodeSvg(text: string, label: string): string {
  const { size, path } = qrCodeShape(text);
  return `<svg class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path fill="#000" d="${path}"/></svg>`;
}
