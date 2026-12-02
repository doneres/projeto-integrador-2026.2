import { describe, expect, it } from 'vitest'
import { secoesDoPerfil } from './secoes'

const rotulos = (perfil: Parameters<typeof secoesDoPerfil>[0]) =>
  secoesDoPerfil(perfil).map((secao) => secao.rotulo)

describe('secoesDoPerfil', () => {
  it('o Administrador vê só contas, catálogos e Comodatos', () => {
    expect(rotulos('administrator')).toEqual(['Painel', 'Produtos', 'Materiais de PDV', 'Usuários'])
  })

  it('Coordenador e Diretor veem todas as seções', () => {
    for (const perfil of ['coordinator', 'director'] as const) {
      expect(rotulos(perfil)).toHaveLength(8)
    }
  })

  it('sem sessão, nenhuma seção', () => {
    expect(rotulos(undefined)).toEqual([])
  })
})
