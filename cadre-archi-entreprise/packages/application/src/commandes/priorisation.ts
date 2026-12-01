import {
  changementsClassement, classementEnVigueur, CodeParametre, construireClassement, err, IniId, ok, verifierClassement,
  type ChangementClassement, type Decision, type ErreurClassement, type Lien, type PositionClassement, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { brouillonOuvert, chargerPriorisation, classementDeDecision, type DonneesPriorisation } from '../requetes/priorisation.ts'
import type { DepsCompositions } from '../requetes/compositions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, creerAvecId, enEcriture, enregistrer, prochainId, validation, type ErreurCommande } from './commun.ts'
import { soumettreDecision } from './decisions.ts'

export type DepsPriorisationCmd = DepsAssistant & Pick<DepsCompositions, 'portefeuilles' | 'compositions'>

const DECIDEUR = 'comite_portefeuille'
const TITRE_ARGUMENTAIRE = '## Argumentaire'

type Classement = { readonly ordre: readonly string[]; readonly declasses: readonly { readonly id: string; readonly priorite: 'p2' | 'p3' }[] }

const ClassementEntree = z.strictObject({
  portefeuille: CodeParametre,
  ordre: z.array(IniId).min(1).max(500),
  declasses: z.array(z.strictObject({ id: IniId, priorite: z.enum(['p2', 'p3']) })).max(500).default([]),
})
export type EntreeEnregistrerBrouillonPriorisation = z.input<typeof ClassementEntree>

const erreurDe = (e: ErreurClassement): ErreurCommande => validation('classement', e)

/** Section « Argumentaire » d'un corps (texte rédigé par l'assistant), à conserver quand le classement ne change pas. */
const argumentaireDe = (corps: string): string | null => {
  const i = corps.indexOf(`\n${TITRE_ARGUMENTAIRE}`)
  const apres = i === -1 ? -1 : i + 1
  const debut = corps.startsWith(TITRE_ARGUMENTAIRE) ? 0 : apres
  return debut === -1 ? null : corps.slice(debut).trimEnd()
}

const nomme = (d: DonneesPriorisation, id: string): string => `${id} · ${d.initiatives.find((i) => i.id === id)?.titre ?? id}`

const phrase = (d: DonneesPriorisation, c: ChangementClassement): string => {
  const r = (n: number | null): string => (n === null ? '?' : String(n))
  const base = `- ${nomme(d, c.id)} : `
  switch (c.nature) {
    case 'classee': return `${base}classée au rang ${r(c.apres.rang)}`
    case 'monte': return `${base}monte du rang ${r(c.avant.rang)} au rang ${r(c.apres.rang)}`
    case 'descend': return `${base}descend du rang ${r(c.avant.rang)} au rang ${r(c.apres.rang)}`
    case 'promue': return `${base}promue de ${c.avant.priorite.toUpperCase()} en P1, au rang ${r(c.apres.rang)}`
    case 'declassee': {
      const rangAvant = c.avant.rang === null ? '' : ` (rang ${String(c.avant.rang)})`
      return `${base}déclassée de ${c.avant.priorite.toUpperCase()}${rangAvant} en ${c.apres.priorite.toUpperCase()}`
    }
  }
}

/** Corps d'une décision de priorisation : le classement précédent, le classement proposé et les changements, **faits posés par le code**. */
export const corpsPriorisation = (d: DonneesPriorisation, portefeuille: string, c: Classement, argumentaire: string | null): string => {
  const vigueur = classementEnVigueur(d.initiatives, portefeuille)
  const avant = [...vigueur.classees.map((i, k) => `${String(k + 1)}. ${nomme(d, i.id)} (rang ${String(i.rang ?? '')})`), ...vigueur.nonClassees.map((i) => `- ${nomme(d, i.id)} (P1 non classée)`)]
  const apres = [...c.ordre.map((id, k) => `${String(k + 1)}. ${nomme(d, id)}`), ...c.declasses.map((x) => `- ${nomme(d, x.id)} (déclassée en ${x.priorite.toUpperCase()})`)]
  const changements = changementsClassement(construireClassement(c.ordre, c.declasses), d.initiatives).map((x) => phrase(d, x))
  return [
    `## Classement précédent (${portefeuille})`, '', ...(avant.length === 0 ? ['Aucune P1.'] : avant), '',
    '## Classement proposé', '', ...apres, '',
    '## Changements', '', ...(changements.length === 0 ? ['Aucun changement.'] : changements), '',
    ...(argumentaire === null ? [] : [argumentaire, '']),
  ].join('\n')
}

/** Liens `priorise` d'un classement : priorité et rang proposés, classement précédent en contexte. */
const liensPriorise = (d: DonneesPriorisation, positions: readonly PositionClassement[]): Lien[] =>
  positions.map((p) => {
    const ini = d.initiatives.find((i) => i.id === p.id)
    return { type: 'priorise', cible: p.id as IniId, priorite: p.priorite, rang: p.rang, prioriteAvant: ini?.priorite ?? null, rangAvant: ini?.rang ?? null }
  })

const memeClassement = (a: Classement, b: Classement): boolean =>
  a.ordre.join() === b.ordre.join() && a.declasses.map((x) => `${x.id}:${x.priorite}`).sort((x, y) => Number(x > y) - Number(x < y)).join() === b.declasses.map((x) => `${x.id}:${x.priorite}`).sort((x, y) => Number(x > y) - Number(x < y)).join()

/**
 * Crée ou remplace le **brouillon de priorisation** du portefeuille (une décision `priorisation` en `brouillon`, instance par défaut : le
 * comité du portefeuille). **Aucun effet sur les rangs en vigueur** (RG-PRI-03). Sans l'appel de l'assistant, le corps est posé par le code.
 * Sous exclusivité : lecture de l'état, contrôle du classement, écriture.
 */
const ecrireBrouillon = (
  deps: DepsPriorisationCmd,
  auteur: string,
  portefeuille: string,
  c: Classement,
  assistant: { readonly argumentaire: string } | null,
): Promise<Result<Decision, ErreurCommande>> =>
  enEcriture(async () => {
    const donnees = await chargerPriorisation(deps)
    if (!donnees.ok) return donnees
    const d = donnees.valeur
    const positions = construireClassement(c.ordre, c.declasses)
    const invalide = verifierClassement(positions, d.initiatives, portefeuille)
    if (invalide !== null) return err(erreurDe(invalide))
    const existant = brouillonOuvert(d.decisions, portefeuille)
    // Un classement modifié à la main invalide l'argumentaire rédigé pour le précédent ; sans changement, il est conservé.
    const inchange = existant !== undefined && memeClassement(classementDeDecision(existant), c)
    let argumentaire: string | null
    if (assistant === null) argumentaire = inchange && existant !== undefined ? argumentaireDe(existant.corps) : null
    else argumentaire = assistant.argumentaire
    const generePar = assistant !== null || (inchange && existant?.generePar === 'assistant') ? ('assistant' as const) : null
    const corps = corpsPriorisation(d, portefeuille, c, argumentaire)
    const liens = [...(existant?.liens.filter((l) => l.type !== 'priorise') ?? []), ...liensPriorise(d, positions)]
    const nouvelId = await prochainId(deps.depot, 'decision')
    const ecrit =
      existant === undefined
        ? await creerAvecId(
            deps, nouvelId,
            {
              id: nouvelId, type: 'decision', typeDecision: 'priorisation', statut: 'brouillon', titre: `Priorisation ${portefeuille} · ${deps.horloge.aujourdhui()}`, decideur: DECIDEUR,
              portefeuille, corps, liens, generePar, creeLe: deps.horloge.aujourdhui(), creePar: auteur,
            },
            auteur,
          )
        : await enregistrer(deps, { ...existant, corps, liens, generePar }, auteur)
    return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
  })

/** Enregistre le classement de travail du portefeuille comme brouillon de priorisation (créé ou remplacé). */
export const enregistrerBrouillonPriorisation =
  (deps: DepsPriorisationCmd) =>
  async (entree: EntreeEnregistrerBrouillonPriorisation): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerBrouillonPriorisation')
    if (!acces.ok) return acces
    const lu = ClassementEntree.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    return ecrireBrouillon(deps, acces.valeur.id, lu.data.portefeuille, { ordre: lu.data.ordre, declasses: lu.data.declasses }, null)
  }

