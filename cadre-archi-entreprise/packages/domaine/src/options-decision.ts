import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { OptionId } from './id.ts'
import { CRITERE_AUJOURDHUI, CRITERES_MAX, OPTIONS_MAX, VALEUR_CRITERE_MAX, TYPES_A_CRITERES, type CritereDecision, type Decision, type DemandeOption, type DocumentDecision, type EffetOption, type OptionDecision, type OrigineOption } from './objets/decision.ts'
import { UrlHttps } from './objets/commun.ts'
import type { DateIso } from './temps.ts'

// Options et document d'une décision (UX-E21, LLD `revue-engagement.md` § 8.1 et 8.2). Fonctions pures : les règles propres aux décisions
// de revue (RG-REV-33 et 34) sont dans les use cases de la revue.

type DecisionFigeable = Pick<Decision, 'id' | 'statut'>

/** RG-REV-36 et 38 : une décision acceptée ou rejetée ne se modifie plus (options, document). */
export const decisionFigee = (d: Pick<Decision, 'statut'>): boolean => d.statut === 'acceptee' || d.statut === 'rejetee' || d.statut === 'remplacee' || d.statut === 'depreciee'

const refusFigee = (d: DecisionFigeable): ErreurMetier => ({ code: 'decision_figee', id: d.id })
const invalide = (chemin: string, detail: string): ErreurMetier => ({ code: 'validation', chemin, detail })

/** Option telle que saisie : sans `id` pour une option nouvelle, avec l'`id` d'une option existante pour la conserver. */
export type SaisieOption = {
  readonly id?: OptionId | undefined
  readonly titre: string
  readonly resume?: string | undefined
  readonly recommandee?: boolean | undefined
  readonly demande?: DemandeOption | null | undefined
  /** UX-E29 : effet structuré, « ce qu'on accepte », origine. Non précisés sur une option existante : conservés. */
  readonly effet?: EffetOption | null | undefined
  readonly accepte?: string | undefined
  readonly origine?: OrigineOption | undefined
}

/** Un effet qui vise une initiative en exige une ; `assumer` et `libre` n'en ont pas. */
const effetCoherent = (e: EffetOption): boolean =>
  (e.code === 'assumer' || e.code === 'libre' ? e.initiative === null : e.initiative !== null) && (e.code === 'accorder' ? typeof e.montant === 'number' && typeof e.capex === 'number' && e.capex <= e.montant : (e.montant ?? null) === null && (e.capex ?? null) === null)

export type OptionsDefinies = { readonly options: readonly OptionDecision[]; readonly compteurOptions: number }

const cleTitre = (t: string): string => t.trim().toLocaleLowerCase('fr')

/**
 * Remplace la liste entière des options (ajouter, modifier ou retirer une option = renvoyer la liste). Une option nouvelle prend
 * `O<compteur + 1>` ; le compteur ne baisse jamais, donc un identifiant retiré n'est pas réutilisé (RG-REV-32). Refus : décision figée
 * (RG-REV-36), plus de 8 options, titre vide ou double (`option_titre_double`), plus d'une recommandée (RG-REV-35), identifiant inconnu ou répété.
 */
