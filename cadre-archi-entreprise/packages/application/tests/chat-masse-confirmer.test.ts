import type { ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, composerUseCases } from '../src/index.ts'
import { demarrer, ini, jouer, lire, LISTE_DIGITAL, proposerMasse, serie, type Env } from './chat-masse-outils.ts'
import { IdentiteMemoire } from '../src/index.ts'

// UX-E13-L4, F08 : la confirmation applique ligne à ligne avec les commandes existantes et l'identité de l'utilisateur ; reprise sans double application.

const P2 = proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P2' }] })
const PLUS10 = proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'sousEnveloppes', regle: { genre: 'pourcentage', pct: 10, nature: 'capex' } }] })
const se = (montant: number) => ({ montant, nature: 'capex', source: 'externe', libelle: null })

const proposer = async (e: Env, tour = 'Tout en P2') => {
  const r = await jouer(e, tour, { contexte: LISTE_DIGITAL })
  return { ...r, jeton: r.stocke?.propositions[0]?.jeton ?? '' }
}
const confirmer = (e: Env, conv: string, jeton: string) => e.cas.confirmerMasse({ conversation: conv, proposition: 'PRO-1', jeton })
const relire = async (e: Env, conv: string) => (await e.conversations.lire(e.utilisateur, conv))?.propositions[0]

describe('confirmerMasse : un seul « oui », commandes existantes, trace commune', () => {
  it('applique chaque ligne : une version par objet, canal assistant, même repère ; second clic refusé', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 5, (i) => ({ priorite: i === 0 ? 'p2' : 'p3' }))
    const r = await proposer(e)
    e.m.horloge.avancer()
    const fait = await confirmer(e, r.id, r.jeton)
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null, jeton: null } })
    expect(fait.ok && fait.valeur.masse?.bilan).toEqual({ appliquees: 4, inchangees: 1, conflits: 0, echecs: 0, nonTentees: 0, refusees: 0, nonAppliquees: 0 })
    expect((await lire(e, ini(102)))['priorite']).toBe('p2')
    const versions = await e.m.depot.versions(ini(102) as ObjetId)
    const tracees = versions.filter((v) => v.note?.canal === 'assistant')
    expect(tracees).toHaveLength(1)
    expect(tracees[0]?.note?.saisie).toBe(`${r.id}.PRO-1`)
    expect((await e.m.depot.versions(ini(101) as ObjetId)).filter((v) => v.note?.canal === 'assistant')).toHaveLength(0)
    expect(await confirmer(e, r.id, r.jeton)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })

  it('une écriture tierce entre la carte et le « oui » : conflit sur cette ligne, les autres sont appliquées', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    e.m.horloge.avancer()
    await e.cas.modifierObjet({ id: ini(102) as ObjetId, champs: { titre: 'Autre titre' } })
    const fait = await confirmer(e, r.id, r.jeton)
    expect(fait.ok && fait.valeur.masse?.bilan).toMatchObject({ appliquees: 2, conflits: 1, echecs: 0 })
    expect((await lire(e, ini(102)))['priorite']).toBe('p3')
    expect((await lire(e, ini(103)))['priorite']).toBe('p2')
  })

  it('déjà à la valeur visée malgré une empreinte différente : inchangée, pas de conflit', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 2)
    const r = await proposer(e)
    e.m.horloge.avancer()
    await e.cas.definirPriorite({ id: ini(101) as never, priorite: 'p2' })
    const fait = await confirmer(e, r.id, r.jeton)
    expect(fait.ok && fait.valeur.masse?.bilan).toMatchObject({ appliquees: 1, inchangees: 1, conflits: 0 })
  })

  it('une commande refusée à la confirmation (droit retiré) : ligne en échec, jamais d\'écriture, le bilan le dit', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    const lecteur = composerUseCases({ ...e.m.deps, identite: IdentiteMemoire.avecRoles(e.utilisateur, 'lecteur'), conversationnel: e.assistant, assistant: e.assistant, conversations: e.conversations, aleatoire: new AleatoireFixe() } as never)
    const fait = await lecteur.confirmerMasse({ conversation: r.id, proposition: 'PRO-1', jeton: r.jeton })
    expect(fait.ok).toBe(false)
    expect((await lire(e, ini(101)))['priorite']).toBe('p3')
    expect((await relire(e, r.id))?.statut).toBe('en_attente')
  })

  it('une panne à la ligne 150 : masse_interrompue, le reste non tentée, reprise sans rien appliquer deux fois', async () => {
    const e = demarrer(['architecte'], [PLUS10], 'a.durand', { extensions: ['architecture', 'budget'] })
    await serie(e, 250, () => ({ sousEnveloppes: [se(1000)] }))
    const r = await proposer(e, '+10 % de capex')
    const avant = await relire(e, r.id)
    expect(avant?.masse?.comptes.modifiees).toBeGreaterThan(0)
    let ecritures = 0
    const brut = e.m.depot.ecrire.bind(e.m.depot)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = async (...a: Parameters<typeof brut>) => {
      ecritures += 1
      if (ecritures === 151) throw new Error('panne')
      return brut(...a)
    }
    const fait = await confirmer(e, r.id, r.jeton)
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'masse_interrompue' } } })
    const lignes = (await relire(e, r.id))?.masse?.lignes ?? []
    expect(lignes.some((l) => l.bilan?.statut === 'non_tentee')).toBe(true)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = brut
    const repris = await e.cas.reprendreMasse({ conversation: r.id, proposition: 'PRO-1' })
    expect(repris).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    const montants = await Promise.all(Array.from({ length: 250 }, (_, i) => lire(e, ini(101 + i))))
    expect(montants.every((o) => JSON.stringify(o).includes('1100'))).toBe(true)
    expect(montants.some((o) => JSON.stringify(o).includes('1210'))).toBe(false)
  })

  it('la reprise après 30 minutes est refusée (etat_incompatible), rien n\'est appliqué', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    const brut = e.m.depot.ecrire.bind(e.m.depot)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = async () => { throw new Error('panne') }
    const fait = await confirmer(e, r.id, r.jeton)
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'masse_interrompue' } } })
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = brut
    e.m.horloge.avancer(31 * 60)
    expect(await e.cas.reprendreMasse({ conversation: r.id, proposition: 'PRO-1' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await lire(e, ini(101)))['priorite']).toBe('p3')
  })

  it('le « oui » tapé confirme la masse sans rappeler le modèle', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 2)
    const r = await proposer(e)
    const o = await jouer(e, 'oui', { conv: r.id })
    expect(o.stocke?.propositions[0]?.statut).toBe('executee')
    expect((await lire(e, ini(101)))['priorite']).toBe('p2')
  })
})
