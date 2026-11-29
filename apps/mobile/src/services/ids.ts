/**
 * UUID v7 gerado no aparelho: o servidor aceita o id do app e, por ele, reconhece o reenvio de
 * um passo da fila (auditoria, Foto, Pedido) sem duplicar.
 */
export function uuidv7(now: () => number = Date.now, random: () => number = Math.random): string {
  const hex = (n: number, length: number) => n.toString(16).padStart(length, '0')
  const timestamp = hex(now(), 12)
  const byte = () => Math.floor(random() * 256)
  const randomBytes = Array.from({ length: 10 }, byte)
  randomBytes[0] = ((randomBytes[0] as number) & 0x0f) | 0x70 // versão 7
  randomBytes[2] = ((randomBytes[2] as number) & 0x3f) | 0x80 // variante RFC 4122
  const tail = randomBytes.map((b) => hex(b, 2)).join('')
  return `${timestamp.slice(0, 8)}-${timestamp.slice(8, 12)}-${tail.slice(0, 4)}-${tail.slice(4, 8)}-${tail.slice(8, 20)}`
}