/**
 * Valide le brouillon : rafraîchit le classement précédent et les changements (l'état a pu bouger depuis l'enregistrement), puis soumet la
 * décision, qui est **inscrite à la prochaine séance** de l'instance du portefeuille (sans séance : alerte `aucune_seance_prevue`, aucun
 * refus). Les rangs ne changent qu'à l'acceptation (`deciderAdr`).
 */
export const validerBrouillonPriorisation =
  (deps: DepsPriorisationCmd) =>
  async (entree: { id: string; motif?: string | undefined }): Promise<Result<Decision, ErreurCommande>> => {
    const acces = autoriser(deps, 'validerBrouillonPriorisation', entree.id)
    if (!acces.ok) return acces
    const id = z.string().regex(/^(?:DEC|ADR)-\d{3,}$/).safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const lue = await charger(deps.depot, id.data as Decision['id'], 'decision')
    if (!lue.ok) return lue
    const brouillon = lue.valeur
    if (brouillon.typeDecision !== 'priorisation') return err(validation('typeDecision', 'type_attendu_priorisation'))
    if (brouillon.statut !== 'brouillon') return err({ code: 'etat_incompatible', id: brouillon.id, statut: brouillon.statut })
    if (brouillon.portefeuille === null) return err(validation('portefeuille', 'requis'))
    const portefeuille = brouillon.portefeuille
    const rafraichi = await enEcriture(async () => {
      const donnees = await chargerPriorisation(deps)
      if (!donnees.ok) return donnees
      const c = classementDeDecision(brouillon)
      const positions = construireClassement(c.ordre, c.declasses)
      const invalide = verifierClassement(positions, donnees.valeur.initiatives, portefeuille)
      if (invalide !== null) return err(erreurDe(invalide))
      const corps = corpsPriorisation(donnees.valeur, portefeuille, c, argumentaireDe(brouillon.corps))
      const ecrit = await enregistrer(deps, { ...brouillon, corps, liens: [...brouillon.liens.filter((l) => l.type !== 'priorise'), ...liensPriorise(donnees.valeur, positions)] }, acces.valeur.id)
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
    if (!rafraichi.ok) return rafraichi
    return soumettreDecision(deps)({ id: rafraichi.valeur.id, motif: entree.motif })
  }

// --- IA : classement argumenté et argumentaire (brouillons) ---

export type ResultatIaPriorisation = {
  readonly decision: Decision | null
  /** `propose` : brouillon écrit par l'assistant (à relire) ; `indisponible` : mode dégradé, rien n'est écrit. */
  readonly mode: 'propose' | 'indisponible'
}

/** Faits d'un portefeuille donnés au modèle : posés par le code, jamais calculés par lui. */
const faitsPortefeuille = (d: DonneesPriorisation, portefeuille: string): string => {
  const v = classementEnVigueur(d.initiatives, portefeuille)
  return [...v.classees, ...v.nonClassees]
    .map((i) => {
      const l = d.lignes.get(i.id)
      const periode = l?.periode === null || l === undefined ? 'non placée' : `${l.periode.debut} à ${l.periode.fin}`
      return [
        `${i.id} | ${i.titre} | statut ${i.statut} | rang en vigueur ${i.rang === null ? 'aucun' : String(i.rang)}`,
        `valeur ${l?.valeur.nature.join('+') || 'inconnue'} ${l?.valeur.valeurAttendue ?? ''}`.trim(),
        `période ${periode}`,
        `prérequis ${(d.contexte.prerequis.get(i.id) ?? []).join(',') || 'aucun'}`,
        `adhérence ${String(l?.scoreAdherence ?? 0)}`, `décisions bloquantes ${String(l?.decisionsBloquantes ?? 0)}`,
        `wsjf ${l?.wsjf.score === null || l === undefined ? 'non noté' : String(l.wsjf.score)}`,
      ].join(' | ')
    })
    .join('\n')
}

const SortieArgumentaire = z.object({ argumentaire: z.string().trim().min(1).max(4000) })

/**
 * Classement argumenté proposé par l'assistant (point de départ seulement) : les P1 du portefeuille dans l'ordre qu'il suggère, avec un
 * argument chacune, écrits dans le **brouillon** (`generePar: assistant`). La sortie est rejetée en entier si elle cite une initiative
 * inconnue ou en double, ou en oublie une. Sans assistant : mode `indisponible`, rien n'est écrit. Les chiffres viennent du code.
 */
export const proposerClassement =
  (deps: DepsPriorisationCmd) =>
  async (entree: { portefeuille: string }): Promise<Result<ResultatIaPriorisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerClassement')
    if (!acces.ok) return acces
    const portefeuille = CodeParametre.safeParse(entree.portefeuille)
    if (!portefeuille.success) return err(validation('portefeuille', 'valeur_invalide'))
    if (!actif(deps)) return ok({ decision: null, mode: 'indisponible' })
    const donnees = await chargerPriorisation(deps)
    if (!donnees.ok) return donnees
    const d = donnees.valeur
    const v = classementEnVigueur(d.initiatives, portefeuille.data)
    const connues = [...v.classees, ...v.nonClassees].map((i) => i.id as string)
    if (connues.length === 0) return err(validation('portefeuille', 'aucune_p1'))
    const Sortie = z
      .object({
        classement: z.array(z.object({ id: IniId, argument: z.string().trim().min(1).max(1000) })).min(1).max(500),
        synthese: z.string().trim().min(1).max(2000),
      })
      .superRefine((s, ctx) => {
        const ids = s.classement.map((x) => x.id as string)
        if (new Set(ids).size !== ids.length || ids.length !== connues.length || !ids.every((x) => connues.includes(x))) ctx.addIssue({ code: 'custom', message: 'classement_incoherent' })
      })
    const r = await appeler(deps, acces.valeur.id, { usage: 'proposer_classement', objet: portefeuille.data, donnees: [{ nom: 'faits', contenu: faitsPortefeuille(d, portefeuille.data) }] }, Sortie)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ decision: null, mode: 'indisponible' }) : err(enErreurCommande(r.erreur))
    const sortie = r.valeur.sortie
    const argumentaire = [TITRE_ARGUMENTAIRE, '', sortie.synthese, '', ...sortie.classement.map((x) => `- ${x.id} : ${x.argument}`)].join('\n')
    const ecrit = await ecrireBrouillon(deps, acces.valeur.id, portefeuille.data, { ordre: sortie.classement.map((x) => x.id), declasses: [] }, { argumentaire })
    return ecrit.ok ? ok({ decision: ecrit.valeur, mode: 'propose' }) : ecrit
  }

