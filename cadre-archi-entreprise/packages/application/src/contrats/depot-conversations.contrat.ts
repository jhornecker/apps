import type { Conversation, Instant } from '@cadre/domaine'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DepotConversations } from '../ports/depot-conversations.ts'

export type FabriqueDepotConversations = () => Promise<{ depot: DepotConversations; nettoyer?: () => Promise<void> }>

const T0: Instant = '2026-11-30T10:00:00.000Z'
const T1: Instant = '2026-12-05T10:00:00.000Z'

/** Suite de contrat de `DepotConversations` : chaque adaptateur la passe telle quelle. */
export const contratDepotConversations = (nom: string, creer: FabriqueDepotConversations): void => {
  describe(`contrat DepotConversations · ${nom}`, () => {
    let depot: DepotConversations
    beforeEach(async () => {
      const f = await creer()
      depot = f.depot
      return async () => f.nettoyer?.()
    })

    it('crée une conversation vide avec un ID alloué, relue à l\'identique', async () => {
      const c = await depot.creer('a.durand', T0)
      expect(c.id).toMatch(/^CNV-[0-9a-f]{12}$/)
      expect(c).toMatchObject({ proprietaire: 'a.durand', messages: [], fichiers: [], propositions: [], enCours: null })
      expect(await depot.lire('a.durand', c.id)).toEqual(c)
    })

    it('alloue des ID distincts', async () => {
      const ids = new Set([(await depot.creer('a.durand', T0)).id, (await depot.creer('a.durand', T0)).id, (await depot.creer('b.petit', T0)).id])
      expect(ids.size).toBe(3)
    })

    it('ne partage jamais une conversation entre utilisateurs', async () => {
      const c = await depot.creer('a.durand', T0)
      expect(await depot.lire('b.petit', c.id)).toBeUndefined()
      expect(await depot.lister('b.petit')).toEqual([])
      expect(await depot.supprimer('b.petit', c.id)).toBe(false)
      expect(await depot.lire('a.durand', c.id)).toBeDefined()
      // Écrire la conversation d'un autre sous son propre nom ne la lui prend pas.
      await depot.ecrire({ ...c, proprietaire: 'b.petit', titre: 'pirate' })
      expect((await depot.lire('a.durand', c.id))?.titre).toBe('')
    })

    it('écrit, liste et supprime', async () => {
      const c = await depot.creer('a.durand', T0)
      await depot.ecrire({ ...c, titre: 'Mon titre', messages: [{ role: 'utilisateur', date: T0, texte: 'Bonjour', fichiers: [], contexte: null, tableau: null }] })
      expect((await depot.lire('a.durand', c.id))?.messages).toHaveLength(1)
      expect((await depot.lister('a.durand')).map((x) => x.titre)).toEqual(['Mon titre'])
      expect(await depot.supprimer('a.durand', c.id)).toBe(true)
      expect(await depot.lire('a.durand', c.id)).toBeUndefined()
      expect(await depot.supprimer('a.durand', c.id)).toBe(false)
    })

    it('refuse un ID qui ressemble à un chemin', async () => {
      for (const id of ['../../etc/passwd', 'CNV-../x', '', 'CNV-0123456789ab/../../x']) {
        expect(await depot.lire('a.durand', id)).toBeUndefined()
        expect(await depot.supprimer('a.durand', id)).toBe(false)
      }
    })

    it('conserve les fichiers déposés et les supprime avec la conversation', async () => {
      const c = await depot.creer('a.durand', T0)
      await depot.ecrireFichier('a.durand', c.id, 'F1', new Uint8Array([1, 2, 3]))
      expect([...(await depot.lireFichier('a.durand', c.id, 'F1') ?? [])]).toEqual([1, 2, 3])
      expect(await depot.lireFichier('b.petit', c.id, 'F1')).toBeUndefined()
      expect(await depot.lireFichier('a.durand', c.id, 'F2')).toBeUndefined()
      await depot.supprimer('a.durand', c.id)
      expect(await depot.lireFichier('a.durand', c.id, 'F1')).toBeUndefined()
    })

    it('efface les octets d\'un seul fichier, sans toucher aux autres ni à la conversation d\'un autre', async () => {
      const c = await depot.creer('a.durand', T0)
      await depot.ecrireFichier('a.durand', c.id, 'F1', new Uint8Array([1]))
      await depot.ecrireFichier('a.durand', c.id, 'F2', new Uint8Array([2]))
      await depot.supprimerFichier('b.petit', c.id, 'F1')
      expect(await depot.lireFichier('a.durand', c.id, 'F1')).toBeDefined()
      await depot.supprimerFichier('a.durand', c.id, 'F1')
      expect(await depot.lireFichier('a.durand', c.id, 'F1')).toBeUndefined()
      expect([...(await depot.lireFichier('a.durand', c.id, 'F2') ?? [])]).toEqual([2])
      await depot.supprimerFichier('a.durand', c.id, 'F1')
      expect(await depot.lire('a.durand', c.id)).toBeDefined()
    })

    it('purge les conversations plus anciennes que la date donnée, de tous les utilisateurs', async () => {
      const vieille = await depot.creer('a.durand', T0)
      const autre = await depot.creer('b.petit', T0)
      const recente = await depot.creer('a.durand', T1)
      expect(await depot.purger('2026-12-01T00:00:00.000Z')).toBe(2)
      expect(await depot.lire('a.durand', vieille.id)).toBeUndefined()
      expect(await depot.lire('b.petit', autre.id)).toBeUndefined()
      expect(await depot.lire('a.durand', recente.id)).toBeDefined()
    })

    it('n\'écrit que des conversations valides', async () => {
      const c = await depot.creer('a.durand', T0)
      await expect(depot.ecrire({ ...c, messages: [{ role: 'x' }] } as unknown as Conversation)).rejects.toThrow()
      expect((await depot.lire('a.durand', c.id))?.messages).toEqual([])
    })
  })
}
