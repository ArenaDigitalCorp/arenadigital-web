import { create } from 'qrcode'

export const QR_QUIET_ZONE = 2

export interface QrSvgShape {
  d: string
  size: number
}

export function qrSvgShape(value: string): QrSvgShape {
  const { modules } = create(value, { errorCorrectionLevel: 'M' })
  const parts: string[] = []
  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.data[row * modules.size + column]) parts.push(`M${column + QR_QUIET_ZONE} ${row + QR_QUIET_ZONE}h1v1h-1z`)
    }
  }
  return { d: parts.join(''), size: modules.size + QR_QUIET_ZONE * 2 }
}
