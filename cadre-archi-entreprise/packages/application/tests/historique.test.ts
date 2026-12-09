import { describe, expect, it } from 'vitest'
import { comparerObjets, comparerVersions, COURANTE, DepotObjetsMemoire, differenceLignes, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, listerVersions, restaurerVersion } from '../src/index.ts'
import { gap } from '../src/contrats/index.ts'
import { objets } from './outils.ts'

const securite = { identite: IdentiteMemoire.avecRoles('c.petit', 'architecte'), journal: new JournalAccesMemoire() }

const monde = async () => {
  const horloge = new HorlogeFixe()
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  await depot.ecrire(gap('Titre 1', 'a\nb\nc'), 'a.durand')
  horloge.avancer()
  await depot.ecrire(gap('Titre 2', 'a\nc\nd'), 'b.martin')
  return { depot, index, horloge }
}

describe('comparaison', () => {
  it('liste les champs modifiés et ignore ceux qui sont égaux', () => {
    const c = comparerObjets(gap('A'), gap('B'))
    expect(c.champs).toEqual([{ champ: 'titre', avant: 'A', apres: 'B' }])
  })

  it('compare le corps ligne à ligne', () => {
    expect(differenceLignes('a\nb\nc', 'a\nc\nd')).toEqual([
      { sorte: 'identique', ligne: 'a' },
      { sorte: 'suppression', ligne: 'b' },
      { sorte: 'identique', ligne: 'c' },
      { sorte: 'ajout', ligne: 'd' },
    ])
    expect(differenceLignes('', '')).toEqual([])
    expect(differenceLignes('', 'x')).toEqual([{ sorte: 'ajout', ligne: 'x' }])
  })

  it('deux objets identiques ne diffèrent pas', () => {
    expect(comparerObjets(gap(), gap()).champs).toEqual([])
  })
})

