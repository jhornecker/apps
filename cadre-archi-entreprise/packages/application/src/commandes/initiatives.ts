import {
  avecCompletude,
  Valeur,
  err,
  ok,
  verifierPassageInitiative,
  type Echeance,
  type Initiative,
  type IniId,
  type Lien,
  type QuestionQualification,
  type RegId,
  type Reponse,
  type Result,
  type PersonneDesignee,
} from '@cadre/domaine'
import { adrsCourants, enEcriture, charger, creer, enregistrer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { liensApresBlocs, qualificationApresBlocs, valeurApresBlocs, verifierBlocs, type BlocsOpportunite } from './opportunite-wizard.ts'

type Statut = Initiative['statut']
const FINALS: readonly Statut[] = ['cloturee', 'abandonnee']

/** Charge l'initiative, refuse une initiative terminée, applique `modifier`, enregistre. */
const modifierInitiative = async (
  deps: DepsEcriture,
  id: IniId,
  auteur: string,
  modifier: (i: Initiative) => Result<Initiative, ErreurCommande>,
): Promise<Result<Initiative, ErreurCommande>> => {
  return enEcriture(async () => {
    const lue = await charger(deps.depot, id, 'initiative')
    if (!lue.ok) return lue
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    const modifiee = modifier(lue.valeur)
    if (!modifiee.ok) return modifiee
    const ecrit = await enregistrer(deps, avecCompletude(modifiee.valeur), auteur)
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  })
}

/** Champs de valeur à poser ; un champ absent (ou `undefined`) reste inchangé. */
/** UX-E20-F07 : le coût n'est plus un champ de valeur (le budget fait foi) ; il passe par les sous-enveloppes et le run. */
export type ValeurPartielle = { [K in Exclude<keyof Valeur, 'cout'>]?: Valeur[K] | undefined }

const fusionnerValeur = (actuelle: Valeur, ajout: ValeurPartielle): Valeur => ({
  ...actuelle,
  ...Object.fromEntries(Object.entries(ajout).filter(([, v]) => v !== undefined)),
})

export type EntreeCreerInitiative = BlocsOpportunite & {
  /** Wizard (UX-E40) : trimestre souhaité de démarrage, rangé en `dateSouhaitee` quand elle n'est pas donnée. */
  demarrage?: string | undefined
  titre: string
  categorie: Initiative['categorie']
  sponsor?: string | undefined
  porteur?: PersonneDesignee | undefined
  /** Codes du paramétrage ; un code inconnu est enregistré et signalé, jamais refusé (L4-E01-F01). */
  portefeuille?: string | undefined
  origine?: string | undefined
  dateSouhaitee?: string | undefined
  /** Durée en trimestres ; la fin est calculée (UX-E20-F06), l'échéance n'est plus saisie. */
  dureeTrimestres?: number | undefined
  tags?: string[] | undefined
  corps?: string | undefined
  valeur?: ValeurPartielle | undefined
}

/** Crée une initiative en brouillon. Le porteur par défaut est l'utilisateur courant. */
export const creerInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeCreerInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerInitiative')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const jour = deps.horloge.aujourdhui()
    // Wizard (UX-E40, LLD § 4.9) : enjeux, applications et réponses vérifiés AVANT toute écriture ; une seule écriture ensuite.
    const verifies = await verifierBlocs(deps, entree)
    if (!verifies.ok) return verifies
    const ecrit = await creer(
      deps,
      'initiative',
      (id) => ({
        id,
        type: 'initiative',
        statut: 'brouillon',
        titre: entree.titre,
        categorie: entree.categorie,
        sponsor: entree.sponsor ?? null,
        // 5e passe Haiku, C12 : par défaut, le porteur est l'utilisateur désigné par l'annuaire (son nom s'affiche), jamais son identifiant de session brut.
        porteur: entree.porteur ?? (acces.valeur.idAnnuaire === undefined ? auteur : { annuaire: acces.valeur.idAnnuaire }),
        portefeuille: entree.portefeuille ?? null,
        origine: entree.origine ?? null,
        dateSouhaitee: entree.dateSouhaitee ?? entree.demarrage ?? null,
        dureeTrimestres: entree.dureeTrimestres ?? null,
        tags: entree.tags ?? [],
        corps: entree.corps ?? '',
        // RG-LOT-01 : une initiative naît avec son lot par défaut, qui porte sa durée.
        lots: [{ id: `${id}-L1`, titre: 'Réalisation', statut: 'a_planifier', dureeTrimestres: entree.dureeTrimestres ?? null, parDefaut: true }],
        compteurLots: 1,
        ...valeurApresBlocs({ wsjf: null, valeur: fusionnerValeur(Valeur.parse({}), entree.valeur ?? {}) }, entree),
        qualification: qualificationApresBlocs({} as Initiative['qualification'], entree, auteur, jour),
        liens: [...liensApresBlocs([], entree)],
        creeLe: jour,
        creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  }

export type EntreeRepondreQualification = {
  id: IniId
  question: QuestionQualification
  reponse: string | null
  source?: Reponse['source'] | undefined
  valide: boolean
}

/** Saisit ou valide la réponse à une des dix questions ; la complétude est recalculée. */
export const repondreQualification =
  (deps: DepsEcriture) =>
  async (entree: EntreeRepondreQualification): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'repondreQualification', entree.id)
    if (!acces.ok) return acces
    if (entree.valide && (entree.reponse === null || entree.reponse.trim() === '')) {
      return err(validation('valide', 'validation_sans_reponse'))
    }
    return modifierInitiative(deps, entree.id, acces.valeur.id, (i) => {
      // UX-E32 : la trace est posée par le code à la validation ; `assistant` seulement si le texte validé est celui qui était proposé (non corrigé).
      const avant = i.qualification[entree.question]
      const memeTexte = avant.reponse !== null && avant.reponse === entree.reponse?.trim()
      // Seule `proposerQualification` pose une citation : le client ne peut pas forger l'origine « assistant » avec la source qu'il envoie.
      const etaitPropose = !avant.valide && avant.citation !== null && memeTexte
      const trace = !entree.valide ? null
        : avant.valide && memeTexte ? avant.trace
          : { par: acces.valeur.id, le: deps.horloge.aujourdhui(), origine: etaitPropose ? 'assistant' as const : 'personne' as const }
      const reponse: Reponse = {
        reponse: entree.reponse,
        valide: entree.valide,
        ...(entree.source === undefined ? {} : { source: entree.source }),
        trace,
        citation: memeTexte ? avant.citation : null,
      }
      return ok({ ...i, qualification: { ...i.qualification, [entree.question]: reponse } })
    })
  }

export type EntreeLierInitiative = {
  id: IniId
  action: 'ajouter' | 'retirer'
  lien: Extract<Lien, { type: 'vise' | 'touche' }>
}

/** Ajoute (ou remplace les attributs de) un lien `vise` ou `touche`, ou le retire. */
export const lierInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeLierInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'lierInitiative', entree.id)
    if (!acces.ok) return acces
    return modifierInitiative(deps, entree.id, acces.valeur.id, (i) => {
      const autres = i.liens.filter((l) => !(l.type === entree.lien.type && l.cible === entree.lien.cible))
      return ok({ ...i, liens: entree.action === 'retirer' ? autres : [...autres, entree.lien] })
    })
  }

