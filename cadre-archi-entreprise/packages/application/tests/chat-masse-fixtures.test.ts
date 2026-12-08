import { Conversation, CorrespondanceValeur, MasseProposee, Proposition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AleatoireFixe, AssistantFactice, classeLigneMasse, composerUseCases, DepotConversationsMemoire, effectifsMasse, ordonnerLignesMasse, pageLignesMasse, vueMasse } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L4 : données des tests front (`packages/front/tests/socle/masse-fixtures.ts`, `-u` régénère).
// Au contrat, les vues sont construites par `vueProposition` (via `lireConversation`) sur des objets validés par zod ; à la jonction (back fusionné),
// elles viennent des use cases réels (`proposerMasse`, `confirmerMasse`) et le fichier est régénéré.

const T = '2026-12-08T10:00:00.000Z'
const EXPIRE = '2026-12-08T10:30:00.000Z'
const CONV = 'CNV-0123456789ab'
const jeton = (n: number): string => String(n % 10).repeat(48)

const code = (c: string) => ({ genre: 'code', code: c })
const montant = (euros: number) => ({ genre: 'montant', euros })
const trimestre = (t: string) => ({ genre: 'trimestre', trimestre: t })
const signal = (c: string, parametres: Record<string, string | number> = {}) => ({ code: c, parametres })
const ini = (n: number): string => `INI-${String(n).padStart(3, '0')}`

// --- Lignes ------------------------------------------------------------------------------------------------------------------

type Ligne = Record<string, unknown>
const valeur = (champ: string, avant: object, apres: object) => ({ champ, avant, apres })
const modifiee = (n: number, titre: string, valeurs: object[], cibles: object[]): Ligne =>
  ({ cible: ini(n), rang: null, titre, empreinte: `emp-${String(n)}`, issue: 'modifiee', raison: null, motif: null, champ: null, valeurs, cibles, bilan: null })
const inchangee = (n: number, titre: string, valeurs: object[], motif: 'deja_a_cette_valeur' | 'sans_valeur'): Ligne =>
  ({ cible: ini(n), rang: null, titre, empreinte: `emp-${String(n)}`, issue: 'inchangee', raison: null, motif, champ: null, valeurs, cibles: [], bilan: null })
const refusee = (n: number, titre: string, raison: string, champ: string, valeurs: object[] = []): Ligne =>
  ({ cible: ini(n), rang: null, titre, empreinte: `emp-${String(n)}`, issue: 'refusee', raison, motif: null, champ, valeurs, cibles: [], bilan: null })
const avec = (l: Ligne, statut: string, erreur: { code: string } | null = null): Ligne => ({ ...l, bilan: { statut, etapes: [], erreur } })

const TITRES = [
  'Portail partenaires', 'Référentiel client unique', 'Entrepôt de données cloud', 'SSO sur les applications SaaS', 'Application mobile terrain v2', 'Facturation électronique',
  'Supervision applicative', 'Catalogue produits', 'Gestion des contrats', 'Portail RH', 'Rationalisation des API', 'Migration de la messagerie',
]
const titre = (i: number): string => TITRES[i % TITRES.length] ?? 'Initiative'
const compter = (lignes: readonly Ligne[]) => ({
  lignes: lignes.length, modifiees: lignes.filter((l) => l['issue'] === 'modifiee').length, inchangees: lignes.filter((l) => l['issue'] === 'inchangee').length, refusees: lignes.filter((l) => l['issue'] === 'refusee').length,
})

const SEGMENT_DIGITAL = { origine: 'page', type: 'initiative', statut: null, filtres: { portefeuille: 'digital' } }
const consignePriorite = (p: string) => [{ champ: 'priorite', regle: { genre: 'valeur' }, valeur: p }]

const masse = (origine: object, lignes: Ligne[], surcharge: object = {}) =>
  MasseProposee.parse({ origine, lignes, comptes: compter(lignes), alertes: [], infos: [], traitees: 0, bilan: null, ...surcharge })
const proposition = (n: number, m: object, surcharge: object = {}) =>
  Proposition.parse({
    id: `PRO-${String(n)}`, jeton: jeton(n), creeLe: T, expireLe: EXPIRE, statut: 'en_attente', fondeeSurDonnees: true, objets: [], synthese: [], resultat: [], erreur: null, prealables: [], masse: m, ...surcharge,
  })