export const definirOptions = (decision: DecisionFigeable & Pick<Decision, 'options' | 'compteurOptions'> & { readonly typeDecision?: Decision['typeDecision'] | undefined }, saisies: readonly SaisieOption[]): Result<OptionsDefinies, ErreurMetier> => {
  if (decisionFigee(decision)) return err(refusFigee(decision))
  if (saisies.length > OPTIONS_MAX) return err(invalide('options', 'trop_d_options'))
  const existants = new Set<string>(decision.options.map((o) => o.id))
  const vus = new Set<string>()
  const titres = new Set<string>()
  let compteur = decision.compteurOptions
  const options: OptionDecision[] = []
  for (const saisie of saisies) {
    const titre = saisie.titre.trim()
    if (titre === '' || titre.length > 120) return err(invalide('options.titre', 'titre_invalide'))
    if (titres.has(cleTitre(titre))) return err({ code: 'option_titre_double', titre })
    titres.add(cleTitre(titre))
    let id: OptionId
    if (saisie.id !== undefined) {
      if (!existants.has(saisie.id)) return err(invalide('options.id', 'option_inconnue'))
      if (vus.has(saisie.id)) return err(invalide('options.id', 'option_en_double'))
      id = saisie.id
    } else {
      compteur += 1
      const cree = OptionId.safeParse(`O${compteur}`)
      if (!cree.success) return err(invalide('options', 'trop_d_options'))
      id = cree.data
    }
    vus.add(id)
    const ancienne = saisie.id === undefined ? undefined : decision.options.find((o) => o.id === saisie.id)
    const effet = saisie.effet === undefined ? (ancienne?.effet ?? null) : saisie.effet
    if (effet !== null && !effetCoherent(effet)) return err(invalide('options.effet', 'effet_incoherent'))
    const accepte = (saisie.accepte ?? ancienne?.accepte ?? '').replaceAll(/\p{Cc}/gu, ' ').trim()
    if (accepte.length > 300) return err(invalide('options.accepte', 'trop_long'))
    options.push({
      id, titre, resume: (saisie.resume ?? '').trim(), recommandee: saisie.recommandee ?? false, demande: saisie.demande ?? null,
      effet, accepte, origine: saisie.origine ?? ancienne?.origine ?? 'personne',
    })
  }
  if (options.filter((o) => o.recommandee).length > 1) return err(invalide('options.recommandee', 'plusieurs_recommandees'))
  // UX-E36 : une fois proposée, une décision unique (ADR, arbitrage) ne descend pas sous deux options.
  if (decision.statut !== 'brouillon' && decision.typeDecision !== undefined && TYPES_A_CRITERES.includes(decision.typeDecision) && options.length < OPTIONS_MIN && options.length < decision.options.length) return err(invalide('options', 'options_insuffisantes'))
  return ok({ options, compteurOptions: Math.max(compteur, decision.compteurOptions) })
}

/** Nombre minimal d'options d'une décision unique pour la proposer ou la rendre (UX-E36). */
export const OPTIONS_MIN = 2

/** Vrai si la décision est une décision unique (`adr` ou `arbitrage`) qui n'a pas ses deux options. */
export const optionsInsuffisantes = (d: Pick<Decision, 'typeDecision' | 'options'>): boolean => TYPES_A_CRITERES.includes(d.typeDecision) && d.options.length < OPTIONS_MIN

/** Critère tel que saisi : sans `id` pour un critère nouveau, avec l'`id` d'un critère existant pour le conserver. */
export type SaisieCritere = { readonly id?: string | undefined; readonly libelle: string; readonly valeurs?: Readonly<Record<string, string>> | undefined; readonly origine?: CritereDecision['origine'] | undefined }
export type CriteresDefinis = { readonly criteres: readonly CritereDecision[]; readonly compteurCriteres: number }

/**
 * Remplace la liste entière des critères libres (UX-E36 § 4.7). Refus : décision figée, type non admis, plus de 12, libellé vide ou en double
 * (`critere_libelle_double`), identifiant inconnu ou répété, valeur pour une option inconnue, valeur trop longue. Un identifiant `C<n>` n'est jamais réutilisé.
 */
export const definirCriteres = (decision: DecisionFigeable & Pick<Decision, 'typeDecision' | 'options' | 'criteres' | 'compteurCriteres'>, saisies: readonly SaisieCritere[]): Result<CriteresDefinis, ErreurMetier> => {
  if (decisionFigee(decision)) return err(refusFigee(decision))
  if (!TYPES_A_CRITERES.includes(decision.typeDecision)) return err(invalide('criteres', 'critere_type_non_admis'))
  if (saisies.length > CRITERES_MAX) return err(invalide('criteres', 'trop_de_criteres'))
  const existants = new Set(decision.criteres.map((c) => c.id))
  const options = new Set<string>(decision.options.map((o) => o.id))
  const vus = new Set<string>()
  const libelles = new Set<string>()
  let compteur = decision.compteurCriteres
  const criteres: CritereDecision[] = []
  for (const saisie of saisies) {
    const libelle = saisie.libelle.trim()
    if (libelle === '' || libelle.length > 80) return err(invalide('criteres.libelle', 'libelle_invalide'))
    if (libelles.has(cleTitre(libelle))) return err({ code: 'critere_libelle_double', libelle })
    libelles.add(cleTitre(libelle))
    let id: string
    if (saisie.id !== undefined) {
      if (!existants.has(saisie.id)) return err(invalide('criteres.id', 'critere_inconnu'))
      if (vus.has(saisie.id)) return err(invalide('criteres.id', 'critere_en_double'))
      id = saisie.id
    } else {
      compteur += 1
      id = `C${String(compteur)}`
    }
    vus.add(id)
    const valeurs: Record<string, string> = {}
    for (const [option, valeur] of Object.entries(saisie.valeurs ?? {})) {
      if (!options.has(option) && option !== CRITERE_AUJOURDHUI) return err(invalide('criteres.valeurs', 'option_inconnue'))
      // Zone de texte sur plusieurs lignes : les retours à la ligne sont gardés, les autres caractères de contrôle deviennent des espaces.
      const v = valeur.replaceAll('\r\n', '\n').replaceAll(/[^\P{Cc}\n]/gu, ' ').trim()
      if (v.length > VALEUR_CRITERE_MAX) return err(invalide('criteres.valeurs', 'trop_long'))
      valeurs[option] = v
    }
    const ancien = saisie.id === undefined ? undefined : decision.criteres.find((c) => c.id === saisie.id)
    criteres.push({ id, libelle, origine: saisie.origine ?? ancien?.origine ?? 'personne', valeurs })
  }
  return ok({ criteres, compteurCriteres: Math.max(compteur, decision.compteurCriteres) })
}

