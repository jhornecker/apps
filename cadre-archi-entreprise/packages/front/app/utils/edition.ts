import type { TypeObjet } from '~/composables/useI18nStatut'
import type { ChampForm } from '~/utils/actions'
import type { ObjetApi } from '~/utils/fiches/types'
import { encoderPersonne, decoderPersonne } from '~/utils/personnes'
import { PRIORITES } from '~/utils/priorisation'

/**
 * Formulaire de modification des fiches. Le serveur dit **quels champs** sont modifiables pour cet utilisateur et cet état
 * (`modifiable` dans la fiche, issu de la liste blanche du domaine) ; ce module dit **comment les saisir** (widget, options).
 * Un champ modifiable sans descripteur n'est pas affiché ; un descripteur absent de `modifiable` non plus.
 */
export type ChampEdition = ChampForm & {
  /** Vidé, le champ passe à `null` (champ facultatif). Sans cela, vide = erreur « requis ». */
  nullable?: boolean
  /** Vidé, le champ envoie `''` (et non `null`) : texte obligatoire côté schéma mais qui peut être vide (la description). */
  videEnChaine?: boolean
  /** Champ du serveur dont ce descripteur dépend (`valeur` pour `valeur.cout.build`). Défaut : la clé. */
  racine?: string
  /** `choix` dont les options viennent du paramétrage (portefeuilles ou origines) et non d'une liste figée. */
  parametre?: 'portefeuilles' | 'origines'
}

const texte = (cle: string, requis = false): ChampEdition => (requis ? { cle, kind: 'texte', requis: true } : { cle, kind: 'texte', nullable: true })
const personne = (cle: string): ChampEdition => ({ cle, kind: 'personne', nullable: true })
const long = (cle: string, requis = false): ChampEdition => (requis ? { cle, kind: 'long', requis: true } : { cle, kind: 'long', nullable: true })
const nombre = (cle: string, requis = false): ChampEdition => (requis ? { cle, kind: 'nombre', requis: true } : { cle, kind: 'nombre', nullable: true })
const date = (cle: string, requis = false): ChampEdition => (requis ? { cle, kind: 'date', requis: true } : { cle, kind: 'date', nullable: true })
const liste = (cle: string): ChampEdition => ({ cle, kind: 'liste' })
const choix = (cle: string, espace: string, options: readonly string[], requis = true): ChampEdition =>
  requis ? { cle, kind: 'choix', espace, options, requis: true } : { cle, kind: 'choix', espace, options, nullable: true }
const parametre = (cle: string, source: 'portefeuilles' | 'origines'): ChampEdition => ({ cle, kind: 'choix', espace: cle, nullable: true, parametre: source })
const sous = (cle: string, c: ChampEdition): ChampEdition => ({ ...c, cle, racine: 'valeur' })

const TAGS = liste('tags')
const CORPS: ChampEdition = { ...long('corps'), nullable: false, videEnChaine: true }

