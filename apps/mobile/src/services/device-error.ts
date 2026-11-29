/** Falha ao usar o GPS ou a câmera, com mensagem pronta para mostrar ao Vendedor. */
export class DeviceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DeviceError'
  }
}