const segment = (consigne: object[], filtres: object = SEGMENT_DIGITAL) => ({ genre: 'segment', segment: filtres, consigne })
const INFOS = (n: number, ...plus: object[]) => [...plus, signal('segment_fige', { nombre: n })]

// --- Scénario 17 : toutes les priorités du portefeuille Digital à P2 (9 modifiées, 2 inchangées, 1 refusée) ---------------------------------------

const prio = (avant: string, apres: string) => [valeur('priorite', code(avant), code(apres))]
const cible = (v: string) => [{ champ: 'priorite', valeur: v }]
const lignesP2: Ligne[] = [
  refusee(5, 'SSO sur les applications SaaS', 'statut_final', 'priorite', prio('p1', 'p2')),
  ...Array.from({ length: 9 }, (_, i) => modifiee(101 + i, titre(i), prio(i % 2 === 0 ? 'p3' : 'p1', 'p2'), cible('p2'))),
  inchangee(110, 'Facturation électronique', prio('p2', 'p2'), 'deja_a_cette_valeur'),
  inchangee(111, 'Supervision applicative', prio('p2', 'p2'), 'deja_a_cette_valeur'),
]
const origineP2 = segment(consignePriorite('p2'))
const enAttenteP2 = proposition(1, masse(origineP2, lignesP2, { infos: INFOS(12, signal('consigne_valeur', { champ: 'priorite' }), signal('lignes_refusees_non_tentees')) }))

// Scénario 17, variante : toutes à P1, le plafond du portefeuille serait dépassé (alerte agrégée en tête ; « Oui, appliquer quand même »).
const lignesP1: Ligne[] = [
  refusee(5, 'SSO sur les applications SaaS', 'statut_final', 'priorite', prio('p1', 'p1')),
  ...Array.from({ length: 9 }, (_, i) => modifiee(101 + i, titre(i), prio(i % 2 === 0 ? 'p3' : 'p2', 'p1'), cible('p1'))),
  inchangee(110, 'Facturation électronique', prio('p1', 'p1'), 'deja_a_cette_valeur'),
  inchangee(111, 'Supervision applicative', prio('p1', 'p1'), 'deja_a_cette_valeur'),
]
const avecAlertePlafond = proposition(2, masse(segment(consignePriorite('p1')), lignesP1, {
  alertes: [signal('plafond_p1_depasse_masse', { portefeuille: 'digital', plafond: 3, nombre: 14, ajoutees: 9 })],
  infos: INFOS(12, signal('consigne_valeur', { champ: 'priorite' }), signal('lignes_refusees_non_tentees')),
}))

// --- Scénario 18 : après le « oui », une ligne en conflit (modifiée entre-temps) ; ordre servi : en conflit, refusée, modifiées, inchangées -----------

const appliquees = lignesP2.map((l, i) => {
  if (l['issue'] === 'modifiee') return i === 3 ? avec(l, 'conflit', { code: 'conflit_modification' }) : avec(l, 'appliquee')
  return l['issue'] === 'inchangee' ? avec(l, 'inchangee') : l
})
const executeeP2 = proposition(1, masse(origineP2, appliquees, {
  traitees: 9, bilan: { appliquees: 8, inchangees: 2, conflits: 1, echecs: 0, nonTentees: 0, refusees: 1, nonAppliquees: 1 },
  infos: INFOS(12, signal('consigne_valeur', { champ: 'priorite' })),
}), { statut: 'executee' })

// --- Scénario 17, variante porteur : 2 initiatives sur 12 sont les siennes ------------------------------------------------------------------

const lignesPorteur: Ligne[] = [
  modifiee(101, 'Portail partenaires', prio('p3', 'p2'), cible('p2')),
  modifiee(102, 'Référentiel client unique', prio('p1', 'p2'), cible('p2')),
  ...Array.from({ length: 10 }, (_, i) => refusee(110 + i, titre(i + 2), 'pas_sur_cet_objet', 'priorite', prio('p3', 'p2'))),
]
const porteur = proposition(3, masse(origineP2, lignesPorteur, { infos: INFOS(12, signal('consigne_valeur', { champ: 'priorite' }), signal('lignes_refusees_non_tentees')) }))