/** Descripteurs par type, dans l'ordre d'affichage. */
export const CHAMPS_EDITION: Readonly<Record<TypeObjet, readonly ChampEdition[]>> = {
  initiative: [
    texte('titre', true), choix('categorie', 'categorie', ['nouveau_produit', 'evolution', 'remplacement', 'tactique']), texte('sponsor'), personne('porteur'),
    { ...texte('echeance'), exemple: '2027-T3' }, parametre('portefeuille', 'portefeuilles'), parametre('origine', 'origines'),
    { ...texte('dateSouhaitee'), exemple: '2027-T3' }, nombre('dureeTrimestres'),
    // Extension Capacité (L5-E01) : le serveur ne les annonce modifiables que si elle est active.
    choix('taille', 'taille', ['XS', 'S', 'M', 'L', 'XL'], false), nombre('chargeJh'), choix('confiance', 'confiance', ['faible', 'moyenne', 'haute'], false), nombre('accompagnementPct'),
    TAGS,
    sous('valeur.valeurAttendue', long('valeur.valeurAttendue')), sous('valeur.horizonMois', nombre('valeur.horizonMois')),
    sous('valeur.cout.build', nombre('valeur.cout.build')), sous('valeur.cout.runAnnuel', nombre('valeur.cout.runAnnuel')),
    { ...sous('valeur.cout.devise', texte('valeur.cout.devise')), exemple: 'EUR' },
    CORPS,
  ],
  decision: [texte('titre', true), texte('decideur', true), choix('typeInstance', 'type_instance', ['comite_portefeuille', 'comite_dsi', 'revue_architecture'], false), parametre('portefeuille', 'portefeuilles'), TAGS, CORPS],
  gap: [texte('titre', true), choix('priorite', 'priorite', ['basse', 'moyenne', 'haute']), long('etatActuel', true), long('etatCible', true), TAGS, CORPS],
  enjeu: [texte('titre', true), choix('origine', 'origine_enjeu', ['sdsi', 'initiative']), personne('porteur'), nombre('horizon'), TAGS, CORPS],
  capacite: [
    texte('titre', true), personne('responsableMetier'), nombre('maturiteActuelle'), nombre('maturiteCible'),
    choix('criticite', 'criticite', ['basse', 'moyenne', 'haute'], false), TAGS, CORPS,
  ],
  nc: [
    texte('titre', true), choix('gravite', 'gravite', ['mineure', 'moyenne', 'majeure']), choix('source', 'source', ['instruction', 'audit']),
    personne('responsable'), date('echeance'), TAGS, CORPS,
  ],
  instance: [
    texte('titre', true), choix('typeInstance', 'type_instance', ['comite_portefeuille', 'comite_dsi', 'revue_architecture', 'comite_mep']), choix('organe', 'instance', ['design_authority', 'comite_architecture', 'revue_technique'], false),
    parametre('portefeuille', 'portefeuilles'), date('date', true),
    nombre('dureeMin', true), liste('membres'), TAGS, CORPS,
  ],
  exercice: [texte('titre', true), TAGS, CORPS],
  technologie: [],
  evaluation: [],
  regle: [
    texte('titre', true), choix('niveau', 'niveau', ['principe', 'urbanisme', 'standard_technique']), choix('force', 'force', ['obligatoire', 'recommandee']),
    choix('verification', 'verification', ['code', 'flux', 'entretien']), long('critere', true), liste('applicabilite'), texte('source'), CORPS,
  ],
  application: [
    texte('titre', true), texte('domaine'), texte('responsableMetier'), texte('responsableIt'),
    choix('nature', 'nature_application', ['developpement', 'progiciel', 'saas']), texte('editeur'), texte('version'), liste('stack'),
    choix('hebergement', 'hebergement', ['on_premise', 'cloud', 'saas']), nombre('finSupport'),
    choix('time', 'time', ['tolerate', 'invest', 'migrate', 'eliminate'], false), long('timeJustification'),
    choix('criticite', 'criticite', ['basse', 'moyenne', 'haute']), nombre('adequationFonctionnelle'), nombre('santeTechnique'), CORPS,
  ],
}

export const racineDe = (c: ChampEdition): string => c.racine ?? c.cle

/** Champs à afficher en saisie : décrits **et** annoncés modifiables par le serveur, dans l'ordre des descripteurs. */
export const champsEnEdition = (type: TypeObjet, modifiable: readonly string[]): readonly ChampEdition[] =>
  CHAMPS_EDITION[type].filter((c) => modifiable.includes(racineDe(c)))

/** Commande qui écrit la modification : `modifierObjet { id, champs }`, ou la commande dédiée (champs à plat) pour règle et application. */
export const commandeEdition = (type: TypeObjet): { commande: string; aplati: boolean } => {
  if (type === 'regle') return { commande: 'modifierRegle', aplati: true }
  if (type === 'application') return { commande: 'mettreAJourApplication', aplati: true }
  return { commande: 'modifierObjet', aplati: false }
}

const lire = (objet: Record<string, unknown>, chemin: string): unknown =>
  chemin.split('.').reduce<unknown>((n, m) => (typeof n === 'object' && n !== null ? (n as Record<string, unknown>)[m] : undefined), objet)

