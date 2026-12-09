import type { Conversation, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, composerUseCases, IdentiteMemoire } from '../src/index.ts'
import { MASSE_SANS_PROGRES_MIN } from '../src/commandes/chat-masse.ts'
import { demarrer, ini, jouer, lire, LISTE_DIGITAL, proposerMasse, serie, type Env } from './chat-masse-outils.ts'

// UX-E13-L4, décisions du porteur du 8 décembre 2026 : « Arrêter » l'application, et reprise d'une application orpheline (en_cours sans progrès depuis 5 minutes).

const P2 = proposerMasse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P2' }] })

const proposer = async (e: Env) => {
  const r = await jouer(e, 'Tout en P2', { contexte: LISTE_DIGITAL })
  return { ...r, jeton: r.stocke?.propositions[0]?.jeton ?? '' }
}
const confirmer = (e: Env, conv: string, jeton: string) => e.cas.confirmerMasse({ conversation: conv, proposition: 'PRO-1', jeton })
const relire = async (e: Env, conv: string) => (await e.conversations.lire(e.utilisateur, conv))?.propositions[0]
const arreter = (e: Env, conv: string) => e.cas.arreterMasse({ conversation: conv, proposition: 'PRO-1' })
const reprendre = (e: Env, conv: string) => e.cas.reprendreMasse({ conversation: conv, proposition: 'PRO-1' })

/** Écrit la proposition à l'état voulu dans la conversation stockée (simule un serveur arrêté en pleine application). */
const poserEtat = async (e: Env, conv: string, transformer: (p: NonNullable<Conversation['propositions'][number]>) => Conversation['propositions'][number]): Promise<void> => {
  const c = await e.conversations.lire(e.utilisateur, conv)
  if (c === null || c === undefined) throw new Error('conversation absente')
  await e.conversations.ecrire({ ...c, propositions: c.propositions.map((p) => (p.id === 'PRO-1' ? transformer(p) : p)) })
}

describe('arreterMasse : l\'application s\'arrête à la fin du paquet en cours', () => {
  it('arrêt demandé pendant le premier paquet : 100 lignes faites, 150 non tentées, echec masse_arretee ; la reprise termine sans rien refaire', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 250)
    const r = await proposer(e)
    e.m.horloge.avancer()
    let ecritures = 0
    let arret: Awaited<ReturnType<typeof arreter>> | undefined
    const brut = e.m.depot.ecrire.bind(e.m.depot)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = async (...a: Parameters<typeof brut>) => {
      ecritures += 1
      if (ecritures === 50) arret = await arreter(e, r.id)
      return brut(...a)
    }
    const fait = await confirmer(e, r.id, r.jeton)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = brut
    // Le geste est accepté pendant l'application et rend l'arrêt demandé, sans geste « arrêter » de plus.
    expect(arret).toMatchObject({ ok: true, valeur: { statut: 'en_cours', masse: { arretDemande: true, gestes: { arreter: false } } } })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'echec', erreur: { code: 'masse_arretee' }, jeton: null } })
    expect(fait.ok && fait.valeur.masse).toMatchObject({ traitees: 100, arretDemande: false, gestes: { arreter: false }, bilan: { appliquees: 100, nonTentees: 150, echecs: 0, nonAppliquees: 150 } })
    const arretee = await relire(e, r.id)
    expect(arretee?.masse?.lignes.filter((l) => l.bilan?.statut === 'appliquee')).toHaveLength(100)
    expect(arretee?.masse?.lignes.filter((l) => l.bilan?.statut === 'non_tentee')).toHaveLength(150)
    expect(arretee?.masse?.progresLe).not.toBeNull()
    expect((await lire(e, ini(101)))['priorite']).toBe('p2')
    expect((await lire(e, ini(350)))['priorite']).toBe('p3')

    const repris = await reprendre(e, r.id)
    expect(repris).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null } })
    expect(repris.ok && repris.valeur.masse?.bilan).toMatchObject({ appliquees: 250, nonTentees: 0, echecs: 0 })
    // Aucune écriture double : une seule version tracée par objet.
    for (const n of [101, 200, 201, 350]) {
      expect((await e.m.depot.versions(ini(n) as ObjetId)).filter((v) => v.note?.canal === 'assistant')).toHaveLength(1)
    }
  })

  it('un arrêt demandé après le dernier paquet n\'empêche pas la fin : la masse est exécutée', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 30)
    const r = await proposer(e)
    e.m.horloge.avancer()
    const brut = e.m.depot.ecrire.bind(e.m.depot)
    let ecritures = 0
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = async (...a: Parameters<typeof brut>) => {
      ecritures += 1
      if (ecritures === 5) await arreter(e, r.id)
      return brut(...a)
    }
    const fait = await confirmer(e, r.id, r.jeton)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = brut
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null } })
    expect(fait.ok && fait.valeur.masse?.bilan).toMatchObject({ appliquees: 30, nonTentees: 0 })
  })

  it('refusée hors d\'une application en cours (en attente, exécutée), pour un lecteur, une proposition inconnue ou la conversation d\'un autre', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    expect(await arreter(e, r.id)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await relire(e, r.id))?.statut).toBe('en_attente')
    e.m.horloge.avancer()
    await confirmer(e, r.id, r.jeton)
    expect(await arreter(e, r.id)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await e.cas.arreterMasse({ conversation: r.id, proposition: 'PRO-9' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const avec = (roles: 'lecteur' | 'architecte', id: string) =>
      composerUseCases({ ...e.m.deps, identite: IdentiteMemoire.avecRoles(id, roles), conversationnel: e.assistant, assistant: e.assistant, conversations: e.conversations, aleatoire: new AleatoireFixe() } as never)
    expect(await avec('lecteur', e.utilisateur).arreterMasse({ conversation: r.id, proposition: 'PRO-1' })).toMatchObject({ ok: false })
    expect((await avec('architecte', 'z.autre').arreterMasse({ conversation: r.id, proposition: 'PRO-1' })).ok).toBe(false)
  })
})

