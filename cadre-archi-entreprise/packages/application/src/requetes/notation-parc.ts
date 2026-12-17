import {
  bornesTranches, CleTriParc, comparerLignesParc, comparerParc, Criticite, err, LEGENDE_TAILLES, ok, optionsRetenue, rayonBulle,
  SensTri, trancheFin, type Application, type NotationApplication, type Result,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import { tous, type DepsRequete } from './commun.ts'
import { etatSeuils, notationDe, type DepsSeuilsNotation } from './notation.ts'
import type { CarteTime, Geste, MotifDifficulte, LigneParc, NotationParc, PointCarte, SignalEcran } from './notation-ecrans-sorties.ts'
import { signauxEcran } from './notation-signaux.ts'
import { assistantAxes, gesteAssistant, nombreEnAttente, type AssistantAxe } from './propositions-notation.ts'

// Notation du parc en tableau et carte TIME en bulles (UX-E10-F09, LLD docs/lld/UX-E10-F09.md). Lecture de l'index seulement.

export const permis = (u: Utilisateur, action: Action): boolean => u.roles.some((r) => (PERMISSIONS[action] as readonly string[]).includes(r))
/** Geste d'écriture : permis par le rôle (le use case revalide). */
export const geste = (u: Utilisateur, ...actions: Action[]): Geste => (actions.every((a) => permis(u, a)) ? { permis: true, raison: null } : { permis: false, raison: 'role' })
/** Fonction livrée par un lot suivant (N9-11) : désactivée, raison « à venir ». */
export const A_VENIR: Geste = { permis: false, raison: 'a_venir' }

type Notee = { app: Application; n: NotationApplication; signaux: SignalEcran[]; assistant: Record<'sante' | 'adequation', AssistantAxe | null> }

/** Applications du parc (N9-4) et leur notation, lues une fois. */
const lireParc = async (deps: DepsRequete & DepsSeuilsNotation): Promise<Notee[]> => {
  // Les technologies citées servent aussi aux signaux (« fin de support Java 11 dans 4 mois »).
  const [applications, initiatives, technologies, regles, etat] = await Promise.all([
    tous(deps.index, 'application'), tous(deps.index, 'initiative'), tous(deps.index, 'technologie'), tous(deps.index, 'regle'), etatSeuils(deps),
  ])
  const aujourdhui = deps.horloge.aujourdhui()
  return applications.filter((a) => a.statut !== 'decommissionnee')
    .map((app) => {
      const n = notationDe(app, initiatives, aujourdhui, etat.seuils, technologies, regles)
      return { app, n, signaux: signauxEcran(n, technologies, aujourdhui), assistant: assistantAxes(app, { technologies, aujourdhui, regles }) }
    })
}

const estPlacee = (n: NotationApplication): boolean => n.time.propose !== null

const ligne = ({ app, n, signaux, assistant }: Notee, modifiable: boolean): LigneParc => {
  const axe = (a: NotationApplication['sante'], ia: AssistantAxe | null): LigneParc['sante'] => ({
    retenue: a.retenue, mode: a.mode, motif: a.motif, proposee: a.proposition.note, options: modifiable ? optionsRetenue(a.proposition.note) : [], assistant: ia,
  })
  return {
    application: app.id,
    titre: app.titre,
    criticite: app.criticite,
    utilisateurs: n.nombreUtilisateurs?.valeur ?? null,
    sante: axe(n.sante, assistant.sante),
    adequation: axe(n.adequation, assistant.adequation),
    time: { propose: n.time.propose, decide: n.time.decide, ecart: n.time.ecart },
    marques: n.marques,
    prioriteRefonte: n.prioriteRefonte,
    revue: { statut: n.revue.statut, motifs: signaux },
    modifiable,
  }
}

/** Notation du parc (RG-VPC-01 à 04) : lignes triées côté serveur (N9-5), compteurs, options de saisie selon le rôle. Tout rôle reconnu. */
export const lireNotationParc =
  (deps: DepsRequete & DepsSeuilsNotation & { assistant?: { readonly actif: boolean } | undefined }) =>
  async (entree: { tri?: string | undefined; sens?: string | undefined } = {}): Promise<Result<NotationParc, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireNotationParc')
    if (!acces.ok) return acces
    const cle = entree.tri === undefined ? null : CleTriParc.safeParse(entree.tri)
    const sens = SensTri.safeParse(entree.sens ?? 'asc')
    if (cle?.success === false) return err({ code: 'validation', chemin: 'tri', detail: 'valeur_invalide' })
    if (!sens.success) return err({ code: 'validation', chemin: 'sens', detail: 'valeur_invalide' })
    const modifiable = permis(acces.valeur, 'retenirNotes') && permis(acces.valeur, 'renseignerCriteres') && permis(acces.valeur, 'mettreAJourApplication')
    const parc = await lireParc(deps)
    const lignes = parc.map((x) => ligne(x, modifiable))
    const triables = lignes.map((l) => ({
      ligne: l, application: l.application, criticite: l.criticite, utilisateurs: l.utilisateurs, sante: l.sante.retenue, adequation: l.adequation.retenue,
      time: l.time.propose ?? l.time.decide, priorite: l.prioriteRefonte, aRevoir: l.revue.statut === 'a_revoir',
    }))
    const triees = cle === null
      ? triables.toSorted((a, b) => comparerParc(a, b) || a.application.localeCompare(b.application))
      : triables.toSorted(comparerLignesParc(cle.data, sens.data))
    return ok({
      compteurs: {
        applications: parc.length,
        placees: parc.filter((x) => estPlacee(x.n)).length,
        // Sans aucune note retenue, quel que soit le TIME décidé (maquette 06, audit m3).
        sansNote: parc.filter((x) => x.n.sante.retenue === null && x.n.adequation.retenue === null).length,
        aRevoir: parc.filter((x) => x.n.revue.aRevoir).length,
        propositions: parc.reduce((t, x) => t + nombreEnAttente(x.app), 0),
      },
      tri: cle === null ? null : { cle: cle.data, sens: sens.data },
      lignes: triees.map((t) => t.ligne),
      gestes: {
        exporter: geste(acces.valeur, 'exporterNotationParc'),
        importer: geste(acces.valeur, 'previsualiserImportNotation', 'appliquerImportNotation'),
        assistant: gesteAssistant(acces.valeur, deps.assistant, 'demanderPropositionsNotation'),
        propositions: geste(acces.valeur, 'retenirPropositionsNotation', 'ecarterPropositionNotation'),
      },
    })
  }

