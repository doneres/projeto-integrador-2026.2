// Tudo o que as telas da Visita usam das camadas de baixo. As telas só importam de components,
// hooks e theme (decisão #29), então estas peças passam por aqui.
export type {
  AuditEntry,
  CheckInResult,
  CheckOutInput,
  VisitActions,
} from '@/repositories/visit-actions'
export {
  type StepKey,
  type SyncState,
  stepsOf,
  syncStateOf,
  type VisitWork,
  visitWithWork,
} from '@/repositories/visit-work'
export { DeviceError } from '@/services/device-error'
