import type { ConfigContext, ExpoConfig } from 'expo/config'

/**
 * Parte do `app.json` e acrescenta só o que depende de ambiente.
 *
 * `GOOGLE_MAPS_API_KEY` vem do EAS (build) ou do `.env` local. Sem ela o app
 * ainda abre (o Expo Go usa a chave dele); só o mapa do APK fica em branco.
 * Nunca escreva a chave aqui: o repositório é compartilhado.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleMapsApiKey = process.env.GOOGLE_MAPS_API_KEY

  return {
    ...config,
    name: config.name ?? 'AXIS',
    slug: config.slug ?? 'axis',
    android: {
      ...config.android,
      config: {
        ...config.android?.config,
        ...(googleMapsApiKey ? { googleMaps: { apiKey: googleMapsApiKey } } : {}),
      },
    },
  }
}
