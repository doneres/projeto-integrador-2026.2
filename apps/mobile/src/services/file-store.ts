import { Directory, File, Paths } from 'expo-file-system'
import type { KeyValueStore } from './key-value-store'

/**
 * Armazenamento em arquivos da pasta do app, para o que não cabe no armazenamento seguro (limite
 * de ~2 KB por valor): o snapshot, a Visita em andamento e as Fotos esperando envio. Não guarda
 * segredo; o token continua no `secureStore`.
 */
export function createFileStore(folder = 'axis'): KeyValueStore {
  const directory = new Directory(Paths.document, folder)
  const fileOf = (key: string) => new File(directory, `${key.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`)

  return {
    async get(key) {
      const file = fileOf(key)
      return file.exists ? file.text() : null
    },
    async set(key, value) {
      if (!directory.exists) directory.create({ intermediates: true })
      const file = fileOf(key)
      if (!file.exists) file.create()
      await file.write(value)
    },
    async remove(key) {
      const file = fileOf(key)
      if (file.exists) file.delete()
    },
  }
}
