import type { ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, composerUseCases, DepotConversationsMemoire, ParametragePortefeuillesMemoire, type TourScripte } from '../src/index.ts'
import { initiative, jouer, PARAMETRAGE, type Env } from './chat-masse-outils.ts'
import { monde } from './outils.ts'

// UX-E13-L5 (n° 23) : plafond de P1 et confirmation d'une masse **depuis une source** (adaptateurs en mémoire, assistant factice scripté). Données fictives.

const COLONNES = JSON.stringify({ colonnes: [{ rang: 1, role: 'identifiant', champ: null }, { rang: 2, role: 'champ', champ: 'priorite' }] })
const appel: TourScripte = { appels: [{ nom: 'preparer_masse_source', entree: { source: { genre: 'texte_colle', message: 0 } } }] }

const demarrer = (extensions: readonly string[]): Env => {
  const m = monde(['architecte'], 'a.durand')
  const assistant = new AssistantFactice([COLONNES], true, [appel])
  const conversations = new DepotConversationsMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire(PARAMETRAGE)
  const deps = { ...m.deps, extensions, portefeuilles, ecrivainPortefeuilles: portefeuilles, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() }
  return { m, assistant, conversations, portefeuilles, diagnostics: [], cas: composerUseCases(deps as never), utilisateur: 'a.durand' } as unknown as Env
}

const tableau = (n: number, priorite = 'p1'): string => ['Mets à jour :', 'ID;Priorité', ...Array.from({ length: n }, (_, i) => `INI-${String(101 + i)};${priorite}`)].join('\n')
const serie = async (e: Env, n: number): Promise<void> => { for (let i = 0; i < n; i++) await e.m.poser(initiative(101 + i)) }

describe('plafond de P1 sur une source', () => {
  it('Budget actif et plafond dépassé : une alerte agrégée, non bloquante, la carte reste confirmable', async () => {
    const e = demarrer(['architecture', 'budget'])
    await serie(e, 12)
    const r = await jouer(e, tableau(12))
    const p = r.stocke?.propositions[0]
    expect(p?.masse?.origine.genre).toBe('source')
    expect(p?.masse?.alertes).toEqual([{ code: 'plafond_p1_depasse_masse', parametres: { portefeuille: 'digital', plafond: 10, nombre: 12, ajoutees: 12 } }])
    expect(p?.masse?.infos.map((i) => i.code)).toContain('alerte_non_bloquante')
    expect(p?.statut).toBe('en_attente')
    expect(p?.jeton).not.toBeNull()
  })

  it('plafond respecté, ou extension Budget inactive : aucune alerte', async () => {
    const e = demarrer(['architecture', 'budget'])
    await serie(e, 3)
    const r = await jouer(e, tableau(3))
    expect(r.stocke?.propositions[0]?.masse?.alertes).toEqual([])
    expect(r.stocke?.propositions[0]?.masse?.infos).toContainEqual({ code: 'plafond_p1_respecte_masse', parametres: { portefeuilles: 'digital' } })
    const s = demarrer(['architecture'])
    await serie(s, 12)
    const sans = await jouer(s, tableau(12))
    expect(sans.stocke?.propositions[0]?.masse?.alertes).toEqual([])
  })
})

describe('confirmerMasse d’une source : un « oui », les commandes existantes, la source tracée', () => {
  it('applique chaque ligne, une version par objet, avec le repère de la saisie et la source (jamais son texte)', async () => {
    const e = demarrer(['architecture'])
    await serie(e, 4)
    const r = await jouer(e, tableau(4, 'p2'))
    const p = r.stocke?.propositions[0]
    e.m.horloge.avancer()
    const fait = await e.cas.confirmerMasse({ conversation: r.id, proposition: 'PRO-1', jeton: p?.jeton ?? '' })
    expect(fait).toMatchObject({ ok: true, valeur: { statut: 'executee', jeton: null, erreur: null } })
    expect(fait.ok && fait.valeur.masse?.bilan).toMatchObject({ appliquees: 4, conflits: 0, echecs: 0, nonTentees: 0 })
    const versions = (await e.m.depot.versions('INI-101' as ObjetId)).filter((v) => v.note?.canal === 'assistant')
    expect(versions).toHaveLength(1)
    expect(versions[0]?.note?.saisie).toBe(`${r.id}.PRO-1`)
    expect(versions[0]?.note?.source).toMatchObject({ genre: 'texte_colle' })
    expect(JSON.stringify(versions[0]?.note)).not.toContain('Mets à jour')
  })

  it('une source de 120 lignes s’applique par paquets de 100, sans double application à la reprise', async () => {
    const e = demarrer(['architecture'])
    await serie(e, 120)
    const r = await jouer(e, tableau(120, 'p2'))
    const fait = await e.cas.confirmerMasse({ conversation: r.id, proposition: 'PRO-1', jeton: r.stocke?.propositions[0]?.jeton ?? '' })
    expect(fait.ok && fait.valeur.masse).toMatchObject({ traitees: 120, bilan: { appliquees: 120 } })
    const rejoue = await e.cas.confirmerMasse({ conversation: r.id, proposition: 'PRO-1', jeton: r.stocke?.propositions[0]?.jeton ?? '' })
    expect(rejoue.ok).toBe(false)
    expect((await e.m.depot.versions('INI-220' as ObjetId)).filter((v) => v.note?.canal === 'assistant')).toHaveLength(1)
  })
})
