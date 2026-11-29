import { idSchema } from '@axis/contracts'
import { uuidv7 } from './ids'

describe('uuidv7', () => {
  it('gera ids que o contrato aceita e que não se repetem', () => {
    const ids = new Set(Array.from({ length: 200 }, () => uuidv7()))
    expect(ids.size).toBe(200)
    for (const id of ids) expect(idSchema.safeParse(id).success).toBe(true)
  })

  it('começa pelo relógio, então a ordem dos ids segue a do tempo', () => {
    expect(uuidv7(() => 1_000).localeCompare(uuidv7(() => 2_000_000_000_000))).toBeLessThan(0)
    expect(uuidv7(() => 0x019a1b2c3d4e).startsWith('019a1b2c-3d4e-7')).toBe(true)
  })
})
