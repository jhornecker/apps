import { chiffresBudget, err, ExerciceId, ok, type LignePeriode, type Result } from '@cadre/domaine'
import { libelleValeur } from '../chat/modele/libelles-modele.ts'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { exigerBudget } from '../extensions.ts'
import { libelleEtatEnveloppe } from './libelles-sortie.ts'
import { autoriser } from '../securite/autoriser.ts'
import { arrondi, chargerCampagne, r, type DepsCampagne } from './campagne.ts'
import { chargerPeriode, sortieChiffresBudget } from './synthese-campagnes.ts'

// Total unique d'un exercice, calculé par le serveur pour l'assistant et les chats externes : l'enveloppe, le disponible, l'arbitré, l'engagé et le reste à affecter
// viennent de la synthèse budgétaire unique (`chiffresBudget`, la même que le bandeau de l'arbitrage et le Flash) ; rien n'est recalculé ici. Le modèle n'additionne jamais
// les portefeuilles : il cite ces chiffres et les `definitions`, qui disent ce que chacun mesure.

const EntreeSyntheseExercice = z.strictObject({ exercice: ExerciceId })

/** Ce que mesure chaque chiffre : rendu avec les chiffres, pour que le modèle ne les confonde pas. */
export const DEFINITIONS_EXERCICE = {
  enveloppeGlobale: "Enveloppe saisie sur l'exercice, avant frais de structure, run existant et reliquats engagés.",
  disponible: "Enveloppe globale − frais de structure − run existant − reliquats engagés (RG-EXE-02) : ce qui reste à répartir entre les portefeuilles. Ce n'est pas la somme de leurs enveloppes : il peut la dépasser, l'écart étant la réserve non affectée.",
  enveloppesPortefeuilles: "Somme des enveloppes saisies par portefeuille (celles que le disponible répartit) ; un portefeuille sans enveloppe puise dans la réserve.",
  reserveNonAffectee: "Disponible − somme des enveloppes de portefeuille (RG-EXE-03) : positive, c'est du disponible non réparti, ce qui explique un disponible supérieur à la somme des enveloppes ; négative, les enveloppes dépassent le disponible.",
  arbitre: "Engagé + projeté : le montant retenu ou projeté à l'arbitrage (build et run nouveau de l'exercice).",
  engage: "Montant des initiatives retenues (engagées).",
  projete: "Montant des initiatives projetées.",
  resteAAffecter: "Disponible − arbitré (0 si l'arbitré dépasse le disponible) : le reste de l'exercice entier.",
  initiatives: "Initiatives de la campagne : `total` = toutes celles qui y figurent ; `retenues` = retenues à l'arbitrage ; `projetees` = projetées (pas encore retenues, comptées dans le projeté) ; `reliquatsEngages` = reliquats de l'exercice précédent ; `comptees` = retenues + projetées + reliquats (les initiatives que le bandeau compte « au budget ») ; `nonRetenues` = non retenues au sens du bandeau et de la Roadmap (sans budget comprises) ; `autres` = celles qui ne sont dans aucun de ces groupes (closes ou abandonnées, par exemple), nommées : comptées + non retenues + autres = total. Citez chaque chiffre avec son nom : ils ne s'additionnent pas entre eux.",
  sommeRestesPortefeuilles: "Somme des restes de chaque portefeuille (enveloppe − arbitré, 0 pour un portefeuille en dépassement) : une autre notion que le reste à affecter de l'exercice, qui part du disponible et compense les dépassements ; les deux ne s'égalent pas.",
} as const

