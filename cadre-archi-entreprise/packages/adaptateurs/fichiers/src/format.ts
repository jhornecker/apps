import { err, ok, Objet, origineDepuisRoadmaps, sansDonneeMaitreVide, sansBudgetVide, sansCapaciteVide, sansDatesVides, sansIdeationVide, sansMepVide, sansNotationVide, sansRevuesVides, validationDepuisStatut, wsjfDepuisAncienneEchelle, type Result } from '@cadre/domaine'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { convertirCalendrierAncien } from './calendrier-ancien.ts'

const DELIMITEUR = '---\n'

const sans = (o: object, omettre: (cle: string, valeur: unknown) => boolean): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([k, v]) => !omettre(k, v)))

/**
 * Champs facultatifs de l'exercice omis tant qu'ils sont vides (aucune migration) : `reprise` nulle (UX-E04-F10), `campagnes` vide, `portefeuilles` vide
 * d'une campagne (UX-E04-F11 : l'annuelle n'en porte jamais) et `cloture` nulle (UX-E04-F15). Décision : `campagne` et `ecart_atterrissage` de
 * `arbitrage_budgetaire` omis tant qu'ils sont nuls (F15 V15-5 : une décision d'avant reste identique).
 */
/** UX-E29 : champs ajoutés au geste de décision, omis du fichier tant qu'ils sont vides (un fichier d'avant reste identique, aucune migration). */
const sansAssumee = (liens: unknown): unknown =>
  Array.isArray(liens) ? liens.map((l: unknown) => (l !== null && typeof l === 'object' && (l as { assumee?: unknown }).assumee === null ? sans(l, (k) => k === 'assumee') : l)) : liens

const sansVideGeste = (o: Record<string, unknown>, objet: Objet): Record<string, unknown> => {
  if (objet.type === 'decision') {
    const options = objet.options.map((opt) => sans(opt, (k, v) => (k === 'effet' && v === null) || (k === 'accepte' && v === '') || (k === 'origine' && v === 'personne')))
    const trace = objet.trace.map((e) => sans(e, (k, v) => k === 'pour' && v === null))
    const arbitrage = objet.arbitrage === null ? null : sans(objet.arbitrage, (k, v) => k === 'options' && Array.isArray(v) && v.length === 0)
    return { ...sans(o, (k, v) => (k === 'application' && v === null) || (k === 'criteres' && Array.isArray(v) && v.length === 0) || (k === 'compteurCriteres' && v === 0)), options, trace, arbitrage }
  }
  if (objet.type === 'instance') {
    const compact = sans(o, (k, v) => ((k === 'demarreeLe' || k === 'animateur') && v === null) || ((k === 'presents' || k === 'excuses') && Array.isArray(v) && v.length === 0))
    // UX-E37 : `release` d'une action de séance, omis tant que nul.
    if (Array.isArray(compact['actions'])) compact['actions'] = compact['actions'].map((a: unknown) => (a !== null && typeof a === 'object' ? sans(a, (k, v) => k === 'release' && v === null) : a))
    return compact
  }
  if (objet.type === 'initiative') {
    const lots = Array.isArray(o['lots']) ? o['lots'].map((l: unknown) => (l !== null && typeof l === 'object' ? { ...l, liens: sansAssumee((l as { liens?: unknown }).liens) } : l)) : o['lots']
    return { ...o, liens: sansAssumee(o['liens']), lots }
  }
  return o
}