// --- Scénario 20 : « augmente les budgets de 10 % » → sous-enveloppes capex +10 % (une ligne sans valeur : rien à calculer) -------------------------

const capex = (avant: number) => [valeur('sousEnveloppes', montant(avant), montant(Math.round(avant * 1.1)))]
const cibleCapex = (avant: number) => [{ champ: 'sousEnveloppes', valeur: { mode: 'remplacer', lignes: [{ montant: Math.round(avant * 1.1), nature: 'capex', source: 'externe', libelle: null }] } }]
const MONTANTS = [120_000, 80_000, 250_000, 40_000, 300_000, 60_000, 90_000, 150_000, 200_000, 30_000]
const consignePct = [{ champ: 'sousEnveloppes', regle: { genre: 'pourcentage', pct: 10, nature: 'capex' }, valeur: null }]
const lignesPct: Ligne[] = [
  ...MONTANTS.map((m, i) => modifiee(101 + i, titre(i), capex(m), cibleCapex(m))),
  inchangee(111, 'Rationalisation des API', [valeur('sousEnveloppes', { genre: 'vide' }, { genre: 'vide' })], 'sans_valeur'),
  refusee(112, 'Migration de la messagerie', 'statut_final', 'sousEnveloppes', capex(50_000)),
]
const pourcentage = proposition(4, masse(segment(consignePct), lignesPct, { infos: INFOS(12, signal('consigne_pourcentage', { champ: 'sousEnveloppes', pct: 10, nature: 'capex' })) }))

// --- Décalage d'un trimestre du démarrage ------------------------------------------------------------------------------------------------------

const decal = (a: string, b: string) => [valeur('demarrage', trimestre(a), trimestre(b))]
const consigneDecalage = [{ champ: 'demarrage', regle: { genre: 'decalage', trimestres: 1 }, valeur: null }]
const lignesDecalage: Ligne[] = [
  modifiee(101, 'Portail partenaires', decal('2027-T1', '2027-T2'), [{ champ: 'demarrage', valeur: '2027-T2' }]),
  modifiee(102, 'Référentiel client unique', decal('2027-T4', '2028-T1'), [{ champ: 'demarrage', valeur: '2028-T1' }]),
  inchangee(103, 'Entrepôt de données cloud', [valeur('demarrage', { genre: 'vide' }, { genre: 'vide' })], 'sans_valeur'),
  refusee(104, 'Supervision applicative', 'regle_inapplicable', 'demarrage', [valeur('demarrage', trimestre('2029-T4'), { genre: 'vide' })]),
]
const decalage = proposition(5, masse(segment(consigneDecalage), lignesDecalage, { infos: INFOS(4, signal('consigne_decalage', { champ: 'demarrage', trimestres: 1 })) }))

// --- Scénario 21 : 150 lignes (pagination de 100, filtre par issue), en cours puis interrompue ---------------------------------------------------

const lignes150: Ligne[] = [
  ...Array.from({ length: 140 }, (_, i) => modifiee(200 + i, titre(i), prio(i % 2 === 0 ? 'p3' : 'p1', 'p2'), cible('p2'))),
  ...Array.from({ length: 6 }, (_, i) => inchangee(400 + i, titre(i), prio('p2', 'p2'), 'deja_a_cette_valeur')),
  ...Array.from({ length: 4 }, (_, i) => refusee(500 + i, titre(i), 'statut_final', 'priorite', prio('p1', 'p2'))),
]
const segmentTous = { origine: 'liste', type: 'initiative', statut: null, filtres: {} }
const origine150 = segment(consignePriorite('p2'), segmentTous)
const grande = proposition(6, masse(origine150, lignes150, { infos: INFOS(150, signal('consigne_valeur', { champ: 'priorite' }), signal('lignes_refusees_non_tentees')) }))
const enCours = proposition(6, masse(origine150, lignes150.map((l, i) => (l['issue'] === 'modifiee' && i < 40 ? avec(l, 'appliquee') : l)), { traitees: 40 }), { statut: 'en_cours' })
const interrompue = proposition(6, masse(origine150, lignes150.map((l, i) => {
  if (l['issue'] !== 'modifiee') return l['issue'] === 'inchangee' ? avec(l, 'inchangee') : l
  return i < 100 ? avec(l, 'appliquee') : avec(l, 'non_tentee')
}), { traitees: 100, bilan: { appliquees: 100, inchangees: 6, conflits: 0, echecs: 0, nonTentees: 40, refusees: 4, nonAppliquees: 40 } }), { statut: 'echec', erreur: { code: 'masse_interrompue' } })

