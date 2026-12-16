import {
  CodeParametre, err, InstanceId, seanceConvient, forcerAttendu as forcerAttenduDomaine, IniId, ok, personneDesignee, refusDeclaration, refusRevue, revueTranchee, RevueIniId, StatutAttendu,
  type AttenduRevue, type Decision, type Result, type TypeInstance,
} from '@cadre/domaine'
import { z } from 'zod'
import { typeInstancePermis } from '../extensions.ts'
import { creerAvecId, inscriptionProchaineSeance, prochainId, validation, type ErreurCommande } from './commun.ts'
import {
  attendusParametres, contexteAttendusRevue, ecrireInitiative, revueDeLInitiative, surInitiative, trouverRevue, type DepsRevues,
} from './revues-commun.ts'
import { evenementDecision } from './trace-decision.ts'

// Attendus d'une revue d'engagement (UX-E21-R4, LLD § 2.5 et 2.8) : déclarer le seul attendu manuel (le cadrage), forcer un attendu d'architecture partiel à cause d'un avis
// « avec réserves » (RG-REV-23), demander l'avis de la Design Authority pour **cette** revue. Un attendu que Cadre peut constater se coche tout seul : il ne se déclare pas.

const Note = z.string().trim().max(500).transform((t) => t.replaceAll(/\p{Cc}/gu, ' ').trim())

export const EntreeRenseignerAttenduRevue = z.strictObject({ id: IniId.optional(), revue: RevueIniId, code: CodeParametre, statut: StatutAttendu, note: Note.nullable().optional() })
export type EntreeRenseignerAttenduRevue = z.input<typeof EntreeRenseignerAttenduRevue>
export const EntreeForcerAttendu = z.strictObject({ id: IniId.optional(), revue: RevueIniId, code: CodeParametre, motif: Note })
export type EntreeForcerAttendu = z.input<typeof EntreeForcerAttendu>
/** `decideur` : une personne (annuaire ou texte libre), jamais un code d'instance (LLD § 8.8) ; absent : « décideur à désigner ». */
export const EntreeDemanderAvisRevue = z.strictObject({ id: IniId.optional(), revue: RevueIniId, decideur: personneDesignee(200).optional(), seance: InstanceId.optional() })
export type EntreeDemanderAvisRevue = z.input<typeof EntreeDemanderAvisRevue>

const invalide = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', e.issues[0]?.message ?? 'invalide')

/**
 * Déclare l'état d'un attendu **manuel** d'une revue non tranchée (aujourd'hui `cadrage`) : fourni, partiel ou non démarré, avec une note. Un code qui n'est pas un attendu du
 * paramétrage du type est refusé (`attendu_inconnu`), un attendu calculé aussi (`attendu_derive`). Indicatif : rien ne bloque.
 */
export const renseignerAttenduRevue =
  (deps: DepsRevues) =>
  async (entree: EntreeRenseignerAttenduRevue): Promise<Result<{ readonly revue: z.infer<typeof RevueIniId>; readonly code: string }, ErreurCommande>> => {
    const lu = EntreeRenseignerAttenduRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const cible = revueDeLInitiative(e.revue, e.id)
    if (!cible.ok) return cible
    return surInitiative(deps, 'renseignerAttenduRevue', cible.valeur.initiative, async (c) => {
      const trouvee = trouverRevue(c.initiative, cible.valeur.revue)
      if (!trouvee.ok) return trouvee
      const revue = trouvee.valeur
      if (revueTranchee(revue)) return err(refusRevue('revue_tranchee', revue.id))
      if (!attendusParametres(c.param, revue.type).includes(e.code)) return err(validation('code', 'attendu_inconnu'))
      const derive = refusDeclaration(revue, e.code)
      if (derive !== null) return err(derive)
      const note = e.note ?? null
      const autres = revue.attendus.filter((a) => a.code !== e.code)
      const nouveau: AttenduRevue = { code: e.code, statut: e.statut, note: note === '' ? null : note, force: false, motif: null, par: null, le: null }
      const attendus = e.statut === 'non_demarre' && nouveau.note === null ? autres : [...autres, nouveau]
      const ecrit = await ecrireInitiative(deps, { ...c.initiative, revues: c.initiative.revues.map((r) => (r.id === revue.id ? { ...revue, attendus } : r)) }, c.utilisateur.id, 'renseignerAttenduRevue')
      return ecrit.ok ? ok({ revue: revue.id, code: e.code }) : ecrit
    })
  }

/**
 * Force un attendu d'architecture (`archi_simple`, `hld`, `analyse_secu`) « partiel à cause d'un avis avec réserves » (RG-REV-23) : motif obligatoire, auteur et date rangés dans
 * la revue ; refusé pour tout autre code ou tout autre cause de « partiel » (document manquant). Architecte seulement.
 */