const enteteDeBase = (objet: Objet): Record<string, unknown> => {
  // UX-E10-L1 : champs de notation (application) et dates de livraison (initiative, lot) omis tant que vides.
  const sansCorps = sansDonneeMaitreVide(sansIdeationVide(sansRevuesVides(sansMepVide(sansDatesVides(sansNotationVide(sans(objet, (k) => k === 'corps')))))))
  // LLD enjeux-okr : `echeance` d'un gap omise tant qu'elle est nulle, `resultats_cles` d'un enjeu tant qu'il est vide (aucune migration).
  if (objet.type === 'initiative') return { ...sansCorps, valeur: sans(objet.valeur, (k, v) => k === 'cout' && v === null) }
  if (objet.type === 'gap') return sans(sansCorps, (k, v) => k === 'echeance' && v === null)
  if (objet.type === 'enjeu') {
    // UX-E42 : `depreciation` omise tant qu'elle est nulle, sur l'enjeu et sur chaque résultat clé, et `statut: actif` d'un résultat clé (défaut, UX-E42-F06) :
    // un fichier d'avant se réécrit à l'identique.
    const compact = sans(sansCorps, (k, v) => (k === 'resultatsCles' && Array.isArray(v) && v.length === 0) || (k === 'depreciation' && v === null))
    if (objet.resultatsCles.length > 0) compact['resultatsCles'] = objet.resultatsCles.map((r) => sans(r, (k, v) => (k === 'depreciation' && v === null) || (k === 'statut' && v === 'actif')))
    return compact
  }
  if (objet.type === 'decision') {
    if (objet.arbitrageBudgetaire === null) return sansCorps
    return { ...sansCorps, arbitrageBudgetaire: sans(objet.arbitrageBudgetaire, (k, v) => (k === 'campagne' || k === 'ecartAtterrissage') && v === null) }
  }
  if (objet.type !== 'exercice') return sansCorps
  // UX-E04-F21 : `ventilation` fausse et `enveloppe_lignes` vides (exercice et lignes de `portefeuilles`) sont omises du fichier (aucune migration).
  const compact = sans(sansCorps, (k, v) => (k === 'reprise' && v === null) || (k === 'campagnes' && Array.isArray(v) && v.length === 0) || (k === 'ventilation' && v === false) || (k === 'tjmFige' && v === null) || (k === 'enveloppeLignes' && Array.isArray(v) && v.length === 0))
  if (objet.portefeuilles.some((p) => p.enveloppeLignes.length === 0)) {
    compact['portefeuilles'] = objet.portefeuilles.map((p) => sans(p, (k, v) => k === 'enveloppeLignes' && Array.isArray(v) && v.length === 0))
  }
  if (objet.campagnes.length > 0) {
    compact['campagnes'] = objet.campagnes.map((c) => sans(c, (k, v) => (k === 'portefeuilles' && Array.isArray(v) && v.length === 0) || (k === 'cloture' && v === null)))
  }
  return compact
}

const entete = (objet: Objet): Record<string, unknown> => sansVideGeste(enteteDeBase(objet), objet)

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
 * la prochaine écriture de l'exercice ne l'écrit plus. Même chose pour `capacite_etp` (LLD exercice-budgetaire § 2.2 : la capacité vient des équipes) ; l'étape
 * de migration `capacite_equipes` la reprend en équipe par défaut quand le portefeuille n'a aucune équipe.
 */
