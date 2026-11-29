import { describe, expect, it } from 'vitest'
import { comparerObjets, comparerVersions, COURANTE, DepotObjetsMemoire, differenceLignes, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, listerVersions, restaurerVersion } from '../src/index.ts'
import { gap } from '../src/contrats/index.ts'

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
})