export type EntreeEvaluerRegle = { id: IniId; regle: RegId; evaluation: Extract<Lien, { type: 'evaluee_sur' }>['evaluation'] }

/** Pose ou met à jour l'évaluation de l'initiative sur une règle. */
export const evaluerRegle =
  (deps: DepsEcriture) =>
  async (entree: EntreeEvaluerRegle): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'evaluerRegle', entree.id)
    if (!acces.ok) return acces
    return modifierInitiative(deps, entree.id, acces.valeur.id, (i) => {
      const autres = i.liens.filter((l) => !(l.type === 'evaluee_sur' && l.cible === entree.regle))
      return ok({ ...i, liens: [...autres, { type: 'evaluee_sur', cible: entree.regle, evaluation: entree.evaluation }] })
    })
  }

export type EntreeClasserInitiative = { id: IniId; classement: NonNullable<Initiative['classement']>; echeance?: Echeance | undefined }

/** Classe l'initiative dans la trajectoire ; `transitoire` exige une échéance (règle de cohérence du domaine). */
export const classerInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeClasserInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'classerInitiative', entree.id)
    if (!acces.ok) return acces
    return modifierInitiative(deps, entree.id, acces.valeur.id, (i) =>
      ok({ ...i, classement: entree.classement, classementEcheance: entree.echeance ?? null }),
    )
  }

export type EntreeChangerEtape = { id: IniId; vers: Statut }

/** Change l'étape : transition du cycle de vie, et `decidee` refusé tant qu'un ADR bloquant n'est pas tranché. */
export const changerEtapeInitiative =
  (deps: DepsEcriture) =>
  async (entree: EntreeChangerEtape): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'changerEtapeInitiative', entree.id)
    if (!acces.ok) return acces
    const adrs = await adrsCourants(deps.depot)
    return modifierInitiative(deps, entree.id, acces.valeur.id, (i) => {
      const passage = verifierPassageInitiative(i, entree.vers, { adrs })
      return passage.ok ? ok({ ...i, statut: passage.valeur }) : passage
    })
  }

export type EntreeRenseignerValeur = { id: IniId; valeur: ValeurPartielle }

/** Renseigne la valeur (coût, nature, valeur attendue, horizon) : les champs absents restent inchangés. */
export const renseignerValeur =
  (deps: DepsEcriture) =>
  async (entree: EntreeRenseignerValeur): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'renseignerValeur', entree.id)
    if (!acces.ok) return acces
    return modifierInitiative(deps, entree.id, acces.valeur.id, (i) => ok({ ...i, valeur: fusionnerValeur(i.valeur, entree.valeur) }))
  }
