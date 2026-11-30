import { type CapId, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { carteCapacites, rattacherCapacite, supprimerCapacite } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const cap = (id: string) => id as CapId
const lire = async (m: ReturnType<typeof monde>, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  return r.ok && r.valeur.type === 'capacite' ? r.valeur : undefined
}
/** Zone 01 › quartier 02 › îlot 03 › capacités métier 04 et 05 ; zone 06 › quartier 07. */
const arbre = () => [
  objets.capacite(),
  objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: 'CAP-01', titre: 'Quartier' }),
  objets.capacite({ id: 'CAP-03', niveau: 'ilot', parent: 'CAP-02', titre: 'Îlot' }),
  objets.capacite({ id: 'CAP-04', niveau: 'capacite_metier', parent: 'CAP-03', titre: 'Métier A', criticite: 'haute' }),
  objets.capacite({ id: 'CAP-05', niveau: 'capacite_metier', parent: 'CAP-03', titre: 'Métier B', statut: 'retiree' }),
  objets.capacite({ id: 'CAP-06', titre: 'Autre zone' }),
  objets.capacite({ id: 'CAP-07', niveau: 'quartier', parent: 'CAP-06', titre: 'Autre quartier' }),
]

describe('SupprimerCapacite', () => {
  it('supprime une capacité sans enfant, la retire de l’index et la garde dans l’historique', async () => {
    const m = monde()
    await m.poser(...arbre())
    const r = await supprimerCapacite(m.deps)({ id: cap('CAP-04') })
    expect(r).toEqual({ ok: true, valeur: { id: 'CAP-04', enfantsDetaches: [] } })
    expect((await m.depot.lire('CAP-04' as ObjetId)).ok).toBe(false)
    expect(await m.index.lire('CAP-04' as ObjetId)).toBeUndefined()
    expect(await m.depot.versions('CAP-04' as ObjetId)).toHaveLength(1)
  })

  it('sans cascade : les enfants directs deviennent orphelins et gardent niveau, statut et sous-arbre', async () => {
    const m = monde()
    await m.poser(...arbre())
    const r = await supprimerCapacite(m.deps)({ id: cap('CAP-02') })
    expect(r).toEqual({ ok: true, valeur: { id: 'CAP-02', enfantsDetaches: ['CAP-03'] } })
    expect(await lire(m, 'CAP-03')).toMatchObject({ parent: null, niveau: 'ilot', statut: 'active' })
    // Le petit-enfant reste attaché à son parent, qui est devenu orphelin.
    expect(await lire(m, 'CAP-04')).toMatchObject({ parent: 'CAP-03' })
    expect(await lire(m, 'CAP-05')).toMatchObject({ parent: 'CAP-03', statut: 'retiree' })
    const indexe = await m.index.lire('CAP-03' as ObjetId)
    expect(indexe?.type === 'capacite' && indexe.parent).toBeNull()
    // Aucun enfant ne pointe vers un parent supprimé.
    for (const c of await m.depot.lister('capacite')) if (c.type === 'capacite' && c.parent !== null) expect((await m.depot.lire(c.parent as ObjetId)).ok).toBe(true)
  })

  it('détache aussi un enfant retiré et laisse les autres branches intactes', async () => {
    const m = monde()
    await m.poser(...arbre())
    const r = await supprimerCapacite(m.deps)({ id: cap('CAP-03') })
    expect(r.ok && r.valeur.enfantsDetaches).toEqual(['CAP-04', 'CAP-05'])
    expect(await lire(m, 'CAP-05')).toMatchObject({ parent: null, statut: 'retiree' })
    expect(await lire(m, 'CAP-07')).toMatchObject({ parent: 'CAP-06' })
  })

  it('refuse tant qu’un lien entrant référence la capacité, et liste les sources', async () => {
    const m = monde()
    await m.poser(
      ...arbre(), objets.enjeu({ liens: [{ type: 'vise', cible: 'CAP-02', niveau: null }] }),
      objets.application({ liens: [{ type: 'sert', cible: 'CAP-02', couverture: 'totale' }] }),
      objets.gap({ liens: [{ type: 'porte_sur', cible: 'CAP-02' }] }),
    )
    const r = await supprimerCapacite(m.deps)({ id: cap('CAP-02') })
    expect(r).toEqual({
      ok: false,
      erreur: {
        code: 'capacite_referencee', id: 'CAP-02',
        references: [{ id: 'APP-001', type: 'application', lien: 'sert' }, { id: 'ENJ-02', type: 'enjeu', lien: 'vise' }, { id: 'G-03', type: 'gap', lien: 'porte_sur' }],
      },
    })
    // Rien n'a bougé : ni la capacité ni ses enfants.
    expect(await lire(m, 'CAP-02')).toBeDefined()
    expect(await lire(m, 'CAP-03')).toMatchObject({ parent: 'CAP-02' })
  })

  it('refuse un lien entrant venu d’un objet retiré, accepte une fois le lien retiré', async () => {
    const m = monde()
    await m.poser(...arbre(), objets.gap({ statut: 'abandonne', liens: [{ type: 'porte_sur', cible: 'CAP-04' }] }))
    expect(await supprimerCapacite(m.deps)({ id: cap('CAP-04') })).toMatchObject({ ok: false, erreur: { code: 'capacite_referencee' } })
    await m.poser(objets.gap({ statut: 'abandonne' }))
    expect((await supprimerCapacite(m.deps)({ id: cap('CAP-04') })).ok).toBe(true)
  })

  it('refuse une capacité introuvable ou un ID d’un autre type', async () => {
    const m = monde()
    expect(await supprimerCapacite(m.deps)({ id: cap('CAP-99') })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await supprimerCapacite(m.deps)({ id: 'ENJ-02' as never })).toMatchObject({ ok: false })
  })

  it('est réservé à l’architecte et ne touche à rien sinon', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role])
      await m.poser(...arbre())
      expect(await supprimerCapacite(m.deps)({ id: cap('CAP-02') })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect(await lire(m, 'CAP-02')).toBeDefined()
      expect(m.journal.refus).toHaveLength(1)
    }
  })

  it('une erreur d’écriture d’un enfant arrête avant toute suppression : la capacité reste, jamais d’enfant orphelin de parent', async () => {
    const m = monde()
    await m.poser(...arbre())
    const ecrire = m.depot.ecrire.bind(m.depot)
    m.depot.ecrire = async (o, a) => (o.id === 'CAP-05' ? { ok: false, erreur: { code: 'fichier_invalide', id: o.id, detail: 'panne' } } : ecrire(o, a))
    const r = await supprimerCapacite(m.deps)({ id: cap('CAP-03') })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'fichier_invalide' } })
    expect(await lire(m, 'CAP-03')).toBeDefined()
    expect(await lire(m, 'CAP-04')).toMatchObject({ parent: null })
    expect(await lire(m, 'CAP-05')).toMatchObject({ parent: 'CAP-03' })
    // Reprise : la commande rejouée termine le travail.
    m.depot.ecrire = ecrire
    expect(await supprimerCapacite(m.deps)({ id: cap('CAP-03') })).toMatchObject({ ok: true, valeur: { enfantsDetaches: ['CAP-05'] } })
    expect(await lire(m, 'CAP-05')).toMatchObject({ parent: null })
  })
})