const sansCadence = (entete: Record<string, unknown>): Record<string, unknown> => {
  const portefeuilles = entete['portefeuilles']
  if (entete['type'] !== 'exercice' || !Array.isArray(portefeuilles)) return entete
  return { ...entete, portefeuilles: portefeuilles.map((p: unknown) => (p !== null && typeof p === 'object' && ('cadence' in p || 'capaciteEtp' in p) ? sans(p, (k) => k === 'cadence' || k === 'capaciteEtp') : p)) }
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

/** Initiative d'un lot (`INI-009-L1` → `INI-009`) ou initiative elle-même. */
const initiativeDeSource = (source: unknown): string | null => (typeof source === 'string' ? (/^(INI-\d{3,})(?:-L\d+)?$/.exec(source)?.[1] ?? null) : null)

/**
 * Suppression de la notion de dérogation (lot « suppression des dérogations ») : une décision d'avant la lecture est lue au modèle courant.
 * Type `derogation` → `arbitrage` ; lien `deroge` → `decide_pour` (initiative de la source, sans doublon) ; `agit_sur` d'action `deroge`
 * retiré (la règle se lit dans la NC) ; option d'arbitrage `deroger` → `assumer`. Aucune requalification de dépendance ici : elle est
 * faite par la migration (`sans_derogation`), l'API doit tourner sur un référentiel migré.
 */
export const sansDerogation = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'decision') return entete
  const liens = Array.isArray(entete['liens']) ? (entete['liens'] as unknown[]) : []
  const estLien = (l: unknown, type: string): l is Record<string, unknown> => l !== null && typeof l === 'object' && (l as Record<string, unknown>)['type'] === type
  const options = (entete['arbitrage'] as { options?: unknown } | null | undefined)?.options
  const aOptionAncienne = Array.isArray(options) && options.some((o: unknown) => o !== null && typeof o === 'object' && (o as Record<string, unknown>)['code'] === 'deroger')
  const aLienAncien = liens.some((l) => estLien(l, 'deroge') || (estLien(l, 'agit_sur') && l['action'] === 'deroge'))
  if (entete['typeDecision'] !== 'derogation' && !aOptionAncienne && !aLienAncien) return entete
  const deja = new Set(liens.filter((l) => estLien(l, 'decide_pour')).map((l) => (l as Record<string, unknown>)['cible']))
  const nouveaux: unknown[] = []
  const convertis = liens.flatMap((l) => {
    if (estLien(l, 'agit_sur') && l['action'] === 'deroge') return []
    if (!estLien(l, 'deroge')) return [l]
    const ini = initiativeDeSource(l['cible'])
    if (ini !== null && !deja.has(ini)) {
      deja.add(ini)
      nouveaux.push({ type: 'decide_pour', cible: ini, bloquant: false, requisAvant: null })
    }
    return []
  })
  const arbitrage = aOptionAncienne
    ? { ...(entete['arbitrage'] as Record<string, unknown>), options: (options as Record<string, unknown>[]).map((o) => (o['code'] === 'deroger' ? { ...o, code: 'assumer' } : o)) }
    : entete['arbitrage']
  return { ...entete, typeDecision: entete['typeDecision'] === 'derogation' ? 'arbitrage' : entete['typeDecision'], liens: [...convertis, ...nouveaux], ...(arbitrage === undefined ? {} : { arbitrage }) }
}

/**
 * UX-E34 (LLD tjm-parametrage § 6) : le TJ interne de l'exercice (`tj_interne`) et le TJ par portefeuille (`portefeuilles[].tj`) sont retirés du modèle. Un fichier non
 * migré (ou une version archivée) qui porte encore l'une de ces clés est lu avec une photo figée (`tjm_fige`, raison `conversion`, `le` = date de dernière modification) :
 * les mêmes TJ s'appliquent, aucun chiffre ne change. Une photo déjà présente est gardée. La prochaine écriture n'écrit plus les anciennes clés ; l'étape de migration
 * `tjm_parametrage` convertit le fichier et le Paramétrage.
 */
const tjmFigeDepuisAnciennesCles = (entete: Record<string, unknown>): Record<string, unknown> => {
  const portefeuilles = Array.isArray(entete['portefeuilles']) ? (entete['portefeuilles'] as unknown[]) : []
  const lignes = portefeuilles.filter((p): p is Record<string, unknown> => p !== null && typeof p === 'object' && !Array.isArray(p))
  const aTj = lignes.some((p) => 'tj' in p)
  if (!('tjInterne' in entete) && !aTj) return entete
  const { tjInterne, ...reste } = entete
  const nettoye = { ...reste, portefeuilles: portefeuilles.map((p: unknown) => (p !== null && typeof p === 'object' && !Array.isArray(p) && 'tj' in p ? sans(p, (k) => k === 'tj') : p)) }
  const modifieLe = entete['modifieLe']
  if (entete['tjmFige'] !== undefined && entete['tjmFige'] !== null) return nettoye
  if (typeof modifieLe !== 'string') return nettoye
  const surcharges = Object.fromEntries(lignes.flatMap((p) => (typeof p['portefeuille'] === 'string' && typeof p['tj'] === 'number' ? [[p['portefeuille'], { interne: p['tj'], externe: null }]] : [])))
  return { ...nettoye, tjmFige: { global: { interne: typeof tjInterne === 'number' ? tjInterne : 700, externe: null }, portefeuilles: surcharges, equipes: {}, le: `${modifieLe}T00:00:00.000Z`, raison: 'conversion' } }
}