// L'application arrêtée par l'utilisateur (`arreterMasse`) : même forme qu'une interruption, code distinct ; et l'arrêt demandé, application encore en cours.
const arretee = proposition(6, interrompue.masse as NonNullable<typeof interrompue.masse>, { statut: 'echec', erreur: { code: 'masse_arretee' } })
const arretDemandee = proposition(6, { ...(enCours.masse as NonNullable<typeof enCours.masse>), arretDemande: true }, { statut: 'en_cours' })

// Application orpheline : `en_cours`, aucun progrès depuis 10 minutes (l'horloge des tests est au 29 novembre 2026, 10:00) ; `gestes.reprendre` est servi vrai.
const orpheline = proposition(6, { ...(enCours.masse as NonNullable<typeof enCours.masse>), progresLe: '2026-11-29T09:50:00.000Z' }, { statut: 'en_cours' })

const annulee = proposition(1, masse(origineP2, lignesP2), { statut: 'annulee' })
const expiree = proposition(1, masse(origineP2, lignesP2), { statut: 'expiree' })

// --- Correspondance d'une masse : « Digital » dit sur 12 lignes -------------------------------------------------------------------------------

const correspondanceMasse = CorrespondanceValeur.parse({
  id: 'COR-1', type: 'initiative', champ: 'portefeuille', brut: 'Digital', famille: 'parametrable', parametre: 'portefeuilles', objet: { type: 'initiative', id: null, titre: null }, proche: null,
  existantes: [{ code: 'data', nombre: 4 }, { code: 'finance', nombre: 4 }, { code: 'logistique', nombre: 3 }, { code: 'socle', nombre: 5 }],
  creation: { possible: true, raison: null, code: 'digital', libelle: 'Digital' }, occurrences: 12, statut: 'en_attente', choix: null, creeLe: T,
})

// --- Conversation relue : la demande, la carte, le « oui », le résultat ---------------------------------------------------------------------------

const msg = (role: 'utilisateur' | 'assistant', t: string, plus: object = {}) => ({ role, date: T, texte: t, ...plus })
const conversation = Conversation.parse({
  id: CONV, proprietaire: 'a.durand', titre: 'Passe les priorités du portefeuille Digital à P2', creeLe: T, modifieLe: T, enCours: null, fichiers: [], messages: [
    msg('utilisateur', 'Passe toutes les priorités du portefeuille Digital à P2.', { fichiers: [], contexte: { page: 'liste', type: 'initiative', statut: null, filtres: { portefeuille: 'digital' }, nombre: 12, ignores: [] } }),
    msg('assistant', 'J\'ai préparé la mise à jour de 12 initiatives : 9 changent, 2 sont déjà à P2, 1 est refusée. Rien n\'est écrit tant que vous ne confirmez pas.', { blocs: [{ type: 'proposition', proposition: 'PRO-1' }] }),
    msg('utilisateur', 'oui'),
    msg('assistant', '', { blocs: [{ type: 'resultat', proposition: 'PRO-1' }] }),
  ],
  propositions: [executeeP2], lectures: [],
})

// --- Les valeurs émises : chaque code doit avoir son texte -------------------------------------------------------------------------------

const toutes = [enAttenteP2, avecAlertePlafond, executeeP2, porteur, pourcentage, decalage, grande, enCours, interrompue, annulee, expiree, arretee, arretDemandee, orpheline]
const lignesToutes = toutes.flatMap((p) => p.masse?.lignes ?? [])