describe('RattacherCapacite', () => {
  const orphelines = () => [
    ...arbre(),
    objets.capacite({ id: 'CAP-10', niveau: 'quartier', parent: null, titre: 'Quartier orphelin' }),
    objets.capacite({ id: 'CAP-11', niveau: 'ilot', parent: 'CAP-10', titre: 'Îlot du quartier orphelin' }),
    objets.capacite({ id: 'CAP-12', niveau: 'ilot', parent: null, titre: 'Îlot orphelin' }),
    objets.capacite({ id: 'CAP-13', niveau: 'capacite_metier', parent: 'CAP-12', titre: 'Métier de l’îlot orphelin' }),
  ]

  it('rattache un quartier orphelin à une zone, son sous-arbre le suit', async () => {
    const m = monde()
    await m.poser(...orphelines())
    const r = await rattacherCapacite(m.deps)({ id: cap('CAP-10'), parent: cap('CAP-06') })
    expect(r.ok && r.valeur).toMatchObject({ id: 'CAP-10', parent: 'CAP-06', niveau: 'quartier' })
    expect(await lire(m, 'CAP-11')).toMatchObject({ parent: 'CAP-10' })
    const indexe = await m.index.lire('CAP-10' as ObjetId)
    expect(indexe?.type === 'capacite' && indexe.parent).toBe('CAP-06')
  })

  it('refuse un parent de mauvais niveau, absent, retiré ou d’un autre type', async () => {
    const m = monde()
    await m.poser(...orphelines(), objets.capacite({ id: 'CAP-20', statut: 'retiree' }))
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-12'), parent: cap('CAP-01') })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'parent_niveau' } })
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-12'), parent: cap('CAP-04') })).toMatchObject({ ok: false, erreur: { detail: 'parent_niveau' } })
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-10'), parent: cap('CAP-20') })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-12'), parent: cap('CAP-99') })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-12'), parent: 'ENJ-02' as never })).toMatchObject({ ok: false, erreur: { detail: 'parent_niveau' } })
    expect(await lire(m, 'CAP-12')).toMatchObject({ parent: null })
  })

  it('refuse un cycle : un parent qui descend de la capacité', async () => {
    const m = monde()
    // Un îlot orphelin dont une capacité métier descendante ne peut pas être son parent (niveau) ; le cycle se teste sur un parent descendant au bon niveau.
    await m.poser(
      objets.capacite({ id: 'CAP-30', niveau: 'ilot', parent: null }),
      objets.capacite({ id: 'CAP-31', niveau: 'ilot', parent: 'CAP-30' }),
    )
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-30'), parent: cap('CAP-31') })).toMatchObject({ ok: false, erreur: { detail: 'parent_cycle' } })
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-30'), parent: cap('CAP-30') })).toMatchObject({ ok: false, erreur: { detail: 'parent_cycle' } })
  })

  it('refuse une capacité déjà rattachée (pas de déplacement libre) et une zone', async () => {
    const m = monde()
    await m.poser(...orphelines())
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-02'), parent: cap('CAP-06') })).toMatchObject({ ok: false, erreur: { detail: 'deja_rattachee' } })
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-01'), parent: cap('CAP-06') })).toMatchObject({ ok: false, erreur: { detail: 'deja_rattachee' } })
    expect(await lire(m, 'CAP-02')).toMatchObject({ parent: 'CAP-01' })
  })

  it('refuse une orpheline retirée', async () => {
    const m = monde()
    await m.poser(objets.capacite(), objets.capacite({ id: 'CAP-02', niveau: 'quartier', parent: null, statut: 'retiree' }))
    expect(await rattacherCapacite(m.deps)({ id: cap('CAP-02'), parent: cap('CAP-01') })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('est réservé à l’architecte', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role])
      await m.poser(...orphelines())
      expect(await rattacherCapacite(m.deps)({ id: cap('CAP-10'), parent: cap('CAP-06') })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('suppression puis rattachement', () => {
  it('l’îlot orphelinisé par la suppression de son quartier se rattache à un autre quartier', async () => {
    const m = monde()
    await m.poser(...arbre())
    await supprimerCapacite(m.deps)({ id: cap('CAP-02') })
    expect((await carteCapacites(m.deps)()).ok).toBe(true)
    const r = await rattacherCapacite(m.deps)({ id: cap('CAP-03'), parent: cap('CAP-07') })
    expect(r.ok && r.valeur.parent).toBe('CAP-07')
  })
})