describe('reprendreMasse : application orpheline (en_cours sans progrès depuis 5 minutes)', () => {
  const orpheline = async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 150)
    const r = await proposer(e)
    e.m.horloge.avancer()
    // Le serveur s'est arrêté après 100 lignes : la proposition est restée `en_cours`, les 100 premières lignes sont écrites et notées.
    const brut = e.m.depot.ecrire.bind(e.m.depot)
    let ecritures = 0
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = async (...a: Parameters<typeof brut>) => {
      ecritures += 1
      if (ecritures === 101) throw new Error('panne')
      return brut(...a)
    }
    await confirmer(e, r.id, r.jeton)
    ;(e.m.depot as unknown as { ecrire: unknown }).ecrire = brut
    const apres = await relire(e, r.id)
    await poserEtat(e, r.id, (p) => ({
      ...p, statut: 'en_cours', erreur: null,
      masse: p.masse === null ? null : { ...p.masse, progresLe: e.m.horloge.maintenant(), lignes: p.masse.lignes.map((l) => (l.bilan?.statut === 'non_tentee' ? { ...l, bilan: null } : l)) },
    }))
    return { e, r, avant: apres }
  }

  it('avant le délai : refusée ; au délai : acceptée, les lignes déjà traitées ne sont jamais refaites', async () => {
    const { e, r } = await orpheline()
    expect(MASSE_SANS_PROGRES_MIN).toBe(5)
    e.m.horloge.avancer(MASSE_SANS_PROGRES_MIN * 60 - 1)
    expect(await reprendre(e, r.id)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect((await relire(e, r.id))?.statut).toBe('en_cours')
    e.m.horloge.avancer(1)
    const repris = await reprendre(e, r.id)
    expect(repris).toMatchObject({ ok: true, valeur: { statut: 'executee', erreur: null } })
    expect(repris.ok && repris.valeur.masse?.bilan).toMatchObject({ appliquees: 150, nonTentees: 0, echecs: 0 })
    for (const n of [101, 200, 201, 250]) {
      expect((await e.m.depot.versions(ini(n) as ObjetId)).filter((v) => v.note?.canal === 'assistant')).toHaveLength(1)
    }
  })

  it('une masse qui progresse n\'est jamais orpheline : chaque paquet date le progrès', async () => {
    const { e, r } = await orpheline()
    e.m.horloge.avancer(MASSE_SANS_PROGRES_MIN * 60 - 1)
    // Un paquet enregistré date le progrès : le délai repart de là.
    await poserEtat(e, r.id, (p) => ({ ...p, masse: p.masse === null ? null : { ...p.masse, progresLe: e.m.horloge.maintenant() } }))
    e.m.horloge.avancer(60)
    expect(await reprendre(e, r.id)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('gestes.reprendre : servi par la vue, même décision que reprendreMasse', () => {
  const geste = async (e: Env, conv: string) => {
    const v = await e.cas.lireConversation({ id: conv })
    return v.ok ? v.valeur.propositions[0]?.masse?.gestes : undefined
  }
  /** `reprendre` servi avant l'appel, puis la réponse réelle de `reprendreMasse` : les deux doivent s'accorder (une seule source de vérité). */
  const accord = async (e: Env, conv: string): Promise<boolean> => {
    const servi = (await geste(e, conv))?.reprendre
    const reponse = await reprendre(e, conv)
    expect(reponse.ok).toBe(servi)
    return servi === true
  }
  const orphelineDe = async (secondes: number) => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 150)
    const r = await proposer(e)
    e.m.horloge.avancer()
    await poserEtat(e, r.id, (p) => ({ ...p, statut: 'en_cours', erreur: null, masse: p.masse === null ? null : { ...p.masse, progresLe: e.m.horloge.maintenant() } }))
    e.m.horloge.avancer(secondes)
    return { e, r }
  }

  it('en cours : faux à 4 min 59 s sans progrès, vrai à 5 min, et la reprise est acceptée exactement quand le geste est servi ; « Arrêter » n\'est plus servi sur une orpheline', async () => {
    const juste = await orphelineDe(MASSE_SANS_PROGRES_MIN * 60 - 1)
    expect(await geste(juste.e, juste.r.id)).toEqual({ arreter: true, reprendre: false, telecharger: false })
    expect(await accord(juste.e, juste.r.id)).toBe(false)
    const auDelai = await orphelineDe(MASSE_SANS_PROGRES_MIN * 60)
    expect(await geste(auDelai.e, auDelai.r.id)).toEqual({ arreter: false, reprendre: true, telecharger: false })
    expect(await accord(auDelai.e, auDelai.r.id)).toBe(true)
  })

  it('un paquet enregistré date le progrès : le délai repart de là, le geste redevient faux', async () => {
    const { e, r } = await orphelineDe(MASSE_SANS_PROGRES_MIN * 60)
    expect((await geste(e, r.id))?.reprendre).toBe(true)
    await poserEtat(e, r.id, (p) => ({ ...p, masse: p.masse === null ? null : { ...p.masse, progresLe: e.m.horloge.maintenant() } }))
    expect((await geste(e, r.id))?.reprendre).toBe(false)
  })

  it('arrêtée ou interrompue : vrai dans les 30 minutes de reprise, faux ensuite ; jamais pour une masse en attente ou exécutée', async () => {
    for (const code of ['masse_arretee', 'masse_interrompue']) {
      const e = demarrer(['architecte'], [P2])
      await serie(e, 150)
      const r = await proposer(e)
      expect((await geste(e, r.id))?.reprendre).toBe(false)
      e.m.horloge.avancer()
      const maintenant = e.m.horloge.maintenant()
      await poserEtat(e, r.id, (p) => ({ ...p, statut: 'echec', erreur: { code }, expireLe: new Date(Date.parse(maintenant) + 30 * 60_000).toISOString() }))
      expect(await geste(e, r.id)).toEqual({ arreter: false, reprendre: true, telecharger: false })
      e.m.horloge.avancer(30 * 60 - 1)
      expect((await geste(e, r.id))?.reprendre).toBe(true)
      e.m.horloge.avancer(1)
      expect((await geste(e, r.id))?.reprendre).toBe(false)
      expect(await accord(e, r.id)).toBe(false)
    }
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    e.m.horloge.avancer()
    await confirmer(e, r.id, r.jeton)
    expect(await geste(e, r.id)).toEqual({ arreter: false, reprendre: false, telecharger: false })
  })

  it('un échec d\'une autre cause n\'est pas reprenable', async () => {
    const e = demarrer(['architecte'], [P2])
    await serie(e, 3)
    const r = await proposer(e)
    e.m.horloge.avancer()
    await poserEtat(e, r.id, (p) => ({ ...p, statut: 'echec', erreur: { code: 'autre' } }))
    expect((await geste(e, r.id))?.reprendre).toBe(false)
  })
})