export const forcerAttendu =
  (deps: DepsRevues) =>
  async (entree: EntreeForcerAttendu): Promise<Result<{ readonly revue: z.infer<typeof RevueIniId>; readonly code: string }, ErreurCommande>> => {
    const lu = EntreeForcerAttendu.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const cible = revueDeLInitiative(e.revue, e.id)
    if (!cible.ok) return cible
    return surInitiative(deps, 'forcerAttendu', cible.valeur.initiative, async (c) => {
      const trouvee = trouverRevue(c.initiative, cible.valeur.revue)
      if (!trouvee.ok) return trouvee
      const force = forcerAttenduDomaine(c.initiative, trouvee.valeur, e.code, e.motif, c.utilisateur.id, deps.horloge.aujourdhui(), contexteAttendusRevue(deps, c.initiative))
      if (!force.ok) return force
      const ecrit = await ecrireInitiative(deps, { ...c.initiative, revues: c.initiative.revues.map((r) => (r.id === force.valeur.id ? force.valeur : r)) }, c.utilisateur.id, 'forcerAttendu', e.code)
      return ecrit.ok ? ok({ revue: force.valeur.id, code: e.code }) : ecrit
    })
  }

/**
 * « Demander un avis DA » pour **cette** revue : décision `avis_architecture` soumise (lien `avis_sur { revue }`), inscrite à la prochaine séance de l'instance d'architecture
 * (revue d'architecture avec l'extension Architecture ; sinon le comité DSI). Sans séance prévue, la demande existe quand même. Une demande ouverte pour la même revue n'est pas
 * doublée. L'avis, posé par le décideur, se rattache à la revue à l'acceptation, même après sa décision (RG-REV-04, sans toucher à son instantané).
 */
export const demanderAvisArchitectureRevue =
  (deps: DepsRevues) =>
  async (entree: EntreeDemanderAvisRevue): Promise<Result<Decision, ErreurCommande>> => {
    const lu = EntreeDemanderAvisRevue.safeParse(entree)
    if (!lu.success) return err(invalide(lu.error))
    const e = lu.data
    const cible = revueDeLInitiative(e.revue, e.id)
    if (!cible.ok) return cible
    return surInitiative(deps, 'demanderAvisArchitectureRevue', cible.valeur.initiative, async (c) => {
      const trouvee = trouverRevue(c.initiative, cible.valeur.revue)
      if (!trouvee.ok) return trouvee
      const ini = c.initiative
      const decisions = (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')
      if (decisions.some((d) => d.typeDecision === 'avis_architecture' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'avis_sur' && l.revue === trouvee.valeur.id))) {
        return err(validation('avis', 'avis_deja_demande'))
      }
      const typeInstance: TypeInstance = typeInstancePermis(deps, 'revue_architecture').ok ? 'revue_architecture' : 'comite_dsi'
      const aujourdhui = deps.horloge.aujourdhui()
      const auteur = c.utilisateur.id
      const brouillon = {
        typeDecision: 'avis_architecture' as const, typeInstance, portefeuille: ini.portefeuille, statut: 'soumise' as const,
        liens: [{ type: 'avis_sur' as const, cible: ini.id, avis: null, revue: trouvee.valeur.id }],
      }
      let inscription = await inscriptionProchaineSeance(deps, brouillon)
      if (e.seance !== undefined) {
        const lue = await deps.depot.lire(e.seance)
        const choisie = lue.ok ? lue.valeur : undefined
        if (choisie === undefined || choisie.type !== 'instance') return err(validation('seance', 'seance_inconnue'))
        const ouverte = (choisie.statut === 'planifiee' || choisie.statut === 'ordre_du_jour_valide') && choisie.date >= aujourdhui
        if (!ouverte || !seanceConvient(brouillon, choisie)) return err(validation('seance', 'seance_ne_convient_pas'))
        inscription = [{ type: 'inscrit_a', cible: choisie.id, ordre: null, dureeMin: null, issue: null }]
      }
      const idAvis = await prochainId(deps.depot, 'decision')
      const ecrit = await creerAvecId(
        deps, idAvis,
        {
          id: idAvis, type: 'decision', ...brouillon, titre: `Avis d'architecture · ${trouvee.valeur.id} · ${ini.titre}`.slice(0, 200),
          decideur: e.decideur ?? null, liens: [...brouillon.liens, ...inscription],
          corps: `## Avis demandé\n\n- Initiative : ${ini.id} · ${ini.titre}\n- Revue : ${trouvee.valeur.id}\n- Instance : ${typeInstance}\n\nAvis attendu de la design authority (favorable, avec réserves, défavorable) pour cette revue.\n`,
          trace: [evenementDecision({ statut: 'brouillon' }, { date: aujourdhui, auteur }, { nature: 'transition', vers: 'soumise', motif: 'Avis demandé' })],
          creeLe: aujourdhui, creePar: auteur,
        },
        auteur,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
