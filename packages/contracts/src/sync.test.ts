import { describe, expect, it } from 'vitest'
import { syncSnapshotSchema } from './sync'

const id = (n: number) => `0192f4a0-0000-7000-8000-${String(n).padStart(12, '0')}`
const STAMP = '2026-11-03T12:00:00Z'

const prospect = {
  id: id(1),
  legalName: 'Mercearia Modelo Ltda',
  tradeName: 'Mercearia Modelo',
  document: '11222333000181',
  phone: '62999990000',
  contactName: 'Maria',
  zipCode: '74000000',
  street: 'Rua Exemplo',
  number: '100',
  complement: null,
  district: 'Setor Central',
  city: 'Goiânia',
  state: 'GO',
  latitude: -16.68,
  longitude: -49.26,
  origin: 'prospect',
  status: 'pending_approval',
  coordinatorId: id(2),
  createdById: id(3),
  approvedById: null,
  approvedAt: null,
  rejectionReason: null,
  createdAt: STAMP,
  updatedAt: STAMP,
}

const snapshot = {
  generatedAt: STAMP,
  checkinRadiusMeters: 100,
  routes: [],
  prospects: [prospect],
  loans: [],
  products: [],
}

const material = {
  id: id(10),
  name: 'Geladeira Vertical',
  category: 'Refrigeração',
  active: true,
  createdAt: STAMP,
  updatedAt: STAMP,
}
const loan = {
  id: id(11),
  materialId: id(10),
  customerId: id(12),
  serialNumber: 'PAT-100',
  installedAt: '2026-01-01',
  endedAt: null,
  createdAt: STAMP,
  updatedAt: STAMP,
  material,
}
const product = {
  id: id(13),
  sku: 'COLA-2L',
  name: 'Refrigerante Cola 2 L',
  category: 'Bebidas',
  unitPriceCents: 949,
  referenceStock: 10,
  imageUrl: null,
  active: true,
  createdAt: STAMP,
  updatedAt: STAMP,
}

describe('syncSnapshotSchema', () => {
  it('traz os Comodatos ativos (com o Material) e os Produtos para trabalhar sem rede', () => {
    const parsed = syncSnapshotSchema.parse({ ...snapshot, loans: [loan], products: [product] })
    expect(parsed.loans[0]?.material.name).toBe('Geladeira Vertical')
    expect(parsed.products[0]?.unitPriceCents).toBe(949)
  })

  it('o snapshot sem Comodatos e Produtos é recusado: o app precisa deles offline', () => {
    const { loans: _loans, products: _products, ...old } = snapshot
    expect(syncSnapshotSchema.safeParse(old).success).toBe(false)
  })

  it('aceita o snapshot com o raio, as rotas e as Prospecções do Vendedor', () => {
    expect(syncSnapshotSchema.safeParse(snapshot).success).toBe(true)
  })

  it('a Prospecção Rejeitada carrega o motivo', () => {
    const rejected = { ...prospect, status: 'rejected', rejectionReason: 'Endereço inexistente' }
    expect(syncSnapshotSchema.safeParse({ ...snapshot, prospects: [rejected] }).success).toBe(true)
  })

  it('a Prospecção Rejeitada sem motivo é recusada', () => {
    const rejected = { ...prospect, status: 'rejected' }
    expect(syncSnapshotSchema.safeParse({ ...snapshot, prospects: [rejected] }).success).toBe(false)
  })

  it('só Prospecções entram na lista: um Cliente de carteira é recusado', () => {
    const portfolio = { ...prospect, origin: 'portfolio', status: 'active' }
    expect(syncSnapshotSchema.safeParse({ ...snapshot, prospects: [portfolio] }).success).toBe(
      false,
    )
  })

  it('o raio é positivo', () => {
    expect(syncSnapshotSchema.safeParse({ ...snapshot, checkinRadiusMeters: 0 }).success).toBe(
      false,
    )
  })
})