/** Valeur d'un champ telle qu'elle se saisit : liste séparée par des virgules, nombre en texte, null en vide. */
export const valeurInitiale = (objet: ObjetApi, cle: string): string => {
  const v = lire(objet, cle)
  if (v === null || v === undefined) return ''
  if (Array.isArray(v)) return v.join(', ')
  // Personne désignée : le texte libre, ou la référence d'annuaire (forme de formulaire de `encoderPersonne`).
  if (typeof v === 'object') return encoderPersonne(v)
  return String(v)
}

export type SaisieEdition = Readonly<Record<string, string>>
export type ErreurEdition = { cle: string; code: 'requis' | 'nombre_invalide' | 'cout_incomplet' }

const convertir = (c: ChampEdition, brut: string): { valeur: unknown } | { code: ErreurEdition['code'] } => {
  const t = brut.trim()
  // Liste : sans éléments vides ni doublons (le schéma accepte les doublons, ils n'ont aucun sens pour des étiquettes ou des membres).
  if (c.kind === 'liste') return { valeur: t === '' ? [] : [...new Set(t.split(',').map((x) => x.trim()).filter((x) => x !== ''))] }
  if (t === '') {
    if (c.videEnChaine === true) return { valeur: '' }
    if (c.nullable === true) return { valeur: null }
    return { code: 'requis' }
  }
  if (c.kind === 'nombre') {
    const n = Number(t)
    return Number.isFinite(n) ? { valeur: n } : { code: 'nombre_invalide' }
  }
  // Personne désignée : `{ annuaire }` quand une suggestion de l'annuaire est retenue, sinon le texte libre.
  if (c.kind === 'personne') return { valeur: decoderPersonne(t) }
  return { valeur: t }
}

/** Le coût se saisit en entier (build, run annuel, devise) : `null` s'il est vidé, sinon on signale ce qui manque ou ce qui n'est pas un nombre. */
const lireCout = (saisie: SaisieEdition, erreurs: ErreurEdition[]): Record<string, unknown> | null | undefined => {
  const parties = ['build', 'runAnnuel', 'devise'].map((k) => [k, (saisie[`valeur.cout.${k}`] ?? '').trim()] as const)
  const remplies = parties.filter(([, v]) => v !== '')
  if (remplies.length === 0) return null
  if (remplies.length < parties.length) {
    for (const [k, v] of parties) {
      if (v === '') erreurs.push({ cle: `valeur.cout.${k}`, code: 'cout_incomplet' })
    }
    return undefined
  }
  const [b, r, d] = parties.map(([, v]) => v) as [string, string, string]
  const [nb, nr] = [Number(b), Number(r)]
  if (!Number.isFinite(nb)) erreurs.push({ cle: 'valeur.cout.build', code: 'nombre_invalide' })
  if (!Number.isFinite(nr)) erreurs.push({ cle: 'valeur.cout.runAnnuel', code: 'nombre_invalide' })
  return { build: nb, runAnnuel: nr, devise: d.toUpperCase() }
}

/** `valeur` reconstruite à partir de la valeur actuelle (le serveur remplace l'objet en entier) avec les sous-champs modifiés. */
const modifierValeur = (sousChamps: readonly ChampEdition[], saisie: SaisieEdition, objet: ObjetApi, erreurs: ErreurEdition[]): Record<string, unknown> => {
  const valeur: Record<string, unknown> = { ...(objet['valeur'] as Record<string, unknown> | undefined) }
  for (const c of sousChamps.filter((x) => !x.cle.startsWith('valeur.cout.'))) {
    const r = convertir(c, saisie[c.cle] ?? '')
    if ('code' in r) erreurs.push({ cle: c.cle, code: r.code })
    else valeur[c.cle.slice('valeur.'.length)] = r.valeur
  }
  if (sousChamps.some((x) => x.cle.startsWith('valeur.cout.'))) {
    const cout = lireCout(saisie, erreurs)
    if (cout !== undefined) valeur['cout'] = cout
  }
  return valeur
}

