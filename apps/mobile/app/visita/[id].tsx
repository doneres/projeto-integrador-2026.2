import { useLocalSearchParams } from 'expo-router'
import { VisitScreen } from '@/screens/visit-screen'

export default function VisitaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <VisitScreen visitId={id} />
}
