import * as ImageManipulator from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import * as Location from 'expo-location'
import { DeviceError } from './device-error'

/** Leitura do GPS no momento do check-in. */
export type Position = {
  latitude: number
  longitude: number
  accuracyMeters: number
  /** Android: a coordenada vem de um app de localização falsa (RN01 recusa o check-in). */
  mocked: boolean
}

/** Foto já reduzida (1280 px, JPEG) e em base64, pronta para a fila de envio. */
export type CapturedPhoto = { base64: string; takenAt: string }

/** Recursos do aparelho que as telas usam; os testes trocam por um falso. */
export type Device = {
  currentPosition(): Promise<Position>
  takePhoto(): Promise<CapturedPhoto | null>
}

/** Largura máxima da Foto: o servidor aceita até 2 MB e o painel não precisa de mais. */
export const PHOTO_MAX_WIDTH = 1280

export const device: Device = {
  async currentPosition() {
    const permission = await Location.requestForegroundPermissionsAsync()
    if (!permission.granted) {
      throw new DeviceError(
        'Sem permissão de localização. Libere a localização do app nos ajustes.',
      )
    }
    try {
      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      })
      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyMeters: position.coords.accuracy ?? 0,
        mocked: position.mocked === true,
      }
    } catch {
      throw new DeviceError(
        'Não foi possível obter a sua posição. Vá para um lugar aberto e tente de novo.',
      )
    }
  },

  async takePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (!permission.granted) {
      throw new DeviceError('Sem permissão da câmera. Libere a câmera do app nos ajustes.')
    }
    const picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
    const asset = picked.canceled ? null : picked.assets[0]
    if (!asset) return null
    const resized = await ImageManipulator.manipulateAsync(
      asset.uri,
      asset.width > PHOTO_MAX_WIDTH ? [{ resize: { width: PHOTO_MAX_WIDTH } }] : [],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true },
    )
    if (!resized.base64) throw new DeviceError('Não foi possível preparar a Foto. Tente de novo.')
    return { base64: resized.base64, takenAt: new Date().toISOString() }
  },
}