/**
 * L'assistant rédige l'**argumentaire** du corps d'un brouillon de priorisation, à partir des changements calculés par le code. Section
 * « Argumentaire » remplacée ; `generePar: assistant`. Réservé aux brouillons ; sans assistant, mode `indisponible`.
 */
export const redigerPriorisation =
  (deps: DepsPriorisationCmd) =>
  async (entree: { id: string }): Promise<Result<ResultatIaPriorisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerPriorisation', entree.id)
    if (!acces.ok) return acces
    const id = z.string().regex(/^(?:DEC|ADR)-\d{3,}$/).safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const lue = await charger(deps.depot, id.data as Decision['id'], 'decision')
    if (!lue.ok) return lue
    const brouillon = lue.valeur
    if (brouillon.typeDecision !== 'priorisation') return err(validation('typeDecision', 'type_attendu_priorisation'))
    if (brouillon.statut !== 'brouillon') return err({ code: 'etat_incompatible', id: brouillon.id, statut: brouillon.statut })
    if (!actif(deps)) return ok({ decision: null, mode: 'indisponible' })
    const portefeuille = brouillon.portefeuille
    if (portefeuille === null) return err(validation('portefeuille', 'requis'))
    const donnees = await chargerPriorisation(deps)
    if (!donnees.ok) return donnees
    const c = classementDeDecision(brouillon)
    const faits = `${corpsPriorisation(donnees.valeur, portefeuille, c, null)}\n\n${faitsPortefeuille(donnees.valeur, portefeuille)}`
    const r = await appeler(deps, acces.valeur.id, { usage: 'rediger_priorisation', objet: brouillon.id, donnees: [{ nom: 'faits', contenu: faits }] }, SortieArgumentaire)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ decision: null, mode: 'indisponible' }) : err(enErreurCommande(r.erreur))
    const ecrit = await ecrireBrouillon(deps, acces.valeur.id, portefeuille, c, { argumentaire: `${TITRE_ARGUMENTAIRE}\n\n${r.valeur.sortie.argumentaire}` })
    return ecrit.ok ? ok({ decision: ecrit.valeur, mode: 'propose' }) : ecrit
  }
