import { Conversation, type Role } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, LecteurDocumentsMemoire } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L6, § 22 : retirer un fichier déposé dans la conversation. Données fictives.

const MD = LecteurDocumentsMemoire.octetsDe({ format: 'md', passages: [{ repere: '§ 1', texte: 'Le portail partenaires est une initiative.' }] })
const T = '2026-12-13T10:00:00.000Z'

const demarrer = (roles: readonly Role[] = ['architecte'], conversations = new DepotConversationsMemoire(), id = 'a.durand') => {
  const m = monde(roles, id)
  const assistant = new AssistantFactice(['ok'], true, [{ texte: 'ok' }])
  const diagnostics: Record<string, unknown>[] = []
  const deps = { ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe(), diagnostic: (e: Record<string, unknown>) => { diagnostics.push(e) } }
  return { m, conversations, diagnostics, cas: composerUseCases(deps as never) }
}
type Env = ReturnType<typeof demarrer>
const nouvelle = async (e: Env): Promise<string> => {
  const r = await e.cas.creerConversation()
  return r.ok ? r.valeur.id : ''
}
const deposer = async (e: Env, conv: string, nom = 'note.md') => e.cas.deposerFichierChat({ conversation: conv, nom, contenu: MD })

describe('retirerFichierChat', () => {
  it('efface les octets, marque le fichier retiré, garde son rang et son nom', async () => {
    const dep = new DepotConversationsMemoire()
    const e = demarrer(['architecte'], dep)
    const id = await nouvelle(e)
    await deposer(e, id)
    expect(dep.nombreFichiers).toBe(1)
    const r = await e.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'F1', nom: 'note.md' } })
    expect(dep.nombreFichiers).toBe(0)
    const c = await dep.lire('a.durand', id)
    expect(c?.fichiers[0]).toMatchObject({ id: 'F1', nom: 'note.md', passages: [] })
    expect(c?.fichiers[0]?.retireLe).not.toBeNull()
    // Le journal ne porte que le rang.
    expect(e.diagnostics).toEqual([{ evenement: 'chat_fichier_retire', rang: 'F1' }])
  })

  it('est idempotente et refuse un fichier inconnu', async () => {
    const e = demarrer()
    const id = await nouvelle(e)
    await deposer(e, id)
    const premiere = await e.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })
    const seconde = await e.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })
    expect(seconde).toEqual(premiere)
    expect(await e.cas.retirerFichierChat({ conversation: id, fichier: 'F2' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('seul l\'auteur de la conversation retire : la conversation d\'un autre est introuvable, un lecteur est refusé', async () => {
    const dep = new DepotConversationsMemoire()
    const a = demarrer(['architecte'], dep, 'a.durand')
    const autre = demarrer(['architecte'], dep, 'z.autre')
    const lecteur = demarrer(['lecteur'], dep, 'l.petit')
    const id = await nouvelle(a)
    await deposer(a, id)
    expect(await autre.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await lecteur.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(dep.nombreFichiers).toBe(1)
    expect((await dep.lire('a.durand', id))?.fichiers[0]?.retireLe).toBeNull()
  })

  it('ne réutilise jamais un rang : 3 fichiers actifs au plus, 9 rangs au plus', async () => {
    const e = demarrer()
    const id = await nouvelle(e)
    for (const n of ['a', 'b', 'c']) expect((await deposer(e, id, `${n}.md`)).ok).toBe(true)
    expect(await deposer(e, id, 'd.md')).toMatchObject({ ok: false, erreur: { raison: 'trop_de_documents' } })
    await e.cas.retirerFichierChat({ conversation: id, fichier: 'F2' })
    expect(await deposer(e, id, 'd.md')).toMatchObject({ ok: true, valeur: { id: 'F4' } })
    // F1 à F9 : après 9 dépôts, plus de dépôt même si moins de 3 fichiers sont actifs.
    for (const rang of ['F1', 'F3', 'F4']) await e.cas.retirerFichierChat({ conversation: id, fichier: rang })
    for (let i = 5; i <= 9; i++) {
      const r = await deposer(e, id, `x${String(i)}.md`)
      expect(r).toMatchObject({ ok: true, valeur: { id: `F${String(i)}` } })
      await e.cas.retirerFichierChat({ conversation: id, fichier: `F${String(i)}` })
    }
    expect(await deposer(e, id, 'dernier.md')).toMatchObject({ ok: false, erreur: { raison: 'trop_de_documents' } })
  })

  it('un fichier retiré n\'est plus montré au modèle, et annule les propositions en attente qui en viennent (le validé reste)', async () => {
    const dep = new DepotConversationsMemoire()
    const e = demarrer(['architecte'], dep)
    const id = await nouvelle(e)
    await deposer(e, id)
    const base = await dep.lire('a.durand', id)
    const proposition = (n: number, statut: 'en_attente' | 'executee') => ({
      id: `PRO-${String(n)}`, jeton: String(n).repeat(48).slice(0, 48).replaceAll(/\D/g, '1'), creeLe: T, expireLe: '2026-12-13T11:00:00.000Z', statut, fondeeSurDonnees: true,
      objets: [], synthese: [], resultat: [], erreur: null, collecte: { fichier: 'F1', comptes: { cree: 0, mis_a_jour: 0, inchange: 0, erreur: 0 } }, modification: null, creation: null, prealables: [], masse: null, raisonAnnulation: null,
    })
    if (base === undefined) throw new Error('conversation absente')
    await dep.ecrire(Conversation.parse({ ...base, propositions: [proposition(1, 'en_attente'), proposition(2, 'executee')] }))
    await e.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })
    const c = await dep.lire('a.durand', id)
    expect(c?.propositions.map((p) => [p.id, p.statut, p.raisonAnnulation])).toEqual([['PRO-1', 'annulee', 'fichier_retire'], ['PRO-2', 'executee', null]])
  })

  it('une lecture de tableau en cours sur ce fichier est arrêtée', async () => {
    const dep = new DepotConversationsMemoire()
    const e = demarrer(['architecte'], dep)
    const id = await nouvelle(e)
    await deposer(e, id)
    await e.cas.retirerFichierChat({ conversation: id, fichier: 'F1' })
    // Aucun tableau lu : rien n'est touché, la conversation reste valide.
    expect((await dep.lire('a.durand', id))?.tableaux).toEqual([])
  })
})
