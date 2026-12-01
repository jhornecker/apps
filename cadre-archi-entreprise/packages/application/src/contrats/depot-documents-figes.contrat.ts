import { beforeEach, describe, expect, it } from 'vitest'
import type { DepotDocumentsFiges } from '../ports/depot-documents-figes.ts'

export type DocumentTest = { readonly id: string; readonly titre: string; readonly lignes: readonly { readonly a: string; readonly b: number }[] }
export type FabriqueDepotFiges = () => Promise<{ depot: DepotDocumentsFiges<DocumentTest>; nettoyer?: () => Promise<void> }>

const doc = (id: string, titre = 'Titre'): DocumentTest => ({ id, titre, lignes: [{ a: 'x', b: 1 }, { a: 'y', b: 2 }] })

/** Suite de contrat de `DepotDocumentsFiges` : chaque adaptateur la passe telle quelle. */
export const contratDepotDocumentsFiges = (nom: string, creer: FabriqueDepotFiges): void => {
  describe(`contrat DepotDocumentsFiges · ${nom}`, () => {
    let depot: DepotDocumentsFiges<DocumentTest>

    beforeEach(async () => {
      const f = await creer()
      depot = f.depot
      return async () => f.nettoyer?.()
    })

    it('relit à l\'identique ce qui a été ajouté, ou rien', async () => {
      expect(await depot.ajouter(doc('CLI-2026-01'))).toEqual({ ok: true, valeur: doc('CLI-2026-01') })
      expect(await depot.lire('CLI-2026-01')).toEqual(doc('CLI-2026-01'))
      expect(await depot.lire('CLI-2026-02')).toBeUndefined()
    })

    it('n\'écrase jamais : un second ajout du même ID est refusé et l\'original est intact', async () => {
      await depot.ajouter(doc('CLI-2026-01', 'Premier'))
      expect(await depot.ajouter(doc('CLI-2026-01', 'Second'))).toEqual({ ok: false, erreur: { code: 'objet_deja_existant', id: 'CLI-2026-01' } })
      expect((await depot.lire('CLI-2026-01'))?.titre).toBe('Premier')
    })

    it('liste tous les documents triés par ID', async () => {
      await depot.ajouter(doc('CLI-2026-02'))
      await depot.ajouter(doc('CLI-2026-01'))
      expect((await depot.lister()).map((d) => d.id)).toEqual(['CLI-2026-01', 'CLI-2026-02'])
    })

    it('un ID qui sort du dossier n\'est ni lu ni écrit', async () => {
      for (const id of ['../x', 'CLI-2026-01/../../x', '..', '', 'a/b']) {
        expect(await depot.lire(id), id).toBeUndefined()
        expect((await depot.ajouter(doc(id))).ok, id).toBe(false)
      }
      expect(await depot.lister()).toEqual([])
    })

    it('ce qu\'on relit est une copie : le modifier ne change pas le document figé', async () => {
      await depot.ajouter(doc('CLI-2026-01'))
      const ligne = (await depot.lire('CLI-2026-01'))?.lignes[0]
      if (ligne === undefined) {
        throw new Error('document absent')
      }
      ;(ligne as { a: string }).a = 'modifie'
      expect((await depot.lire('CLI-2026-01'))?.lignes[0]?.a).toBe('x')
    })
  })
}