/** Retire des critères les valeurs des options qui n'existent plus (retirer une option retire ses valeurs). */
export const criteresSansOptionsRetirees = (criteres: readonly CritereDecision[], options: readonly { readonly id: string }[]): CritereDecision[] => {
  const gardees = new Set(options.map((o) => o.id))
  return criteres.map((c) => ({ ...c, valeurs: Object.fromEntries(Object.entries(c.valeurs).filter(([option]) => gardees.has(option) || option === CRITERE_AUJOURDHUI)) }))
}

/** Format affiché en pastille (RG-REV-37, « calculé »). */
export type FormatDocument = 'DOCX' | 'PPTX' | 'PDF' | 'XLSX' | 'LIEN'

const FORMATS: Readonly<Record<string, FormatDocument>> = { docx: 'DOCX', doc: 'DOCX', pptx: 'PPTX', ppt: 'PPTX', pdf: 'PDF', xlsx: 'XLSX', xls: 'XLSX' }

/** Extension d'un nom ou d'une adresse, sans requête ni ancre, en minuscules ; vide s'il n'y en a pas. */
const extension = (texte: string): string => {
  const sansSuite = (texte.split(/[?#]/)[0] ?? '')
  const dernier = sansSuite.split('/').pop() ?? ''
  const point = dernier.lastIndexOf('.')
  return point < 0 ? '' : dernier.slice(point + 1).toLowerCase()
}

/** Format d'après l'extension du nom (pièce) ou de l'adresse (lien) ; `LIEN` quand l'extension n'est pas reconnue. */
export const formatDocument = (document: DocumentDecision): FormatDocument =>
  FORMATS[extension(document.nature === 'lien' ? document.url : document.chemin)] ?? 'LIEN'

export type SaisieDocument =
  | { readonly nature: 'lien'; readonly url: string; readonly libelle: string }
  | { readonly nature: 'fichier'; readonly chemin: string }

/**
 * Pose (ou remplace) le document unique de la décision (RG-REV-37). Un lien doit être un https valide (`url_invalide`) ; une pièce doit
 * déjà être jointe à la décision (`piece_inconnue`). Refus si la décision est rendue (RG-REV-38). L'ancien document reste dans l'historique.
 */
export const definirDocument = (decision: DecisionFigeable & Pick<Decision, 'piecesJointes'>, saisie: SaisieDocument, par: string, le: DateIso): Result<DocumentDecision, ErreurMetier> => {
  if (decisionFigee(decision)) return err(refusFigee(decision))
  if (saisie.nature === 'lien') {
    const url = UrlHttps.safeParse(saisie.url)
    if (!url.success) return err({ code: 'url_invalide' })
    const libelle = saisie.libelle.trim()
    if (libelle === '' || libelle.length > 200) return err(invalide('document.libelle', 'libelle_invalide'))
    return ok({ nature: 'lien', url: url.data, libelle, par, le })
  }
  const piece = decision.piecesJointes.find((p) => p.chemin === saisie.chemin)
  if (piece === undefined) return err({ code: 'piece_inconnue', chemin: saisie.chemin })
  return ok({ nature: 'fichier', chemin: piece.chemin, par, le })
}
