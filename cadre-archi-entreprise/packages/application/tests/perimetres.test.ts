import { describe, expect, it } from 'vitest'
import { PARAMETRAGE_PERIMETRES_PAR_DEFAUT, type Role } from '@cadre/domaine'
import { definirPerimetre, lirePerimetres, ParametragePerimetresMemoire, PERMISSIONS, type DepsPerimetres } from '../src/index.ts'
import { monde } from './outils.ts'

const avec = (roles: readonly Role[], absent: ParametragePerimetresMemoire | null = new ParametragePerimetresMemoire()) => {
  const m = monde(roles)
  const perimetres = absent ?? new ParametragePerimetresMemoire()
  const deps: DepsPerimetres = { ...m.deps, ...(absent === null ? {} : { perimetres }) }
  return { m, deps, perimetres }
}

describe('permissions des périmètres', () => {
  it('lecture et écriture réservées à l\'architecte', () => {
    expect([...PERMISSIONS.lirePerimetres]).toEqual(['architecte'])
    expect([...PERMISSIONS.definirPerimetre]).toEqual(['architecte'])
  })
})

describe('lirePerimetres', () => {
  it('refuse tout autre rôle que l\'architecte et journalise le refus', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const { m, deps } = avec([role])
      expect(await lirePerimetres(deps)()).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'lirePerimetres' } })
      expect(m.journal.refus_).toMatchObject([{ usecase: 'lirePerimetres', raison: 'role_insuffisant' }])
    }
  })

  it('rend les périmètres déclarés, sans erreur', async () => {
    const { deps } = avec(['architecte'], new ParametragePerimetresMemoire({ utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital'] }] }))
    expect(await lirePerimetres(deps)()).toEqual({ ok: true, valeur: { utilisateurs: [{ id: 'm.martin', portefeuilles: ['digital'], directions: [] }], erreur: null } })
  })

  it('un fichier invalide est signalé par un code neutre', async () => {
    const { deps } = avec(['architecte'], new ParametragePerimetresMemoire(undefined, true))
    expect(await lirePerimetres(deps)()).toEqual({ ok: true, valeur: { utilisateurs: [], erreur: 'yaml_invalide' } })
  })

  it('sans adaptateur : rien de déclaré', async () => {
    const { deps } = avec(['architecte'], null)
    expect(await lirePerimetres(deps)()).toEqual({ ok: true, valeur: { utilisateurs: [], erreur: null } })
  })
})

describe('definirPerimetre', () => {
  it('refuse tout autre rôle que l\'architecte, journalise, et n\'écrit rien', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const { m, deps, perimetres } = avec([role])
      const r = await definirPerimetre(deps)({ utilisateur: 'm.martin', portefeuilles: ['digital'], directions: [] })
      expect(r).toMatchObject({ ok: false, erreur: { code: 'non_autorise', usecase: 'definirPerimetre' } })
      expect(m.journal.refus_).toMatchObject([{ usecase: 'definirPerimetre', raison: 'role_insuffisant' }])
      expect((await perimetres.lire()).parametrage).toEqual(PARAMETRAGE_PERIMETRES_PAR_DEFAUT)
    }
  })

  it('l\'architecte déclare puis remplace le périmètre d\'une personne', async () => {
    const { deps, perimetres } = avec(['architecte'])
    const r = await definirPerimetre(deps)({ utilisateur: 'c.bernard', directions: ['Direction commerciale'] })
    expect(r).toMatchObject({ ok: true, valeur: { utilisateurs: [{ id: 'c.bernard', portefeuilles: [], directions: ['Direction commerciale'] }] } })
    await definirPerimetre(deps)({ utilisateur: 'c.bernard', portefeuilles: ['digital'] })
    expect((await perimetres.lire()).parametrage.utilisateurs).toEqual([{ id: 'c.bernard', portefeuilles: ['digital'], directions: [] }])
  })

  it('valide l\'entrée par zod : identifiant, code de portefeuille, direction vide, champ inconnu', async () => {
    const { deps, perimetres } = avec(['architecte'])
    const essais: [unknown, string][] = [
      [{ utilisateur: '../x' }, 'utilisateur'],
      [{ utilisateur: 'a', portefeuilles: ['Pas Bon'] }, 'portefeuilles.0'],
      [{ utilisateur: 'a', directions: [''] }, 'directions.0'],
      [{ utilisateur: 'a', role: 'architecte' }, ''],
      [{ portefeuilles: [] }, 'utilisateur'],
      ['n\'importe quoi', ''],
    ]
    for (const [entree, chemin] of essais) expect(await definirPerimetre(deps)(entree), JSON.stringify(entree)).toMatchObject({ ok: false, erreur: { code: 'validation', chemin } })
    expect((await perimetres.lire()).parametrage.utilisateurs).toEqual([])
  })

  it('un fichier invalide n\'est pas écrasé', async () => {
    const { deps } = avec(['architecte'], new ParametragePerimetresMemoire(undefined, true))
    expect(await definirPerimetre(deps)({ utilisateur: 'a', directions: ['X'] })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'yaml_invalide' } })
  })

  it('sans adaptateur : erreur de validation, pas d\'exception', async () => {
    const { deps } = avec(['architecte'], null)
    expect(await definirPerimetre(deps)({ utilisateur: 'a', directions: ['X'] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
