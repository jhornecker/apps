import { beforeEach, describe, expect, it } from 'vitest'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { HorlogeFixe } from '../memoire/horloge-fixe.ts'
import { enjeu, gap } from './objets-test.ts'

export type FabriqueDepot = () => Promise<{ depot: DepotObjets; horloge: HorlogeFixe; nettoyer?: () => Promise<void> }>

/** Suite de contrat de `DepotObjets` : chaque adaptateur la passe telle quelle. */
export const contratDepotObjets = (nom: string, creer: FabriqueDepot): void => {
  describe(`contrat DepotObjets · ${nom}`, () => {
    let depot: DepotObjets
    let horloge: HorlogeFixe
    let nettoyer: (() => Promise<void>) | undefined

    beforeEach(async () => {
      ;({ depot, horloge, nettoyer } = await creer())
      return async () => nettoyer?.()
    })

    it('relit ce qui a été écrit', async () => {
      await depot.ecrire(gap(), 'a.durand')
      const r = await depot.lire(gap().id)
      expect(r).toEqual({ ok: true, valeur: gap() })
    })

    it('refuse de lire un objet absent', async () => {
      const r = await depot.lire(gap().id)
      expect(r).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'G-03' } })
    })

    it('liste les objets du type demandé', async () => {
      await depot.ecrire(gap(), 'a.durand')
      await depot.ecrire(enjeu(), 'a.durand')
      expect((await depot.lister('gap')).map((o) => o.id)).toEqual(['G-03'])
      expect(await depot.lister('decision')).toEqual([])
    })

    it('la dernière écriture gagne et la précédente passe dans l\'historique', async () => {
      await depot.ecrire(gap('Premier titre'), 'a.durand')
      expect(await depot.versions(gap().id)).toEqual([])
      horloge.avancer()
      await depot.ecrire(gap('Second titre'), 'b.martin')
      const lu = await depot.lire(gap().id)
      expect(lu.ok && lu.valeur.titre).toBe('Second titre')
      const versions = await depot.versions(gap().id)
      expect(versions).toHaveLength(1)
      expect(versions[0]).toMatchObject({ id: 'G-03', auteur: 'b.martin', horsApplication: false })
      const ancienne = await depot.lireVersion(gap().id, versions[0]?.ref ?? '')
      expect(ancienne.ok && ancienne.valeur.titre).toBe('Premier titre')
    })

    it('range la note d\'une écriture avec la version qu\'elle remplace ; sans note, note nulle', async () => {
      await depot.ecrire(gap('Premier titre'), 'a.durand', { action: 'creerGap', motif: null, snapshot: null, canal: null, saisie: null, source: null })
      expect(await depot.versions(gap().id)).toEqual([])
      horloge.avancer()
      await depot.ecrire(gap('Second titre'), 'b.martin', { action: 'definirPriorite', motif: 'Réduction décidée', snapshot: 'CLI-2027-03' as never, canal: null, saisie: null, source: null })
      horloge.avancer()
      await depot.ecrire(gap('Troisième titre'), 'b.martin')
      const versions = await depot.versions(gap().id)
      expect(versions).toHaveLength(2)
      expect(versions[0]).toMatchObject({ auteur: 'b.martin', note: { action: 'definirPriorite', motif: 'Réduction décidée', snapshot: 'CLI-2027-03' } })
      expect(versions[1]).toMatchObject({ auteur: 'b.martin', note: null })
      const ancienne = await depot.lireVersion(gap().id, versions[0]?.ref ?? '')
      expect(ancienne.ok && ancienne.valeur.titre).toBe('Premier titre')
    })

    it('une note avec canal et saisie se relit à l\'identique ; sans canal, canal nul (UX-E13, F03)', async () => {
      await depot.ecrire(gap('Premier titre'), 'a.durand')
      horloge.avancer()
      await depot.ecrire(gap('Second titre'), 'a.durand', { action: 'definirPriorite', motif: null, snapshot: null, canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-3', source: null })
      horloge.avancer()
      await depot.ecrire(gap('Troisième titre'), 'a.durand', { action: 'modifierObjet', motif: null, snapshot: null, canal: null, saisie: null, source: null })
      const versions = await depot.versions(gap().id)
      expect(versions[0]?.note).toEqual({ action: 'definirPriorite', motif: null, snapshot: null, canal: 'assistant', saisie: 'CNV-0123456789ab.PRO-3', source: null })
      expect(versions[1]?.note).toEqual({ action: 'modifierObjet', motif: null, snapshot: null, canal: null, saisie: null, source: null })
    })

    it('chaque version a une référence unique, même à l\'instant identique', async () => {
      await depot.ecrire(gap('A'), 'a.durand')
      await depot.ecrire(gap('B'), 'a.durand')
      await depot.ecrire(gap('C'), 'a.durand')
      const refs = (await depot.versions(gap().id)).map((v) => v.ref)
      expect(new Set(refs).size).toBe(2)
    })

    it('signale une version inconnue', async () => {
      await depot.ecrire(gap(), 'a.durand')
      const r = await depot.lireVersion(gap().id, 'inconnue')
      expect(r).toEqual({ ok: false, erreur: { code: 'version_introuvable', id: 'G-03', ref: 'inconnue' } })
    })

    it('supprime logiquement : introuvable et non listé, historique conservé', async () => {
      await depot.ecrire(gap(), 'a.durand')
      horloge.avancer()
      expect((await depot.supprimer(gap().id, 'a.durand')).ok).toBe(true)
      expect((await depot.lire(gap().id)).ok).toBe(false)
      expect(await depot.lister('gap')).toEqual([])
      const versions = await depot.versions(gap().id)
      expect(versions).toHaveLength(1)
      expect((await depot.lireVersion(gap().id, versions[0]?.ref ?? '')).ok).toBe(true)
    })

    it('ne signale aucune modification externe quand rien n\'a changé hors application', async () => {
      expect(await depot.enregistrerModificationExterne(gap().id)).toBe(false)
      await depot.ecrire(gap(), 'a.durand')
      expect(await depot.enregistrerModificationExterne(gap().id)).toBe(false)
      expect(await depot.versions(gap().id)).toEqual([])
    })

    it('refuse de supprimer un objet absent', async () => {
      const r = await depot.supprimer(gap().id, 'a.durand')
      expect(r).toEqual({ ok: false, erreur: { code: 'objet_introuvable', id: 'G-03' } })
    })

    it('permet de recréer un objet supprimé', async () => {
      await depot.ecrire(gap('Avant'), 'a.durand')
      horloge.avancer()
      await depot.supprimer(gap().id, 'a.durand')
      horloge.avancer()
      await depot.ecrire(gap('Après'), 'a.durand')
      const r = await depot.lire(gap().id)
      expect(r.ok && r.valeur.titre).toBe('Après')
    })
  })
}