const MAX_PRIORITES = 5
const MAX_DIFFICULTE = 8
const RANG_CRITICITE: Readonly<Record<string, number>> = { haute: 0, moyenne: 1, basse: 2 }

/** Motifs de difficulté d'une application (scan du 17 déc. : la carte TIME fait ressortir à côté les applications en difficulté). */
const motifsDifficulte = (criticite: string, n: NotationApplication, aujourdhui: string): MotifDifficulte[] => {
  const motifs: MotifDifficulte[] = []
  const fin = n.finDeSupport
  if (fin?.atteinte === true) motifs.push('fin_support_atteinte')
  else if (trancheFin(fin, aujourdhui) === 'proche') motifs.push('fin_support_proche')
  const time = n.time.decide ?? n.time.propose
  if (time === 'eliminate') motifs.push('eliminer')
  if (time === 'migrate' && criticite === 'haute') motifs.push('migrer_critique')
  if (n.prioriteRefonte === 'haute') motifs.push('refonte_haute')
  return motifs
}

/** Carte TIME en bulles (RG-VPC-05 à 10) : position par les notes retenues (N9-1), taille, tranches, marques, panneaux. Tout rôle reconnu. */
export const lireCarteTime =
  (deps: DepsRequete & DepsSeuilsNotation) =>
  async (entree: { domaine?: string | undefined; criticite?: string | undefined } = {}): Promise<Result<CarteTime, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireCarteTime')
    if (!acces.ok) return acces
    const criticite = entree.criticite === undefined || entree.criticite === '' ? null : Criticite.safeParse(entree.criticite)
    if (criticite?.success === false) return err({ code: 'validation', chemin: 'criticite', detail: 'valeur_invalide' })
    const domaine = entree.domaine === undefined || entree.domaine === '' ? null : entree.domaine
    const tout = (await lireParc(deps)).toSorted((a, b) => a.app.id.localeCompare(b.app.id))
    const parc = tout.filter((x) => (domaine === null || x.app.domaine === domaine) && (criticite === null || x.app.criticite === criticite.data))
    const aujourdhui = deps.horloge.aujourdhui()
    const rangs = new Map<string, number>()
    const points: PointCarte[] = []
    for (const { app, n } of parc) {
      const { sante, adequation } = { sante: n.sante.retenue, adequation: n.adequation.retenue }
      if (sante === null || adequation === null || n.time.propose === null) continue
      const case_ = `${String(sante)}:${String(adequation)}`
      const rang = rangs.get(case_) ?? 0
      rangs.set(case_, rang + 1)
      const utilisateurs = n.nombreUtilisateurs?.valeur ?? null
      points.push({
        application: app.id, titre: app.titre, criticite: app.criticite, sante, adequation, utilisateurs, rayon: rayonBulle(utilisateurs), rang,
        tranche: trancheFin(n.finDeSupport, aujourdhui),
        propose: n.time.propose, decide: n.time.decide, ecart: n.time.ecart, aRevoir: n.revue.aRevoir, marques: n.marques,
      })
    }
    const nonPlacees = parc.filter((x) => !estPlacee(x.n)).map(({ app, n, assistant }) => ({
      application: app.id, titre: app.titre, decide: n.time.decide,
      manques: (['sante', 'adequation'] as const).filter((axe) => n[axe].retenue === null).map((axe) => ({ axe, proposee: n[axe].proposition.note, assistant: assistant[axe]?.note ?? null })),
    }))
    const priorites = parc.flatMap(({ app, n }) => (n.prioriteRefonte === null || n.adequation.retenue === null ? [] : [{
      application: app.id, titre: app.titre, utilisateurs: n.nombreUtilisateurs?.valeur ?? null, adequation: n.adequation.retenue, priorite: n.prioriteRefonte, propose: n.time.propose,
    }])).toSorted((a, b) => comparerParc({ priorite: a.priorite, utilisateurs: a.utilisateurs }, { priorite: b.priorite, utilisateurs: b.utilisateurs }) || a.application.localeCompare(b.application))
    const aRevoir = parc.flatMap(({ app, signaux }) => (signaux[0] === undefined ? [] : [{ application: app.id, titre: app.titre, motif: signaux[0] }]))
    const enDifficulte = parc.flatMap(({ app, n }) => {
      const motifs = motifsDifficulte(app.criticite, n, aujourdhui)
      return motifs.length === 0 ? [] : [{ application: app.id, titre: app.titre, criticite: app.criticite, motifs }]
    }).toSorted((a, b) => b.motifs.length - a.motifs.length || (RANG_CRITICITE[a.criticite] ?? 3) - (RANG_CRITICITE[b.criticite] ?? 3) || a.application.localeCompare(b.application))
    const ecarts = parc.flatMap(({ app, n }) => (n.time.ecart && n.time.propose !== null && n.time.decide !== null
      ? [{ application: app.id, titre: app.titre, propose: n.time.propose, decide: n.time.decide, justification: n.time.justification }] : []))
    return ok({
      compteurs: { applications: parc.length, placees: points.length, nonPlacees: nonPlacees.length, ecarts: ecarts.length, aRevoir: aRevoir.length },
      points,
      priorites: priorites.slice(0, MAX_PRIORITES),
      nonPlacees,
      aRevoir,
      enDifficulte: enDifficulte.slice(0, MAX_DIFFICULTE),
      ecarts,
      legende: { tailles: LEGENDE_TAILLES.map((u) => ({ utilisateurs: u, rayon: rayonBulle(u) ?? 0 })), tranches: bornesTranches(aujourdhui) },
      filtres: {
        domaines: [...new Set(tout.flatMap((x) => (x.app.domaine === null ? [] : [x.app.domaine])))].toSorted((a, b) => a.localeCompare(b, 'fr')),
        domaine,
        criticite: criticite?.data ?? null,
      },
      gestes: { exporterPptx: geste(acces.valeur, 'exporterSlideTime'), noter: geste(acces.valeur, 'retenirNotes', 'renseignerCriteres') },
    })
  }
