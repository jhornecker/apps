import { err, ok, optionsArbitrage, type CodeParametre, type ContexteArbitrage, type Decision, type IniId, type NatureEcart, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { appeler, actif, type DepsAssistant } from './appel-assistant.ts'
import { charger, creer, inscriptionProchaineSeance, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

export type EntreeProposerArbitrage = {
  nature: NatureEcart
  /** Les deux initiatives en jeu : la dépendante (ou la première en conflit), puis la prérequise (ou la seconde). */
  initiatives: readonly [IniId, IniId]
  /** Écart en jours déjà calculé par l'alerte d'origine (dépendances, adhérences) ; absent : options sans durée. */
  ecartJours?: number | null | undefined
  portefeuille?: CodeParametre | null | undefined
  /** Décideur attendu ; absent : l'instance par défaut du type de décision. */
  decideur?: string | undefined
}

export type ResultatProposerArbitrage = {
  decision: Decision
  /** `redige` : le corps vient de l'assistant (brouillon à relire) ; `vide` : sans assistant ou en cas d'échec, le brouillon existe quand même. */
  corps: 'redige' | 'vide'
}

const SortieArbitrage = z.object({
  contexte: z.string().trim().min(1),
  analyse: z.string().trim().min(1),
  proposition: z.string().trim().min(1),
})

/** Corps d'un arbitrage rédigé : trois sections de titres fixes (écrits par le code, jamais par le modèle). */
const VERBES: Readonly<Record<string, string>> = { decaler: 'Décaler', avancer: 'Avancer', decouper: 'Découper', abandonner: 'Abandonner' }
/** Titre d'une option calculée, posé par le code (verbe et initiative) ; l'assistant ou l'architecte peut le reformuler. */
export const titreOptionCalculee = (code: string, initiative: string | null): string => (code === 'assumer' ? 'Assumer l\'écart' : `${VERBES[code] ?? code} ${initiative ?? ''}`.trim())

const corps = (s: z.infer<typeof SortieArbitrage>): string => `## Contexte\n${s.contexte}\n\n## Analyse des options\n${s.analyse}\n\n## Proposition\n${s.proposition}\n`

/**
 * « Proposer un arbitrage » depuis une alerte (correspondance non tenue, adhérence en conflit) : crée une décision `arbitrage` en
 * **brouillon**, avec les deux initiatives (liens `decide_pour`), l'écart et les **options calculées par le code**. L'assistant ne
 * rédige que le corps, en brouillon (`generePar: assistant`) ; sans assistant ou en échec, le corps est vide. Un humain complète
 * puis soumet : l'IA ne soumet jamais. Rien ne bloque : l'échec de l'assistant ne refuse pas la création.
 */
export const proposerArbitrage =
  (deps: DepsAssistant) =>
  async (entree: EntreeProposerArbitrage): Promise<Result<ResultatProposerArbitrage, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerArbitrage')
    if (!acces.ok) return acces
    return creerArbitrage(deps, acces.valeur.id, entree)
  }

/**
 * Création de l'arbitrage, **sans contrôle de rôle** : l'appelant l'a fait (`proposerArbitrage`, ou la qualification d'une adhérence en
 * conflit, L4-E03, dont le rôle est l'architecte ou le porteur d'une des deux initiatives). `inscrire` : la décision est inscrite à la
 * prochaine séance de son instance quand il y en a une (RG-ADH-04) ; sinon l'alerte `aucune_seance_prevue` se calcule à la lecture.
 */
export const creerArbitrage = async (
  deps: DepsAssistant & DepsEcriture,
  auteur: string,
  entree: EntreeProposerArbitrage,
  reglages: { inscrire?: boolean } = {},
): Promise<Result<ResultatProposerArbitrage, ErreurCommande>> => {
  const [a, b] = entree.initiatives
  if (a === b) return err(validation('initiatives', 'initiatives_identiques'))
  const premiere = await charger(deps.depot, a, 'initiative')
  if (!premiere.ok) return premiere
  const seconde = await charger(deps.depot, b, 'initiative')
  if (!seconde.ok) return seconde

  const ecartJours = entree.ecartJours === undefined || entree.ecartJours === null || entree.ecartJours < 1 ? null : Math.trunc(entree.ecartJours)
  const options = optionsArbitrage(
    entree.nature,
    [
      { id: premiere.valeur.id, statut: premiere.valeur.statut, nombreLots: premiere.valeur.lots.length },
      { id: seconde.valeur.id, statut: seconde.valeur.statut, nombreLots: seconde.valeur.lots.length },
    ],
    ecartJours,
  )
  // UX-E29 : les options calculées sont rangées dans `options` de la décision (effet structuré, origine `calcul`) ; `arbitrage.options` ne sert plus qu'à relire l'ancien format.
  const arbitrage: ContexteArbitrage = { nature: entree.nature, ecartJours, options: [] }
  const optionsStructurees = options.map((o, k) => ({
    id: `O${String(k + 1)}`, titre: titreOptionCalculee(o.code, o.initiative), resume: o.jours === null ? '' : `${String(o.jours)} jours à absorber`, recommandee: false, demande: null,
    effet: { code: o.code, initiative: o.initiative, jours: o.jours, trimestres: null }, accepte: '', origine: 'calcul' as const,
  }))

  // Faits posés par le code ; titres d'initiatives et corps sont des données non fiables, délimitées par l'adaptateur.
  let texte = ''
  let redige = false
  if (actif(deps)) {
    const faits = [
      `Nature de l'écart : ${entree.nature}`,
      `Écart (jours) : ${ecartJours === null ? 'inconnu' : String(ecartJours)}`,
      `Initiative ${premiere.valeur.id} : ${premiere.valeur.titre} (statut ${premiere.valeur.statut}, ${String(premiere.valeur.lots.length)} lot(s))`,
      `Initiative ${seconde.valeur.id} : ${seconde.valeur.titre} (statut ${seconde.valeur.statut}, ${String(seconde.valeur.lots.length)} lot(s))`,
      ...options.map((o) => {
        const initiative = o.initiative === null ? '' : ` ${o.initiative}`
        const jours = o.jours === null ? '' : ` ${String(o.jours)} jours`
        return `Option calculée : ${o.code}${initiative}${jours}`
      }),
    ]
    const r = await appeler(deps, auteur, { usage: 'rediger_arbitrage', objet: `${a}+${b}`, donnees: [{ nom: 'faits', contenu: faits.join('\n') }] }, SortieArbitrage)
    if (r.ok) {
      texte = corps(r.valeur.sortie)
      redige = true
    }
    // Assistant indisponible, quota atteint ou sortie invalide (jamais « réparée ») : le brouillon est créé quand même, corps vide.
  }

  const inscription = reglages.inscrire === true ? await inscriptionProchaineSeance(deps, { typeDecision: 'arbitrage', typeInstance: null, portefeuille: entree.portefeuille ?? null, liens: [] }) : []
  const ecrit = await creer(
    deps,
    'decision',
    (id) => ({
      id, type: 'decision', typeDecision: 'arbitrage', statut: 'brouillon', titre: `Arbitrage ${a} / ${b}`,
      decideur: entree.decideur?.trim() || 'Comité de portefeuille', portefeuille: entree.portefeuille ?? null, corps: texte, arbitrage, options: optionsStructurees, compteurOptions: optionsStructurees.length,
      liens: [...[a, b].map((cible) => ({ type: 'decide_pour', cible, bloquant: false, requisAvant: null })), ...inscription],
      generePar: redige ? 'assistant' : null, creeLe: deps.horloge.aujourdhui(), creePar: auteur,
    }),
    auteur,
  )
  return ecrit.ok ? ok({ decision: ecrit.valeur as Decision, corps: redige ? 'redige' : 'vide' }) : ecrit
}