describe('use cases d\'historique', () => {
  it('liste les versions, compare une version à la courante', async () => {
    const { depot } = await monde()
    const versions = await listerVersions({ depot, ...securite })({ id: gap().id })
    expect(versions.ok && versions.valeur).toHaveLength(1)
    const ref = versions.ok ? (versions.valeur[0]?.ref ?? '') : ''
    const c = await comparerVersions({ depot, ...securite })({ id: gap().id, refA: ref, refB: COURANTE })
    expect(c.ok && c.valeur.champs.map((x) => x.champ)).toEqual(['titre'])
  })

  it('refuse un objet ou une version inconnus', async () => {
    const { depot } = await monde()
    expect((await listerVersions({ depot, ...securite })({ id: 'G-99' as never })).ok).toBe(false)
    const c = await comparerVersions({ depot, ...securite })({ id: gap().id, refA: 'x', refB: COURANTE })
    expect(c).toEqual({ ok: false, erreur: { code: 'version_introuvable', id: 'G-03', ref: 'x' } })
  })

  it('restaure une version comme une nouvelle version, et réindexe', async () => {
    const { depot, index, horloge } = await monde()
    const ref = (await depot.versions(gap().id))[0]?.ref ?? ''
    horloge.avancer()
    const r = await restaurerVersion({ depot, index, horloge, ...securite })({ id: gap().id, ref })
    expect(r.ok && r.valeur.titre).toBe('Titre 1')
    expect(r.ok && r.valeur.modifiePar).toBe('c.petit')
    const courant = await depot.lire(gap().id)
    expect(courant.ok && courant.valeur.titre).toBe('Titre 1')
    expect(await depot.versions(gap().id)).toHaveLength(2)
    expect((await index.lister('gap'))[0]?.titre).toBe('Titre 1')
  })

  it('restaurer une version inconnue ne change rien', async () => {
    const { depot, index, horloge } = await monde()
    const r = await restaurerVersion({ depot, index, horloge, ...securite })({ id: gap().id, ref: 'x' })
    expect(r.ok).toBe(false)
    expect(await depot.versions(gap().id)).toHaveLength(1)
  })

  describe('extension Budget', () => {
    const BUDGET = ['architecture', 'budget'] as const
    const exercice = (titre: string) => objets.exercice({ titre })
    const initiative = (surcharge: object) => objets.initiative({ statut: 'en_instruction', ...surcharge })
    const chiffree = { statutBudget: 'qualifiee', sousEnveloppes: [{ montant: 10, nature: 'capex', source: 'interne' }], demarrage: '2027-T1' }
    const monde2 = async () => {
      const horloge = new HorlogeFixe()
      const depot = new DepotObjetsMemoire(horloge)
      const index = new IndexMemoire()
      await depot.ecrire(exercice('Budget 2027'), 'a.durand')
      horloge.avancer()
      await depot.ecrire(exercice('Budget 2027 bis'), 'a.durand')
      await depot.ecrire(initiative({}), 'a.durand')
      horloge.avancer()
      await depot.ecrire(initiative(chiffree), 'a.durand')
      return { depot, index, horloge }
    }
    const introuvable = { ok: false, erreur: { code: 'objet_introuvable', id: 'EXE-2027' } }

    it('inactive : l’exercice est introuvable partout dans l’historique (aucune trace)', async () => {
      const { depot, index, horloge } = await monde2()
      const deps = { depot, index, horloge, ...securite }
      const ref = (await depot.versions('EXE-2027' as never))[0]?.ref ?? ''
      expect(await listerVersions(deps)({ id: 'EXE-2027' as never })).toEqual(introuvable)
      expect(await comparerVersions(deps)({ id: 'EXE-2027' as never, refA: ref, refB: COURANTE })).toEqual(introuvable)
      expect(await restaurerVersion(deps)({ id: 'EXE-2027' as never, ref })).toEqual(introuvable)
      const courant = await depot.lire('EXE-2027' as never)
      expect(courant.ok && courant.valeur.titre).toBe('Budget 2027 bis')
      expect(await depot.versions('EXE-2027' as never)).toHaveLength(1)
    })

    it('active : l’exercice garde son historique', async () => {
      const { depot, index, horloge } = await monde2()
      const deps = { depot, index, horloge, extensions: BUDGET, ...securite }
      const versions = await listerVersions(deps)({ id: 'EXE-2027' as never })
      expect(versions.ok && versions.valeur).toHaveLength(1)
      const ref = versions.ok ? (versions.valeur[0]?.ref ?? '') : ''
      const c = await comparerVersions(deps)({ id: 'EXE-2027' as never, refA: ref, refB: COURANTE })
      expect(c.ok && c.valeur.champs.map((x) => x.champ)).toEqual(['titre'])
    })

    it('inactive : une initiative n’expose aucune clé budget (comparaison, restauration)', async () => {
      const { depot, index, horloge } = await monde2()
      const ref = (await depot.versions('INI-001' as never))[0]?.ref ?? ''
      const c = await comparerVersions({ depot, ...securite })({ id: 'INI-001' as never, refA: ref, refB: COURANTE })
      // Le démarrage (UX-E12-F01) n'est plus une clé budget : la comparaison le montre, avec ou sans l'extension.
      expect(c.ok && c.valeur.champs.map((x) => x.champ)).toEqual(['demarrage'])
      const r = await restaurerVersion({ depot, index, horloge, ...securite })({ id: 'INI-001' as never, ref })
      expect(r.ok && r.valeur.type === 'initiative' && [r.valeur.statutBudget, r.valeur.sousEnveloppes, r.valeur.demarrage]).toEqual([null, [], null])
    })

    it('active : la comparaison d’une initiative montre les clés budget', async () => {
      const { depot } = await monde2()
      const ref = (await depot.versions('INI-001' as never))[0]?.ref ?? ''
      const c = await comparerVersions({ depot, extensions: BUDGET, ...securite })({ id: 'INI-001' as never, refA: ref, refB: COURANTE })
      expect(c.ok && c.valeur.champs.map((x) => x.champ)).toEqual(expect.arrayContaining(['statutBudget', 'sousEnveloppes', 'demarrage']))
    })
  })
})
