import { chiffresBudget, CodeParametre, err, ExerciceId, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { libelleValeur } from '../chat/modele/libelles-modele.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { trimestreDeReference } from '../dossier/assembler-faits-porte-b.ts'
import { exigerBudget } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { exerciceDuJour } from './budget-initiative.ts'
import { chargerCampagne } from './campagne.ts'
import { tousVisibles } from './commun.ts'
import { lireEcartEquipes } from './ecart-equipes.ts'
import { libelleEtatEnveloppe } from './libelles-sortie.ts'
import { lirePortefeuilles, type DepsPortefeuilles } from './portefeuilles.ts'
import { chargerPeriode, sortieChiffresBudget } from './synthese-campagnes.ts'

// UX-E33-F02 : la synthèse budgétaire d'un portefeuille (ou de tous), calculée par le serveur pour l'assistant et les chats externes. Aucun chiffre n'est recalculé :
// l'enveloppe, l'arbitré et l'écart viennent de `chiffresBudget` (la synthèse unique), les équipes de `lireEcartEquipes`, le libellé du paramétrage.
// La partie budget exige l'extension Budget ; sans elle (ou sans exercice), le reste est rendu et la ligne le dit dans `budget`.

export const EntreeLireSynthesePortefeuilles = z.strictObject({ exercice: ExerciceId.optional(), portefeuille: CodeParametre.optional() })
/** Sens de l'écart des équipes (rejeu du 16 décembre, Q31) : l'assistant ne devait pas le deviner. `statut` dit le résultat du trimestre, `statutAnnuel` celui de l'année. */
const LECTURE_ECART_EQUIPES = "écart = capacité fixée (enveloppe du portefeuille) − coût des équipes : positif = capacité disponible (statut « disponible »), négatif = dépassement (statut « depassement »), nul = équilibre ; c'est un signal, pas une limite"

export type EntreeLireSynthesePortefeuilles = z.input<typeof EntreeLireSynthesePortefeuilles>

export type SynthesePortefeuille = {
  readonly code: string
  readonly libelle: string
  readonly exercice: { readonly id: ExerciceId; readonly titre: string } | null
  readonly unite: 'EUR'
  /** `ok`, `non_autorise` (extension Budget inactive : aucun chiffre), `sans_exercice` (aucun exercice) ou `hors_exercice` (portefeuille sans paramètres sur l'exercice). Les chiffres sont nuls hors `ok`. */
  readonly budget: 'ok' | 'non_autorise' | 'sans_exercice' | 'hors_exercice'
  readonly enveloppe: number | null
  readonly arbitre: number | null
  readonly engage: number | null
  readonly projete: number | null
  readonly atterrissage: number | null
  readonly etat: 'dedans' | 'depasse' | 'sans_enveloppe' | null
  /** L'état en clair (« dans l'enveloppe », « au-dessus de l'enveloppe », « sans enveloppe ») : à citer à la place du code. */
  readonly etatLibelle: string | null
  readonly reste: number | null
  readonly depassement: number | null
  /** Signal orange : dépassement de l'enveloppe À L'ATTERRISSAGE (à consommation identique) alors que l'arbitré tient encore dedans ; 0 sinon, nul hors `ok`. L'état reste `dedans` : le signal informe sans bloquer. */
  readonly atterrissageAuDessus: number | null
  /** Le signal ci-dessus en clair (« l'atterrissage dépasse l'enveloppe de 40 500 € »), `null` s'il n'y en a pas : à dire avec l'état, qui reste « dans l'enveloppe » tant que l'arbitré tient. */
  readonly signalLibelle: string | null
  /** `ecart` est ANNUEL (capacité annuelle − coût annuel) ; `ecartTrimestre` est celui du trimestre `trimestre` (le quart de la capacité), le chiffre que le Flash montre : ne divisez jamais l'écart annuel vous-même. */
  readonly equipes: { readonly nombre: number; readonly coutAnnuel: number | null; readonly ecart: number | null; readonly trimestre: string; readonly ecartTrimestre: number | null; readonly statut: string; readonly statutAnnuel: string; readonly lecture: string } | null
  /** Toutes les initiatives du portefeuille visibles par l'appelant, par statut : `total` est leur somme (aucune n'est omise), `ids` les nomme. */
  readonly initiatives: readonly { readonly statut: string; readonly libelle: string; readonly nombre: number; readonly ids: readonly string[] }[]
  readonly totalInitiatives: number
}

export const lireSynthesePortefeuilles =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreeLireSynthesePortefeuilles): Promise<Result<readonly SynthesePortefeuille[], ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSynthesePortefeuilles', entree.portefeuille)
    if (!acces.ok) return acces
    const lu = EntreeLireSynthesePortefeuilles.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'entree', 'valeur_invalide'))
    const { exercice: idExercice, portefeuille } = lu.data
    const parametrage = await lirePortefeuilles(deps)()
    if (!parametrage.ok) return parametrage
    const connus = parametrage.valeur.portefeuilles.filter((p) => portefeuille === undefined || p.code === portefeuille)
    if (portefeuille !== undefined && connus.length === 0) return err({ code: 'objet_introuvable', id: portefeuille })

    // Budget : l'exercice demandé (introuvable : erreur), sinon celui du jour ; extension inactive : pas de chiffres.
    const budgetActif = exigerBudget(deps).ok
    const exercice = !budgetActif ? undefined : idExercice ?? exerciceDuJour(await tousVisibles(deps, 'exercice'), deps.horloge.aujourdhui())?.id
    const charge = exercice === undefined ? undefined : await chargerCampagne(deps, exercice)
    if (charge !== undefined && !charge.ok) return charge
    const periode = charge === undefined ? undefined : chargerPeriode(charge.valeur)
    const chiffres = periode === undefined ? undefined : sortieChiffresBudget(chiffresBudget(periode.cadre, periode.lignes))

    const annee = charge?.valeur.exercice.annee ?? Number(deps.horloge.aujourdhui().slice(0, 4))
    const ecarts = await lireEcartEquipes(deps)({ trimestre: trimestreDeReference(deps.horloge.aujourdhui(), annee) })
    const equipesDeclarees = (await (deps.portefeuilles?.lire()))?.parametrage.equipes ?? []
    const initiatives = await tousVisibles(deps, 'initiative')

    return ok(connus.map((p): SynthesePortefeuille => {
      const c = chiffres?.portefeuilles.find((x) => x.portefeuille === p.code)
      const e = ecarts.ok ? ecarts.valeur.portefeuilles.find((x) => x.portefeuille === p.code) : undefined
      const parStatut = new Map<string, string[]>()
      for (const i of initiatives) if (i.portefeuille === p.code) parStatut.set(i.statut, [...(parStatut.get(i.statut) ?? []), i.id])
      const base = {
        code: p.code, libelle: p.libelle, unite: 'EUR' as const,
        exercice: charge?.ok === true ? { id: charge.valeur.exercice.id, titre: charge.valeur.exercice.titre } : null,
        equipes: e === undefined ? null : { nombre: equipesDeclarees.filter((x) => x.active && x.portefeuille === p.code).length, coutAnnuel: e.coutAnnuel, ecart: e.ecartAnnuel, trimestre: ecarts.ok ? ecarts.valeur.trimestre : '', ecartTrimestre: e.ecart, statut: e.statut, statutAnnuel: e.statutAnnuel, lecture: LECTURE_ECART_EQUIPES },
        initiatives: [...parStatut].map(([statut, ids]) => ({ statut, libelle: libelleValeur(statut), nombre: ids.length, ids })).toSorted((a, b) => a.statut.localeCompare(b.statut)),
        totalInitiatives: [...parStatut.values()].reduce((t, ids) => t + ids.length, 0),
      }
      if (c === undefined) {
        return { ...base, budget: !budgetActif ? 'non_autorise' : chiffres === undefined ? 'sans_exercice' : 'hors_exercice', enveloppe: null, arbitre: null, engage: null, projete: null, atterrissage: null, etat: null, etatLibelle: null, reste: null, depassement: null, atterrissageAuDessus: null, signalLibelle: null }
      }
      const etat = c.ecart.etat === 'sans_reference' ? 'sans_enveloppe' : c.ecart.etat
      return {
        ...base, budget: 'ok', enveloppe: c.enveloppe, arbitre: c.arbitre, engage: c.retenu, projete: c.projete, atterrissage: c.entete.atterrissage,
        etat, etatLibelle: libelleEtatEnveloppe(etat), reste: c.ecart.reste, depassement: c.ecart.depassement, atterrissageAuDessus: c.atterrissageAuDessus,
        signalLibelle: c.atterrissageAuDessus > 0 ? `l'atterrissage dépasse l'enveloppe de ${c.atterrissageAuDessus.toLocaleString('fr-FR')} €` : null,
      }
    }))
  }
