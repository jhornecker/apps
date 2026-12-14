import { err, ok, erreursSchema, ContenuSchema, type Application, type ContenuAssistant, type ContenuSchema as Contenu, type ElementSchema, type Initiative, type NiveauSchema, type Result } from '@cadre/domaine'
import type { DonneeAssistant } from '../ports/assistant.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'

/** Faits d'une initiative utiles à un schéma, rassemblés par le code. */
export type FaitsSchema = {
  readonly initiative: Initiative
  readonly applications: readonly Application[]
  readonly gaps: readonly { readonly id: string; readonly titre: string }[]
}

const couper = (t: string, max: number): string => (t.length > max ? `${t.slice(0, max - 1)}…` : t)
/** Technologies d'une boîte liée à une application : la `stack` de la fiche, jointe par « · », coupée à 80. */
const technologiesBoite = (a: Application): string => couper(a.stack.join(' · '), 80)
const ligneApp = (a: Application): string => {
  const stack = a.stack.length > 0 ? `, ${a.stack.join('/')}` : ''
  return `${a.id} : ${a.titre} (${a.nature}, ${a.hebergement}${stack})`
}

const CONSIGNES: Readonly<Record<NiveauSchema, string>> = {
  c1: 'Niveau C1 (contexte) : exactement UN élément de type "systeme" (le système étudié, celui de l\'initiative) ; autour de lui, les personnes ("personne") et les systèmes voisins ("externe"). Aucun conteneur.',
  c2: 'Niveau C2 (conteneurs) : au moins un conteneur du système étudié, de type "application", "base" ou "composant" ; autour, les personnes ("personne") et les systèmes extérieurs ("externe"). Une relation relie deux éléments par leurs clés.',
}

/** Données délimitées envoyées au modèle : consigne écrite par le code, faits, précision libre de l'architecte (une donnée comme les autres). */
export const donneesSchema = (niveau: NiveauSchema, faits: FaitsSchema, precision: string | undefined): readonly DonneeAssistant[] => {
  const i = faits.initiative
  const q = Object.entries(i.qualification)
    .filter(([, r]) => r.reponse !== null)
    .map(([cle, r]) => `${cle} : ${couper(r.reponse ?? '', 600)}`)
  const lignes = [
    `Initiative ${i.id} : ${i.titre} (${i.categorie}, statut ${i.statut})`,
    ...(i.corps.trim() === '' ? [] : [`Description : ${couper(i.corps.trim(), 2000)}`]),
    ...faits.gaps.map((g) => `Gap visé ${g.id} : ${g.titre}`),
    ...faits.applications.map((a) => `Application touchée ${ligneApp(a)}`),
    ...q.map((l) => `Qualification — ${l}`),
  ]
  return [
    { nom: 'consigne', contenu: `${CONSIGNES[niveau]}\nCe niveau : ${niveau}. Clés : minuscules, chiffres et _ (32 caractères au plus). Un élément qui représente une application du référentiel porte son ID dans "application" (sinon null). Types autorisés : personne, systeme, externe, application, base, composant.` },
    { nom: 'faits', contenu: lignes.join('\n') },
    ...(precision === undefined || precision.trim() === '' ? [] : [{ nom: 'precision_architecte', contenu: couper(precision.trim(), 1000) }]),
  ]
}

/**
 * Éléments qui représentent une application : nom et description viennent du référentiel (faits), pas du modèle.
 * `connues` : applications du référentiel par ID.
 */
export const ancrerApplications = (contenu: ContenuAssistant, connues: ReadonlyMap<string, Application>): Result<Contenu, ErreurCommande> => {
  const elements: ContenuAssistant['elements'] = []
  for (const e of contenu.elements) {
    if (e.application === null) {
      elements.push(e)
      continue
    }
    const app = connues.get(e.application)
    if (app === undefined) return err(validation('sortie', 'sortie_assistant_invalide'))
    const technologies = technologiesBoite(app)
    elements.push({
      ...e, nom: couper(app.titre, 80), description: e.description === '' ? couper(`${app.nature} · ${app.hebergement}`, 240) : e.description,
      technologies: technologies === '' ? e.technologies : technologies,
    })
  }
  const resultat = ContenuSchema.safeParse({ elements, relations: contenu.relations })
  return resultat.success ? ok(resultat.data) : err(validation('sortie', 'sortie_assistant_invalide'))
}

/** Contenu cohérent avec le niveau, sinon refus (la sortie du modèle n'est jamais réparée). */
export const verifierContenu = (niveau: NiveauSchema, contenu: Contenu): Result<Contenu, ErreurCommande> =>
  erreursSchema(niveau, contenu).length === 0 ? ok(contenu) : err(validation('sortie', 'sortie_assistant_invalide'))

/** Squelette du mode dégradé : pré-rempli des faits, à compléter par l'architecte. */
export const squelette = (niveau: NiveauSchema, faits: FaitsSchema): Contenu => {
  const utilisateurs: ElementSchema = { cle: 'utilisateurs', nom: 'Utilisateurs', type: 'personne', description: '', application: null, technologies: '', x: null, y: null }
  const cle = (n: number): string => `app_${String(n + 1)}`
  const decrit = (a: Application): string => {
    const stack = a.stack.length > 0 ? ` · ${a.stack.join(', ')}` : ''
    return couper(`${a.nature} · ${a.hebergement}${stack}`, 240)
  }
  const apps = faits.applications.slice(0, 30)
  if (niveau === 'c1') {
    const elements: ElementSchema[] = [
      utilisateurs,
      { cle: 'systeme', nom: couper(faits.initiative.titre, 80), type: 'systeme', description: '', application: null, technologies: '', x: null, y: null },
      ...apps.map((a, n): ElementSchema => ({ cle: cle(n), nom: couper(a.titre, 80), type: 'externe', description: decrit(a), application: a.id, technologies: technologiesBoite(a), x: null, y: null })),
    ]
    return {
      elements,
      relations: [
        { de: 'utilisateurs', vers: 'systeme', libelle: 'utilise', technologie: '', mode: null },
        ...apps.map((_, n) => ({ de: 'systeme', vers: cle(n), libelle: 'échange avec', technologie: '', mode: null })),
      ],
    }
  }
  const conteneurs: ElementSchema[] =
    apps.length === 0
      ? [{ cle: 'solution', nom: couper(faits.initiative.titre, 80), type: 'composant', description: '', application: null, technologies: '', x: null, y: null }]
      : apps.map((a, n): ElementSchema => ({ cle: cle(n), nom: couper(a.titre, 80), type: 'application', description: decrit(a), application: a.id, technologies: technologiesBoite(a), x: null, y: null }))
  return {
    elements: [utilisateurs, ...conteneurs],
    relations: conteneurs.map((c) => ({ de: 'utilisateurs', vers: c.cle, libelle: 'utilise', technologie: '', mode: null })),
  }
}
