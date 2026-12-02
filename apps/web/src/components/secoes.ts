import type { Role } from '@axis/contracts'

export type Secao = { caminho: string; rotulo: string; perfis: readonly Role[] }

const GESTAO: readonly Role[] = ['coordinator', 'director']
const TODOS: readonly Role[] = ['coordinator', 'director', 'administrator']

/**
 * Seções do menu e os perfis que as usam, no mesmo recorte da API: o Administrador cuida de
 * contas, catálogos e Comodatos; Clientes, Rotas, Prospecções e Metas são da gestão comercial.
 */
export const SECOES: readonly Secao[] = [
  { caminho: '/', rotulo: 'Painel', perfis: TODOS },
  { caminho: '/clientes', rotulo: 'Clientes', perfis: GESTAO },
  { caminho: '/rotas', rotulo: 'Rotas', perfis: GESTAO },
  { caminho: '/prospeccoes', rotulo: 'Prospecções', perfis: GESTAO },
  { caminho: '/produtos', rotulo: 'Produtos', perfis: TODOS },
  { caminho: '/metas', rotulo: 'Metas', perfis: GESTAO },
  { caminho: '/materiais', rotulo: 'Materiais de PDV', perfis: TODOS },
  { caminho: '/usuarios', rotulo: 'Usuários', perfis: TODOS },
]

/** As seções que o perfil enxerga no menu. Sem sessão, nenhuma. */
export function secoesDoPerfil(perfil: Role | undefined): Secao[] {
  return perfil ? SECOES.filter((secao) => secao.perfis.includes(perfil)) : []
}