/**
 * Corps de la commande de modification : **seulement ce qui a changé**. `valeur` (initiative) est reconstruite à partir de
 * la valeur actuelle, car le serveur remplace l'objet en entier : ce qu'on n'édite pas (nature…) ne doit pas disparaître.
 * Pure : la validation qui fait foi est celle du serveur.
 */
export const construireModification = (
  type: TypeObjet,
  champs: readonly ChampEdition[],
  saisie: SaisieEdition,
  objet: ObjetApi,
  empreinte?: string | null,
): { corps: Record<string, unknown>; erreurs: ErreurEdition[]; vide: boolean } => {
  const modifs: Record<string, unknown> = {}
  const erreurs: ErreurEdition[] = []
  const changes = champs.filter((c) => (saisie[c.cle] ?? '').trim() !== valeurInitiale(objet, c.cle).trim())

  for (const c of changes.filter((x) => racineDe(x) !== 'valeur')) {
    const r = convertir(c, saisie[c.cle] ?? '')
    if ('code' in r) erreurs.push({ cle: c.cle, code: r.code })
    else modifs[c.cle] = r.valeur
  }

  const sousChamps = changes.filter((x) => racineDe(x) === 'valeur')
  if (sousChamps.length > 0) modifs['valeur'] = modifierValeur(sousChamps, saisie, objet, erreurs)

  const { aplati } = commandeEdition(type)
  // modifierObjet détecte la modification concurrente par l'empreinte lue avec la fiche ; les commandes dédiées n'en ont pas.
  const corps = aplati ? { id: objet.id, ...modifs } : { id: objet.id, champs: modifs, ...(empreinte ? { empreinte } : {}) }
  return { corps, erreurs, vide: Object.keys(modifs).length === 0 && erreurs.length === 0 }
}

/** Une pastille du bandeau qu'on peut changer d'un clic : valeurs proposées et façon de les écrire. */
export type PastilleModifiable = {
  options: readonly string[]
  /** Espace de traduction des codes (`code.<espace>.<valeur>`). */
  espace: string
  ecrire: (objet: ObjetApi, valeur: string, empreinte: string | null) => { commande: string; corps: Record<string, unknown> }
}

const CLASSEMENTS = ['cible', 'transitoire', 'tactique', 'hors_trajectoire'] as const

/**
 * Pastille de bandeau modifiable : un champ à choix que le serveur annonce modifiable (même descripteur que le formulaire de
 * modification), le classement d'une initiative (commande dédiée, architecte) ou sa priorité P1 à P3 (commande dédiée, quand le serveur
 * annonce `priorite` modifiable : le front ne contrôle ni le rôle ni l'état). `undefined` : simple pastille.
 */
export const pastilleModifiable = (type: TypeObjet, cle: string, modifiable: readonly string[], architecte: boolean): PastilleModifiable | undefined => {
  if (type === 'initiative' && cle === 'classement') {
    // Le classement n'est modifiable que si l'initiative l'est (état non final) : `modifiable` vide = fiche figée ou en lecture seule.
    return architecte && modifiable.length > 0
      ? { options: CLASSEMENTS, espace: 'classement', ecrire: (o, valeur) => ({ commande: 'classerInitiative', corps: { id: o.id, classement: valeur } }) }
      : undefined
  }
  if (type === 'initiative' && cle === 'priorite') {
    return modifiable.includes('priorite')
      ? { options: PRIORITES, espace: 'priorite_initiative', ecrire: (o, valeur) => ({ commande: 'definirPriorite', corps: { id: o.id, priorite: valeur } }) }
      : undefined
  }
  const d = CHAMPS_EDITION[type].find((c) => c.cle === cle && c.kind === 'choix' && c.options !== undefined)
  if (d === undefined || !modifiable.includes(racineDe(d))) return undefined
  return {
    options: d.options ?? [],
    espace: d.espace ?? cle,
    ecrire: (objet, valeur, empreinte) => {
      const { corps } = construireModification(type, [d], { [cle]: valeur }, objet, empreinte)
      return { commande: commandeEdition(type).commande, corps }
    },
  }
}
