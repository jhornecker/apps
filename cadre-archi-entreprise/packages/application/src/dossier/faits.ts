import { tauxAccompagnementParDefaut } from '../commandes/calendrier-initiative.ts'
import { coutsInitiative, dispositionDe, finCalendrier, nomPersonneDesignee, objetCible, QUESTIONS_QUALIFICATION, type Decision, type Application, type Gap, type Initiative, type Nc, type Regle } from '@cadre/domaine'
import { lireSource } from '../commandes/schemas.ts'
import type { DepsSchemas } from '../commandes/schemas.ts'
import type { DonneesDossier } from '../ports/rendu-documents.ts'
import { nomsDesDesignees, type DepsNoms } from '../requetes/noms.ts'

/** Objets liés à l'initiative : gaps visés (avec leur niveau), applications touchées, règles évaluées. Un lien cassé est ignoré. */
const lireObjetsLies = async (deps: DepsSchemas, i: Initiative) => {
  const gaps: Gap[] = []
  const niveaux = new Map<string, string | null>()
  const applications: { app: Application; effet: string }[] = []
  const regles: { regle: Regle; evaluation: string }[] = []
  for (const l of i.liens) {
    const visee = objetCible(l)
    if (visee === null) continue
    const o = await deps.depot.lire(visee)
    if (!o.ok) continue
    if (l.type === 'vise' && o.valeur.type === 'gap') {
      gaps.push(o.valeur)
      niveaux.set(o.valeur.id, l.niveau)
    } else if (l.type === 'touche' && o.valeur.type === 'application') applications.push({ app: o.valeur, effet: l.nature })
    else if (l.type === 'evaluee_sur' && o.valeur.type === 'regle') regles.push({ regle: o.valeur, evaluation: l.evaluation })
  }
  return { gaps, niveaux, applications, regles }
}

/** Enjeux : ceux que les gaps visés servent. */
const titresEnjeux = async (deps: DepsSchemas, gaps: readonly Gap[]): Promise<Map<string, string>> => {
  const enjeux = new Map<string, string>()
  for (const g of gaps) {
    for (const l of g.liens) {
      if (l.type !== 'sert') continue
      const e = await deps.depot.lire(l.cible)
      if (e.ok && e.valeur.type === 'enjeu') enjeux.set(e.valeur.id, e.valeur.titre)
    }
  }
  return enjeux
}

const lireSchemas = async (deps: DepsSchemas, i: Initiative): Promise<DonneesDossier['schemas'][number][]> => {
  const schemas: DonneesDossier['schemas'][number][] = []
  for (const niveau of ['c1', 'c2'] as const) {
    const s = await lireSource(deps, i, niveau)
    if (s.ok) schemas.push({ niveau, titre: s.valeur.titre, disposition: dispositionDe(s.valeur) })
  }
  return schemas
}

/** Faits d'un dossier : tout vient du dépôt, rien n'est écrit par l'assistant. Un lien cassé est ignoré. */
/** UX-E20-F07 : un seul coût, celui du budget (coût total demandé de la synthèse, avec le taux d'accompagnement de l'exercice, comme l'en-tête de la fiche) et le run, en euros ; nul si l'initiative n'est pas chiffrée. */
const coutDossier = (i: Initiative, taux: number): DonneesDossier['valeur']['cout'] => {
  const c = coutsInitiative(i, taux)
  return c.chiffre ? { build: c.build ?? 0, runAnnuel: c.runAnnuel ?? 0, devise: 'EUR' } : null
}

export const rassemblerFaits = async (
  deps: DepsSchemas & DepsNoms,
  i: Initiative,
  photographie: DonneesDossier['photographie'],
): Promise<Omit<DonneesDossier, 'narration' | 'narrationParIa'>> => {
  const { gaps, niveaux, applications, regles } = await lireObjetsLies(deps, i)
  const enjeux = await titresEnjeux(deps, gaps)
  const adrs = (await deps.depot.lister('decision')).filter((a): a is Decision => a.type === 'decision' && a.liens.some((l) => l.type === 'decide_pour' && l.cible === i.id))
  const noms = await nomsDesDesignees(deps, [i.porteur, ...adrs.map((a) => a.decideur)])
  const ncs = (await deps.depot.lister('nc')).filter((n): n is Nc => n.type === 'nc' && n.liens.some((l) => l.type === 'concerne' && l.cible === i.id))
  const schemas = await lireSchemas(deps, i)
  return {
    initiative: {
      id: i.id, titre: i.titre, categorie: i.categorie, statut: i.statut, classement: i.classement, echeance: finCalendrier(i), sponsor: i.sponsor, porteur: nomPersonneDesignee(i.porteur, noms), completude: i.completude,
    },
    photographie,
    // Seules les réponses validées par un humain entrent dans le dossier (hypothèse 9).
    qualification: QUESTIONS_QUALIFICATION.flatMap((q) => {
      const r = i.qualification[q]
      return r.valide && r.reponse !== null ? [{ question: q, reponse: r.reponse }] : []
    }),
    valeur: { cout: coutDossier(i, await tauxAccompagnementParDefaut(deps)), nature: i.valeur.nature, valeurAttendue: i.valeur.valeurAttendue, horizonMois: i.valeur.horizonMois },
    enjeux: [...enjeux].map(([id, titre]) => ({ id, titre })),
    gaps: gaps.map((g) => ({ id: g.id, titre: g.titre, niveau: niveaux.get(g.id) ?? null, priorite: g.priorite })),
    applications: applications.map(({ app, effet }) => ({ id: app.id, titre: app.titre, nature: app.nature, hebergement: app.hebergement, time: app.time, effet })),
    regles: regles.map(({ regle, evaluation }) => ({ id: regle.id, titre: regle.titre, force: regle.force, evaluation })),
    nonConformites: ncs.map((n) => ({ id: n.id, titre: n.titre, gravite: n.gravite, statut: n.statut })),
    adrs: adrs.map((a) => ({ id: a.id, titre: a.titre, statut: a.statut, decideur: nomPersonneDesignee(a.decideur, noms) ?? '' })),
    schemas,
  }
}