/**
 * UX-E39 (LLD demandes-budgetaires § 4) : la rallonge (UX-E36) devient un cas de la demande budgétaire. Une décision d'avant (clé `rallonge`, effet d'option `rallonge`) est lue
 * au modèle courant : bloc `demandeBudgetaire` (motif `rallonge`, hausse, exercice à saisir), effet `accorder`, montant accordé = celui de l'option retenue quand la décision est
 * acceptée. L'exercice n'est pas deviné ici : l'étape de migration `demandes_budgetaires` le pose (ou le journalise « à saisir »).
 */
export const demandeDepuisRallonge = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'decision') return entete
  const options = Array.isArray(entete['options']) ? (entete['options'] as unknown[]) : []
  const effetDe = (o: unknown): Record<string, unknown> | null => (o !== null && typeof o === 'object' && !Array.isArray(o) && typeof (o as Record<string, unknown>)['effet'] === 'object' ? ((o as Record<string, unknown>)['effet'] as Record<string, unknown> | null) : null)
  const aOptionAncienne = options.some((o) => effetDe(o)?.['code'] === 'rallonge')
  const r = entete['rallonge']
  const aBloc = r !== null && r !== undefined && typeof r === 'object' && !Array.isArray(r)
  if (!aBloc && !aOptionAncienne && !('rallonge' in entete)) return entete
  const reste = Object.fromEntries(Object.entries(entete).filter(([cle]) => cle !== 'rallonge'))
  const nouvelles = options.map((o) => (effetDe(o)?.['code'] === 'rallonge' ? { ...(o as Record<string, unknown>), effet: { ...effetDe(o), code: 'accorder' } } : o))
  if (!aBloc) return { ...reste, ...(options.length > 0 ? { options: nouvelles } : {}) }
  const b = r as Record<string, unknown>
  const retenue = options.find((o) => o !== null && typeof o === 'object' && (o as Record<string, unknown>)['id'] === entete['optionRetenue'])
  const accordee = entete['statut'] === 'acceptee' && effetDe(retenue)?.['code'] === 'rallonge'
  const demande = {
    motif: 'rallonge', sens: 'hausse', initiative: b['initiative'], exercice: null, montant: b['montant'], capex: b['capex'], opex: b['opex'], justification: b['justification'],
    situation: { budget: b['budget'], atterrissage: b['atterrissage'], ecart: b['ecart'] }, demandeLe: b['demandeLe'], demandePar: b['demandePar'],
    accorde: accordee ? { montant: b['montant'], capex: b['capex'], opex: b['opex'] } : null,
  }
  return { ...reste, ...(options.length > 0 ? { options: nouvelles } : {}), demandeBudgetaire: demande }
}

/** Motif posé par la conversion d'un ancien enjeu abandonné (UX-E42, étape `depreciation_enjeux`). */
export const MOTIF_ABANDON_CONVERTI = 'Abandonné avant le 18 décembre 2026'

/**
 * UX-E42 : `abandonne` n'est plus un statut d'enjeu. Un ancien enjeu abandonné se lit déprécié, rétabli en validé (date et auteur de sa dernière
 * modification, motif fixe), ses résultats clés actifs emportés avec lui (`deprecieEnStatut` en fait ensuite le statut, UX-E42-F06). Le fichier est réécrit par la migration ou par toute écriture suivante.
 */
export const depreciationDepuisAbandon = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'enjeu' || entete['statut'] !== 'abandonne') return entete
  const d = { le: entete['modifieLe'], par: entete['modifiePar'], motif: MOTIF_ABANDON_CONVERTI, cascade: null }
  const krs = Array.isArray(entete['resultatsCles']) ? entete['resultatsCles'] : []
  return {
    ...entete,
    statut: 'valide',
    depreciation: d,
    resultatsCles: krs.map((r: unknown) => (r !== null && typeof r === 'object' && !('depreciation' in r && (r as { depreciation: unknown }).depreciation != null) ? { ...r, depreciation: { ...d, cascade: entete['id'] } } : r)),
  }
}

