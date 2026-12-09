import { describe, expect, it } from 'vitest'
import { demarrer, jouer, LISTE_DIGITAL, proposerMasse, serie } from './chat-masse-outils.ts'

// UX-E13-L4 : lireLignesMasse sert les lignes par pages de 100, filtrées par classe, sans jamais rendre l'empreinte ni les cibles.

const P2 = proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P2' }] })

const preparer = async () => {
  const e = demarrer(['architecte'], [P2])
  await serie(e, 130, (i) => (i < 5 ? { statut: 'cloturee', priorite: 'p1' } : i < 10 ? { priorite: 'p2' } : {}))
  const r = await jouer(e, 'Tout en P2', { contexte: LISTE_DIGITAL })
  return { e, id: r.id }
}

describe('lireLignesMasse', () => {
  it('pages de 100 : 130 lignes, deuxième page de 30, aucune empreinte ni cible rendue', async () => {
    const { e, id } = await preparer()
    const p1 = await e.cas.lireLignesMasse({ id, proposition: 'PRO-1' })
    const p2 = await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', page: 2 })
    expect(p1).toMatchObject({ ok: true, valeur: { page: 1, pages: 2, total: 130 } })
    expect(p1.ok && p1.valeur.lignes).toHaveLength(100)
    expect(p2.ok && p2.valeur.lignes).toHaveLength(30)
    const texte = JSON.stringify([p1, p2])
    expect(texte).not.toContain('empreinte')
    expect(texte).not.toContain('cibles')
  })

  it('affichage servi : « resume » au-delà de 20 lignes (SEUIL_RESUME_MASSE), « complet » sinon', async () => {
    const { e, id } = await preparer()
    const grande = (await e.cas.lireConversation({ id }))
    expect(grande.ok && grande.valeur.propositions[0]?.masse?.affichage).toBe('resume')
    const petite = demarrer(['architecte'], [P2])
    await serie(petite, 12)
    const r = await jouer(petite, 'Tout en P2', { contexte: LISTE_DIGITAL })
    const lue = await petite.cas.lireConversation({ id: r.id })
    expect(lue.ok && lue.valeur.propositions[0]?.masse?.affichage).toBe('complet')
  })

  it('le filtre par classe : refusées et inchangées, comptées sur le filtre', async () => {
    const { e, id } = await preparer()
    const ref = await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', issue: 'refusee' })
    expect(ref).toMatchObject({ ok: true, valeur: { total: 5, pages: 1 } })
    expect(ref.ok && ref.valeur.lignes.every((l) => l.issue === 'refusee')).toBe(true)
    expect(await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', issue: 'inchangee' })).toMatchObject({ ok: true, valeur: { total: 5 } })
    expect(await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', issue: 'echec' })).toMatchObject({ ok: true, valeur: { total: 0, pages: 1, lignes: [] } })
  })

  it('après une confirmation sans échec, le filtre « echec » reste vide ; une page hors bornes est vide', async () => {
    const { e, id } = await preparer()
    const stocke = await e.conversations.lire(e.utilisateur, id)
    await e.cas.confirmerMasse({ conversation: id, proposition: 'PRO-1', jeton: stocke?.propositions[0]?.jeton ?? '' })
    expect(await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', issue: 'echec' })).toMatchObject({ ok: true, valeur: { total: 0 } })
    expect(await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', page: 9 })).toMatchObject({ ok: true, valeur: { lignes: [] } })
  })

  it('la conversation d\'un autre utilisateur est introuvable ; une proposition inconnue aussi ; entrée invalide refusée', async () => {
    const { e, id } = await preparer()
    const autre = demarrer(['architecte'], [], 'z.autre')
    expect(await autre.cas.lireLignesMasse({ id, proposition: 'PRO-1' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await e.cas.lireLignesMasse({ id, proposition: 'PRO-9' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await e.cas.lireLignesMasse({ id, proposition: 'PRO-1', page: 99 })).toMatchObject({ ok: false })
  })
})
