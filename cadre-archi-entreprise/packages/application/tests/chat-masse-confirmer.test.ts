import type { ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, composerUseCases, construireContexte } from '../src/index.ts'
import { objets } from './outils.ts'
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
    expect(fait.ok && fait.valeur.masse?.bilan).toEqual({ appliquees: 4, inchangees: 1, conflits: 0, echecs: 0, nonTentees: 0, refusees: 0, nonAppliquees: 0, creees: 0, liensCrees: 0 })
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

  it('un rôle qui n\'a pas le droit de confirmer : refus avant toute écriture, la proposition reste en attente', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    const lecteur = composerUseCases({ ...e.m.deps, identite: IdentiteMemoire.avecRoles(e.utilisateur, 'lecteur'), conversationnel: e.assistant, assistant: e.assistant, conversations: e.conversations, aleatoire: new AleatoireFixe() } as never)
    const fait = await lecteur.confirmerMasse({ conversation: r.id, proposition: 'PRO-1', jeton: r.jeton })
    expect(fait.ok).toBe(false)
    expect((await lire(e, ini(101)))['priorite']).toBe('p3')
    expect((await relire(e, r.id))?.statut).toBe('en_attente')
  })

  it('droit retiré à la confirmation : le rôle suffit, mais la commande refuse cette ligne (objet clos entre-temps) : elle est en échec avec sa raison, les autres sont appliquées', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    e.m.horloge.avancer()
    // Entre le contrôle de la ligne (empreinte identique) et l'écriture, la commande relit l'objet de la ligne 102 : il est devenu final et elle le refuse.
    const lireBrut = e.m.depot.lire.bind(e.m.depot)
    let lectures = 0
    ;(e.m.depot as unknown as { lire: unknown }).lire = async (...a: Parameters<typeof lireBrut>) => {
      const lu = await lireBrut(...a)
      if (String(a[0]) !== ini(102) || !lu.ok) return lu
      lectures += 1
      return lectures === 1 ? lu : { ok: true as const, valeur: { ...lu.valeur, statut: 'cloturee' } as never }
    }
    const fait = await confirmer(e, r.id, r.jeton)
    ;(e.m.depot as unknown as { lire: unknown }).lire = lireBrut
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    expect(fait.ok && fait.valeur.masse?.bilan).toMatchObject({ appliquees: 2, echecs: 1, conflits: 0, nonTentees: 0 })
    const lignes = (await relire(e, r.id))?.masse?.lignes ?? []
    const echec = lignes.find((l) => l.cible === ini(102))
    expect(echec?.bilan?.statut).toBe('echec')
    expect(echec?.bilan?.erreur?.code).toBe('etat_incompatible')
    expect(lignes.filter((l) => l.bilan?.statut === 'appliquee').map((l) => l.cible).sort()).toEqual([ini(101), ini(103)])
    expect((await lire(e, ini(102)))['priorite']).toBe('p3')
    expect((await lire(e, ini(101)))['priorite']).toBe('p2')
    expect((await lire(e, ini(103)))['priorite']).toBe('p2')
  })

  it('exercice clos entre l\'aperçu et le « oui » : chaque ligne de chiffrage est en échec (exercice_clos), jamais écrite, le bilan le dit', async () => {
    const e = demarrer(['architecte'], [PLUS10], 'a.durand', { extensions: ['architecture', 'budget'] })
    await serie(e, 3, () => ({ sousEnveloppes: [se(1000)] }))
    const r = await proposer(e, '+10 % de capex')
    e.m.horloge.avancer()
    await e.m.poser(objets.exercice({ statut: 'clos' }))
    const fait = await confirmer(e, r.id, r.jeton)
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee' } })
    expect(fait.ok && fait.valeur.masse?.bilan).toMatchObject({ appliquees: 0, echecs: 3 })
    expect(JSON.stringify(await lire(e, ini(101)))).not.toContain('1100')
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

describe('le résumé d\'une masse pour le modèle (comptes seulement)', () => {
  const ligneDePropositions = async (e: Env, conv: string): Promise<string> => {
    const c = await e.conversations.lire(e.utilisateur, conv)
    if (c === null || c === undefined) throw new Error('conversation absente')
    const contexte = construireContexte({ conversation: c, date: '2026-12-08' as never, roles: ['architecte'], outilsCaracteres: 0 })
    return contexte.donnees[0]?.contenu.split('\n').find((l) => l.startsWith('Propositions de cette conversation')) ?? ''
  }

  it('avant le « oui » : les comptes de l\'aperçu ; après : le bilan ; jamais un identifiant, un titre, un jeton ni une valeur', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 5, (i) => ({ priorite: i === 0 ? 'p2' : 'p3' }))
    const r = await proposer(e)
    const avant = await ligneDePropositions(e, r.id)
    expect(avant).toContain('PRO-1 (mise à jour en masse de 5 lignes : 4 modifiées, 1 inchangées, 0 refusées, en attente du clic de l\'utilisateur, rien n\'est enregistré)')
    expect(avant).not.toContain('appliquées')
    e.m.horloge.avancer()
    await confirmer(e, r.id, r.jeton)
    const apres = await ligneDePropositions(e, r.id)
    expect(apres).toContain('mise à jour en masse de 5 lignes : 4 modifiées, 1 inchangées, 0 refusées ; appliquées : 4, en conflit : 0, en échec : 0, non tentées : 0, ENREGISTRÉE par l\'utilisateur (déjà appliquée))')
    for (const ligne of [avant, apres]) {
      expect(ligne).not.toMatch(/INI-\d/)
      expect(ligne).not.toContain('Initiative fictive')
      expect(ligne).not.toContain(r.jeton)
      expect(ligne).not.toMatch(/p2|p3|P2/)
    }
  })
})