const estUnObjet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)

/**
 * UX-E42-F06 (LLD depreciation § 9.4) : « déprécié » est un statut. Un fichier d'avant (dépréciation tenue dans un champ à côté du statut) se lit
 * `statut: deprecie`, `depreciation.avant` = l'ancien statut ; un résultat clé qui porte une dépréciation se lit `statut: deprecie`. Un fichier déjà
 * au modèle courant est rendu tel quel. Rejouée par l'étape `deprecie_statut`, qui réécrit le fichier.
 */
export const deprecieEnStatut = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] !== 'enjeu') return entete
  const d = entete['depreciation']
  const statut = entete['statut']
  const enjeu = estUnObjet(d) && (statut === 'propose' || statut === 'valide') ? { ...entete, statut: 'deprecie', depreciation: { ...d, avant: statut } } : entete
  if (!Array.isArray(enjeu['resultatsCles'])) return enjeu
  const krs: unknown[] = enjeu['resultatsCles']
  if (!krs.some((r) => estUnObjet(r) && estUnObjet(r['depreciation']) && r['statut'] !== 'deprecie')) return enjeu
  return { ...enjeu, resultatsCles: krs.map((r) => (estUnObjet(r) && estUnObjet(r['depreciation']) ? { ...r, statut: 'deprecie' } : r)) }
}

const tolerer = (entete: Record<string, unknown>, avecCout = false): Record<string, unknown> => {
  if (entete['type'] === 'enjeu') return deprecieEnStatut(depreciationDepuisAbandon(entete))
  const courant = decisionOuInstanceDuMvp(entete)
  // Un ADR du MVP peut porter un `agit_sur` d'action `deroge` : il passe aussi par la suppression de la dérogation.
  if (courant !== entete) return courant['type'] === 'decision' ? demandeDepuisRallonge(sansDerogation(courant)) : courant
  if (entete['type'] === 'decision') return demandeDepuisRallonge(sansDerogation(entete))
  if (entete['type'] === 'exercice') return sansCadence(tjmFigeDepuisAnciennesCles(entete))
  if (entete['type'] !== 'initiative') return entete
  // UX-E20 : `echeance`, `taille`, `charge_jh` et `accompagnement_pct` de l'initiative sont retirés, le coût de valeur est repris dans le budget (migration `calendrier_initiative`).
  const surCinq = sansAncienneEchelle(convertirCalendrierAncien(entete, avecCout).entete)
  // L4-E10 : une initiative d'avant le cycle de validation en reçoit un d'après son étape d'instruction (la migration le journalise).
  const avecValidation = surCinq['validation'] === undefined && typeof surCinq['statut'] === 'string' ? { ...surCinq, validation: validationDepuisStatut(surCinq['statut']) } : surCinq
  if (!('roadmaps' in avecValidation)) return avecValidation
  const { roadmaps, ...reste } = avecValidation
  const origine = origineDepuisRoadmaps(roadmaps)
  return reste['origine'] === undefined && origine !== null ? { ...reste, origine } : reste
}

/** Lit un fichier : sépare l'en-tête et le corps, convertit la casse, valide par le schéma du domaine. */
/** `avecCout` : la migration `calendrier_initiative` reprend aussi `valeur.cout` dans le budget (la lecture courante le laisse, le schéma l'accepte encore). */
export const analyser = (texte: string, avecCout = false): Result<Objet, string> => {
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
  const r = Objet.safeParse({ ...tolerer(camel, avecCout), corps })
  if (!r.success) {
    const p = r.error.issues[0]
    return err(`${p?.path.join('.') ?? ''} : ${p?.message ?? 'invalide'}`)
  }
  return ok(r.data)
}