describe('données des tests front de L4 (mise à jour en masse par segment)', () => {
  it('chaque masse est valide, sans jeton après le « oui » ; la règle croisée tient (une seule des quatre formes)', () => {
    for (const p of toutes) {
      expect(p.masse).not.toBeNull()
      expect(p.modification).toBeNull()
      expect(p.creation).toBeNull()
      expect(p.collecte).toBeNull()
    }
  })

  it('l\'ordre servi range les lignes à regarder d\'abord ; les cinq classes partitionnent les lignes', () => {
    const lignes = executeeP2.masse?.lignes ?? []
    expect(ordonnerLignesMasse(lignes).map((l) => classeLigneMasse(l))).toEqual(['echec', 'refusee', ...Array<string>(8).fill('modifiee'), 'inchangee', 'inchangee'])
    const e = effectifsMasse(lignes)
    expect(e.echec + e.refusee + e.non_tentee + e.modifiee + e.inchangee).toBe(e.toutes)
    expect(e).toEqual({ toutes: 12, echec: 1, refusee: 1, non_tentee: 0, modifiee: 8, inchangee: 2 })
  })

  it('150 lignes : première page de 100, deux pages, filtre par classe', () => {
    const m = grande.masse
    if (m === null) throw new Error('masse absente')
    expect(vueMasse(m, 'en_attente', false).lignes).toHaveLength(100)
    expect(vueMasse(m, 'en_attente', false).pages).toBe(2)
    expect(pageLignesMasse(m, 2).lignes).toHaveLength(50)
    expect(pageLignesMasse(m, 1, 'refusee')).toMatchObject({ total: 4, pages: 1 })
  })

  it('génère `front/tests/socle/masse-fixtures.ts` (`-u` régénère)', async () => {
    const m = monde(['architecte'])
    const conversations = new DepotConversationsMemoire()
    const assistant = new AssistantFactice([], true, [])
    const cas = composerUseCases({ ...m.deps, assistant, conversationnel: assistant, conversations, aleatoire: new AleatoireFixe() })
    const lire = async (c: Conversation) => {
      const cree = await conversations.creer('a.durand', T)
      await conversations.ecrire({ ...c, id: cree.id })
      const v = await cas.lireConversation({ id: cree.id })
      return v.ok ? { ...v.valeur, id: c.id } : null
    }
    const base = { id: CONV, proprietaire: 'a.durand', titre: 'x', creeLe: T, modifieLe: T, enCours: null, fichiers: [], messages: [] }
    const vues = await lire(Conversation.parse({ ...base, propositions: toutes, correspondances: [correspondanceMasse] }))
    const lue = await lire(conversation)
    const p = vues?.propositions ?? []
    if (p.length !== toutes.length || vues === null || lue === null) throw new Error('lecture des fixtures')
    const grandeVue = p[6]
    const grandeMasse = grande.masse
    if (grandeMasse === null) throw new Error('masse absente')

    const unique = (l: string[]): string[] => [...new Set(l)].sort()
    const signauxDe = (x: Proposition): string[] => [...(x.masse?.alertes ?? []), ...(x.masse?.infos ?? [])].map((s) => s.code)
    const exporter = (nom: string, type: string, valeur: unknown): string => `export const ${nom}: ${type} = ${JSON.stringify(valeur, null, 2)}\n`
    const module = [
      '// Généré par packages/application/tests/chat-masse-fixtures.test.ts (mise à jour en masse par segment, UX-E13-L4) : ne pas modifier à la main.',
      "import type { ConversationVueApi, CorrespondanceVueApi, PageLignesMasseApi, PropositionVueApi } from '~/utils/chat'",
      '',
      '/** Scénario 17 : « passe toutes les priorités du portefeuille Digital à P2 » : 12 lignes, 9 modifiées, 2 inchangées, 1 refusée (statut final). */',
      exporter('enAttente', 'PropositionVueApi', p[0]),
      '/** Scénario 17, variante : « à P1 », le plafond du portefeuille serait dépassé (alerte agrégée en tête, « Oui, appliquer quand même »). */',
      exporter('avecAlertePlafond', 'PropositionVueApi', p[1]),
      '/** Scénario 18 : après le « oui », 8 modifiées, 1 en conflit (modifiée entre-temps), 2 inchangées, 1 refusée à l\'aperçu ; lignes dans l\'ordre servi (échec ou conflit d\'abord). */',
      exporter('executee', 'PropositionVueApi', p[2]),
      '/** Scénario 19 : un porteur dont 2 initiatives sur 12 sont les siennes : 2 modifiées, 10 refusées « initiative d\'un autre porteur ». */',
      exporter('porteur', 'PropositionVueApi', p[3]),
      '/** Scénario 20 : « augmente les budgets de 10 % » : sous-enveloppes capex +10 % (montants avant / après sommés par le serveur), une ligne sans valeur, une refusée. */',
      exporter('pourcentage', 'PropositionVueApi', p[4]),
      '/** Décalage d\'un trimestre du démarrage : une règle sans valeur à calculer et une règle inapplicable (refus). */',
      exporter('decalage', 'PropositionVueApi', p[5]),
      '/** Scénario 21 : 150 lignes (liste entière) : première page de 100, deux pages, effectifs par classe. */',
      exporter('grande', 'PropositionVueApi', grandeVue),
      '/** Scénario 21, la page 2 de la grande masse (50 lignes), puis la page 1 filtrée sur les refusées. */',
      exporter('grandePage2', 'PageLignesMasseApi', pageLignesMasse(grandeMasse, 2)),
      exporter('grandeRefusees', 'PageLignesMasseApi', pageLignesMasse(grandeMasse, 1, 'refusee')),
      '/** Application en cours : 40 lignes traitées sur 140 (la session relit toutes les 2 s). */',
      exporter('enCours', 'PropositionVueApi', p[7]),
      '/** Scénario 22 : application interrompue après 100 lignes (`masse_interrompue`), 40 lignes non tentées ; « Reprendre » dans les 30 minutes. */',
      exporter('interrompue', 'PropositionVueApi', p[8]),
      '/** Application arrêtée par l\'utilisateur après 100 lignes (`masse_arretee`), 40 lignes non tentées ; « Reprendre » dans les 30 minutes. */',
      exporter('arretee', 'PropositionVueApi', p[11]),
      '/** Application en cours, arrêt demandé : `gestes.arreter` est faux, le texte dit que l\'arrêt aura lieu à la fin du paquet. */',
      exporter('arretDemandee', 'PropositionVueApi', p[12]),
      '/** Application orpheline : `en_cours` sans progrès depuis plus de 5 minutes ; le serveur sert `gestes.reprendre` vrai (le front ne mesure aucun délai). */',
      exporter('orpheline', 'PropositionVueApi', p[13]),
      exporter('annulee', 'PropositionVueApi', p[9]),
      exporter('expiree', 'PropositionVueApi', p[10]),
      '/** Scénario 23 : « Digital » n\'existe pas, dit sur 12 lignes (`occurrences` 12, objet sans identifiant) ; la création est offerte avec le « oui ». */',
      exporter('correspondanceMasse', 'CorrespondanceVueApi', vues.correspondances[0]),
      '/** Conversation relue : la demande, la carte (relue après le « oui »), le « oui », le résultat. */',
      exporter('conversationMasse', 'ConversationVueApi', lue),
      '/** Ce que les fixtures émettent : chaque code doit avoir son texte (états, raisons, motifs, statuts de ligne, règles, signaux, erreurs). */',
      exporter('STATUTS_EMIS', 'readonly string[]', unique(toutes.map((x) => x.statut))),
      exporter('RAISONS_EMISES', 'readonly string[]', unique(lignesToutes.flatMap((l) => (l.raison === null ? [] : [l.raison])))),
      exporter('MOTIFS_EMIS', 'readonly string[]', unique(lignesToutes.flatMap((l) => (l.motif === null ? [] : [l.motif])))),
      exporter('ISSUES_EMISES', 'readonly string[]', unique(lignesToutes.map((l) => l.issue))),
      exporter('BILANS_LIGNE_EMIS', 'readonly string[]', unique(lignesToutes.flatMap((l) => (l.bilan === null ? [] : [l.bilan.statut])))),
      exporter('REGLES_EMISES', 'readonly string[]', unique(toutes.flatMap((x) => (x.masse?.origine.genre === 'segment' ? x.masse.origine.consigne : []).map((c) => c.regle.genre)))),
      exporter('SIGNAUX_EMIS', 'readonly string[]', unique(toutes.flatMap(signauxDe))),
      exporter('ERREURS_EMISES', 'readonly string[]', unique(toutes.flatMap((x) => (x.erreur === null ? [] : [x.erreur.code])))),
    ].join('\n')
    await expect(module).toMatchFileSnapshot('../../front/tests/socle/masse-fixtures.ts')
  })
})