export type SyntheseTotalExercice = {
  readonly exercice: { readonly id: ExerciceId; readonly titre: string }
  readonly unite: 'EUR'
  readonly enveloppeGlobale: number | null
  readonly fraisStructure: number
  readonly runExistant: number
  readonly reliquatsEngages: number
  readonly disponible: number | null
  readonly enveloppesPortefeuilles: number | null
  readonly reserveNonAffectee: number | null
  readonly arbitre: number
  readonly engage: number
  readonly projete: number
  /** `sans_enveloppe` : pas de disponible, rien à comparer. */
  readonly etat: 'dedans' | 'depasse' | 'sans_enveloppe'
  /** L'état en clair (« dans l'enveloppe », « au-dessus de l'enveloppe », « sans enveloppe »). */
  readonly etatLibelle: string
  readonly resteAAffecter: number | null
  readonly depassement: number
  /** Signal orange : dépassement du disponible à l'atterrissage (à consommation identique) alors que l'arbitré tient dedans ; 0 sinon. L'état reste `dedans` : informe sans bloquer. */
  readonly atterrissageAuDessus: number
  readonly sommeRestesPortefeuilles: number | null
  readonly portefeuillesEnDepassement: number
  /** Les compteurs d'initiatives de la campagne, chacun nommé (rejeu du 16 décembre : « 14 initiatives, 9 retenues, 8 non retenues » ne se lisait pas ensemble). */
  readonly initiatives: { readonly total: number; readonly retenues: number; readonly projetees: number; readonly reliquatsEngages: number; readonly comptees: number; readonly nonRetenues: number; readonly autres: { readonly nombre: number; readonly initiatives: readonly { readonly id: string; readonly titre: string; readonly statut: string }[] } }
  readonly definitions: Readonly<Record<string, string>>
}

/** Initiatives de la campagne dans aucun des groupes comptés (ni retenue, ni projetée, ni reliquat, ni non retenue : close ou abandonnée, par exemple) : nommées pour que la somme des groupes retombe sur le total. */
const autres = (toutes: readonly { readonly initiative: string; readonly titre: string; readonly statut: string }[], lignes: readonly LignePeriode[]): SyntheseTotalExercice['initiatives']['autres'] => {
  const hors = new Set(lignes.filter((l) => !(l.retenue || l.projetee || l.reliquat || l.nonRetenue)).map((l) => l.initiative as string))
  const liste = toutes.filter((l) => hors.has(l.initiative)).map((l) => ({ id: l.initiative, titre: l.titre, statut: libelleValeur(l.statut) }))
  return { nombre: hors.size, initiatives: liste }
}

/** Total d'un exercice (enveloppe, disponible, arbitré, engagé, reste à affecter) et ce que chaque chiffre mesure. Exige l'extension Budget. Tout rôle reconnu. */
export const lireSyntheseExercice =
  (deps: DepsCampagne) =>
  async (entree: { exercice: string }): Promise<Result<SyntheseTotalExercice, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSyntheseExercice', entree.exercice)
    if (!acces.ok) return acces
    const active = exigerBudget(deps)
    if (!active.ok) return active
    const lu = EntreeSyntheseExercice.safeParse(entree)
    if (!lu.success) return err(validation('exercice', 'id_invalide'))
    const charge = await chargerCampagne(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { cadre, lignes } = chargerPeriode(charge.valeur)
    const c = sortieChiffresBudget(chiffresBudget(cadre, lignes))
    const detail = charge.valeur.synthese.detail
    const etat = c.ecart.etat === 'sans_reference' ? 'sans_enveloppe' : c.ecart.etat
    const avecEnveloppe = c.portefeuilles.filter((p) => p.enveloppe !== null)
    return ok({
      exercice: { id: charge.valeur.exercice.id, titre: charge.valeur.exercice.titre },
      unite: 'EUR',
      enveloppeGlobale: arrondi(detail.enveloppe), fraisStructure: r(detail.fraisStructure), runExistant: r(detail.runExistant), reliquatsEngages: r(detail.reliquatsEngages),
      disponible: c.disponible, enveloppesPortefeuilles: c.enveloppes, reserveNonAffectee: arrondi(cadre.reserve),
      arbitre: c.arbitre, engage: c.retenu, projete: c.projete,
      etat, etatLibelle: libelleEtatEnveloppe(etat) ?? '', resteAAffecter: c.ecart.reste, depassement: c.ecart.depassement, atterrissageAuDessus: c.atterrissageAuDessus,
      sommeRestesPortefeuilles: avecEnveloppe.length === 0 ? null : avecEnveloppe.reduce((s, p) => s + (p.ecart.reste ?? 0), 0),
      portefeuillesEnDepassement: c.portefeuillesEnDepassement,
      initiatives: {
        total: lignes.length, retenues: lignes.filter((l) => l.retenue).length, projetees: lignes.filter((l) => l.projetee).length, reliquatsEngages: lignes.filter((l) => l.reliquat).length,
        comptees: lignes.filter((l) => l.retenue || l.projetee || l.reliquat).length, nonRetenues: c.nonRetenues,
        autres: autres(charge.valeur.lignes, lignes),
      },
      definitions: DEFINITIONS_EXERCICE,
    })
  }
