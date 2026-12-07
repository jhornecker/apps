import { err, ok, Objet, origineDepuisRoadmaps, sansBudgetVide, sansCapaciteVide, sansDatesVides, sansNotationVide, validationDepuisStatut, wsjfDepuisAncienneEchelle, type Result } from '@cadre/domaine'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'

const DELIMITEUR = '---\n'

const sans = (o: object, omettre: (cle: string, valeur: unknown) => boolean): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([k, v]) => !omettre(k, v)))

/**
 * Champs facultatifs de l'exercice omis tant qu'ils sont vides (aucune migration) : `reprise` nulle (UX-E04-F10), `campagnes` vide, `portefeuilles` vide
 * d'une campagne (UX-E04-F11 : l'annuelle n'en porte jamais) et `cloture` nulle (UX-E04-F15). Décision : `campagne` et `ecart_atterrissage` de
 * `arbitrage_budgetaire` omis tant qu'ils sont nuls (F15 V15-5 : une décision d'avant reste identique).
 */
const entete = (objet: Objet): Record<string, unknown> => {
  // UX-E10-L1 : champs de notation (application) et dates de livraison (initiative, lot) omis tant que vides.
  const sansCorps = sansDatesVides(sansNotationVide(sans(objet, (k) => k === 'corps')))
  if (objet.type === 'decision') {
    if (objet.arbitrageBudgetaire === null) return sansCorps
    return { ...sansCorps, arbitrageBudgetaire: sans(objet.arbitrageBudgetaire, (k, v) => (k === 'campagne' || k === 'ecartAtterrissage') && v === null) }
  }
  if (objet.type !== 'exercice') return sansCorps
  const compact = sans(sansCorps, (k, v) => (k === 'reprise' && v === null) || (k === 'campagnes' && Array.isArray(v) && v.length === 0))
  if (objet.campagnes.length > 0) {
    compact['campagnes'] = objet.campagnes.map((c) => sans(c, (k, v) => (k === 'portefeuilles' && Array.isArray(v) && v.length === 0) || (k === 'cloture' && v === null)))
  }
  return compact
}

/** Texte du fichier : en-tête YAML (clés snake_case, ordre du schéma) puis corps markdown. */
export const serialiser = (objet: Objet): string => {
  const valide = Objet.parse(objet)
  const yaml = stringify(versSnakeCase(sansBudgetVide(sansCapaciteVide(entete(valide)))), { schema: 'core', lineWidth: 0 })
  return `${DELIMITEUR}${yaml}${DELIMITEUR}${valide.corps}`
}

/**
 * Lecture tolérante des fichiers d'avant le lot 4 : l'ancien champ `roadmaps` d'une initiative est retiré et, si `origine` est absent,
 * sa première valeur valide devient l'origine. Le fichier n'est pas réécrit ici : la commande de migration le fait, journalisée.
 */
/** Statuts d'ADR du MVP → statuts de décision (ADR projet « ID, statuts et séances »). */
const STATUT_DECISION_DU_MVP: Readonly<Record<string, string>> = { propose: 'soumise', accepte: 'acceptee', refuse: 'rejetee', remplace: 'remplacee', deprecie: 'depreciee' }
const statutDecision = (v: unknown): unknown => (typeof v === 'string' ? (STATUT_DECISION_DU_MVP[v] ?? v) : v)

/**
 * Lecture tolérante des fichiers d'avant L4-E07 : un `type: adr` est une décision de type `adr` (statuts et trace migrés), un
 * `type: revue` est une instance de type `revue_architecture` (l'ancien champ `instance` devient `organe`). Les ID sont conservés.
 */
export const decisionOuInstanceDuMvp = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] === 'adr') {
    const trace = Array.isArray(entete['trace'])
      ? entete['trace'].map((e: unknown) => (e !== null && typeof e === 'object' ? { ...(e as Record<string, unknown>), de: statutDecision((e as Record<string, unknown>)['de']), vers: statutDecision((e as Record<string, unknown>)['vers']) } : e))
      : entete['trace']
    return { ...entete, type: 'decision', typeDecision: entete['typeDecision'] ?? 'adr', statut: statutDecision(entete['statut']), ...(trace === undefined ? {} : { trace }) }
  }
  if (entete['type'] === 'revue') {
    const { instance, ...reste } = entete
    return { ...reste, type: 'instance', typeInstance: reste['typeInstance'] ?? 'revue_architecture', organe: reste['organe'] ?? instance ?? null }
  }
  return entete
}

