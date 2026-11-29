import type { VisitAudit } from '@axis/contracts'
import { asc, eq } from 'drizzle-orm'
import type { Database } from '../db/client'
import { auditItems, loans, photos, posMaterials } from '../db/schema'
import { toLoan, toPosMaterial } from '../routes/pos'

/** Itens auditados e Fotos de uma Visita, na forma do contrato. */
export async function buildVisitAudit(db: Database, visitId: string): Promise<VisitAudit> {
  const [items, visitPhotos] = await Promise.all([
    db
      .select({ item: auditItems, loan: loans, material: posMaterials })
      .from(auditItems)
      .innerJoin(loans, eq(auditItems.loanId, loans.id))
      .innerJoin(posMaterials, eq(loans.materialId, posMaterials.id))
      .where(eq(auditItems.visitId, visitId))
      .orderBy(asc(posMaterials.name), asc(loans.serialNumber)),
    db
      .select()
      .from(photos)
      .where(eq(photos.visitId, visitId))
      .orderBy(asc(photos.takenAt), asc(photos.id)),
  ])
  return {
    visitId,
    items: items.map(({ item, loan, material }) => ({
      id: item.id,
      visitId: item.visitId,
      loanId: item.loanId,
      condition: item.condition,
      justification: item.justification,
      occurredAt: item.occurredAt.toISOString(),
      createdAt: item.createdAt.toISOString(),
      loan: toLoan(loan),
      material: toPosMaterial(material),
    })),
    photos: visitPhotos.map((photo) => ({
      id: photo.id,
      visitId: photo.visitId,
      auditItemId: photo.auditItemId,
      storageKey: photo.storageKey,
      takenAt: photo.takenAt.toISOString(),
      createdAt: photo.createdAt.toISOString(),
    })),
  }
}