/**
 * UX-E04-L9 (F16 Q1) : la cadence d'un portefeuille est retirée du modèle. Une clé `cadence` écrite par le lot L7 est **ignorée** à la lecture (aucune migration) ;
 * la prochaine écriture de l'exercice ne l'écrit plus.
 */
const sansCadence = (entete: Record<string, unknown>): Record<string, unknown> => {
  const portefeuilles = entete['portefeuilles']
  if (entete['type'] !== 'exercice' || !Array.isArray(portefeuilles)) return entete
  return { ...entete, portefeuilles: portefeuilles.map((p: unknown) => (p !== null && typeof p === 'object' && 'cadence' in p ? sans(p, (k) => k === 'cadence') : p)) }
}

/** `wsjf` d'une initiative d'avant l'échelle sur 5 (sans `effet_levier`), ou `null`. */
const wsjfAncien = (entete: Record<string, unknown>): Record<string, unknown> | null => {
  const wsjf = entete['wsjf']
  if (entete['type'] !== 'initiative' || wsjf === null || typeof wsjf !== 'object' || Array.isArray(wsjf) || 'effetLevier' in wsjf) return null
  return wsjf as Record<string, unknown>
}

/**
 * UX-E08-F01 (LLD V1-4) : un `wsjf` sans `effet_levier` est d'avant l'échelle sur 5 ; ses trois notes du coût du retard sont lues sur 5
 * (5 → 4, 8 → 5). Une version archivée reste lisible ; le fichier est réécrit par la migration (`valeur_sur_5`) ou par toute écriture
 * suivante. Une note hors de l'ancienne échelle est refusée par `analyser`, comme par la migration.
 */
const sansAncienneEchelle = (entete: Record<string, unknown>): Record<string, unknown> => {
  const ancien = wsjfAncien(entete)
  const surCinq = ancien === null ? null : wsjfDepuisAncienneEchelle(ancien)
  return surCinq === null ? entete : { ...entete, wsjf: surCinq }
}

const tolerer = (entete: Record<string, unknown>): Record<string, unknown> => {
  const courant = decisionOuInstanceDuMvp(entete)
  if (courant !== entete) return courant
  if (entete['type'] === 'exercice') return sansCadence(entete)
  if (entete['type'] !== 'initiative') return entete
  const surCinq = sansAncienneEchelle(entete)
  // L4-E10 : une initiative d'avant le cycle de validation en reçoit un d'après son étape d'instruction (la migration le journalise).
  const avecValidation = surCinq['validation'] === undefined && typeof surCinq['statut'] === 'string' ? { ...surCinq, validation: validationDepuisStatut(surCinq['statut']) } : surCinq
  if (!('roadmaps' in avecValidation)) return avecValidation
  const { roadmaps, ...reste } = avecValidation
  const origine = origineDepuisRoadmaps(roadmaps)
  return reste['origine'] === undefined && origine !== null ? { ...reste, origine } : reste
}

/** Lit un fichier : sépare l'en-tête et le corps, convertit la casse, valide par le schéma du domaine. */
export const analyser = (texte: string): Result<Objet, string> => {
  const normalise = texte.replaceAll('\r\n', '\n')
  if (!normalise.startsWith(DELIMITEUR)) return err('en-tête manquant')
  const fin = normalise.indexOf(`\n${DELIMITEUR}`, DELIMITEUR.length - 1)
  const finVide = normalise.startsWith(`${DELIMITEUR}${DELIMITEUR}`)
  if (fin === -1 && !finVide) return err('en-tête non fermé')
  const yaml = finVide ? '' : normalise.slice(DELIMITEUR.length, fin + 1)
  const corps = finVide ? normalise.slice(DELIMITEUR.length * 2) : normalise.slice(fin + 1 + DELIMITEUR.length)
  let entete: unknown
  try {
    entete = parse(yaml, { schema: 'core' })
  } catch (e) {
    return err(`YAML invalide : ${e instanceof Error ? e.message : String(e)}`)
  }
  if (entete === null || typeof entete !== 'object' || Array.isArray(entete)) return err('en-tête vide ou invalide')
  const camel = versCamelCase(entete) as Record<string, unknown>
  const ancien = wsjfAncien(camel)
  if (ancien !== null && wsjfDepuisAncienneEchelle(ancien) === null) return err('wsjf : note hors de l\'ancienne échelle (1, 2, 3, 5, 8)')
  const r = Objet.safeParse({ ...tolerer(camel), corps })
  if (!r.success) {
    const p = r.error.issues[0]
    return err(`${p?.path.join('.') ?? ''} : ${p?.message ?? 'invalide'}`)
  }
  return ok(r.data)
}
