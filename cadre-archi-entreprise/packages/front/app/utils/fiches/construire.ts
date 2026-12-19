import { configurationDe } from './configuration'
import type { ChampConfig, ChampVue, FicheApi, FicheVue, GroupeCiteVue, LigneLienVue, LienApi, ResumeApi, SectionConfig, SectionVue, Valeur } from './types'
import { typeDeId } from '~/utils/ids'
import { LISTES_INVERSES } from '~/utils/liens'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { estAnnuaire, libellePersonne, nomAffiche, type NomsApi } from '~/utils/personnes'

const valeurDe = (source: Readonly<Record<string, unknown>>, cle: string, noms?: NomsApi): Valeur => {
  // Colonne composée d'un lien `modifie` : champ et valeur ensemble.
  if (cle === 'modification') return `${String(source['champ'] ?? '')}|${typeof source['valeur'] === 'string' ? source['valeur'] : ''}`
  const v = source[cle]
  if (v === null || v === undefined) return undefined
  // Responsable : un identifiant d'annuaire rend le nom ; un texte libre ou un identifiant inconnu reste tel quel.
  // Auteur d'un geste (validée par, …) : son nom aussi (LLD annuaire-partout-suite § 2.1).
  if (typeof v === 'string' && (cle.startsWith('responsable') || cle === 'validePar' || cle === 'decideur' || cle === 'animateur' || cle === 'porteur')) return libellePersonne(v, noms)
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return v
  // Personne désignée par l'annuaire : son nom (repli sur l'identifiant).
  if (estAnnuaire(v)) return nomAffiche(noms, v.annuaire)
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v
  // Liste de personnes désignées (membres d'une instance) : chacune par son nom, le texte libre tel quel.
  if (Array.isArray(v) && v.every((x) => typeof x === 'string' || estAnnuaire(x))) return v.map((x) => libellePersonne(x, noms))
  return undefined
}

const vide = (v: Valeur): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)

const champs = (config: readonly ChampConfig[], source: Readonly<Record<string, unknown>>, garderVides: boolean, noms?: NomsApi): ChampVue[] =>
  config.map((c) => ({ ...c, valeur: valeurDe(source, c.cle, noms) })).filter((c) => garderVides || !vide(c.valeur))

const ligne = (cible: ResumeApi | null, id: string, lien: LienApi, colonnes: readonly ChampConfig[], rendu?: { criticite?: string | null; time?: string | null }): LigneLienVue => ({
  id,
  type: cible?.type ?? typeDeId(id),
  titre: cible?.titre ?? null,
  statut: cible?.statut ?? null,
  atteignables: cible?.statutsAtteignables ?? [],
  lien,
  // Les colonnes d'attributs de lien gardent leurs vides : la cellule reste alignée.
  champs: champs(colonnes, lien, true),
  ...(rendu !== undefined && (rendu.criticite !== undefined || rendu.time !== undefined) ? { application: { criticite: rendu.criticite ?? null, time: rendu.time ?? null } } : {}),
})

const correspond = (s: SectionConfig, lien: LienApi, type: TypeObjet | undefined): boolean =>
  lien.type === s.type && (s.cibles === undefined || (type !== undefined && s.cibles.includes(type)))

/** Ce que l'utilisateur peut gérer dans cette section : le lien annoncé par le serveur, restreint aux cibles que la section affiche. */
const gerables = (s: SectionConfig, fiche: FicheApi): { lien: string; cibles: readonly TypeObjet[] } | undefined => {
  const annonce = fiche.liensGerables?.find((l) => l.lien === s.type)
  if (annonce === undefined) return undefined
  const cibles = annonce.cibles.filter((c) => s.cibles === undefined || s.cibles.includes(c))
  return cibles.length === 0 ? undefined : { lien: annonce.lien, cibles }
}

/**
 * Liste dont le lien est porté par l'autre objet (ADR inscrits d'une revue) : gérable dès que l'utilisateur peut gérer cet objet
 * dans son état actuel (le serveur annonce `liensGerables` non vide) ; le serveur revalide chaque écriture.
 */
const inverse = (s: SectionConfig, fiche: FicheApi): { lien: string; cibles: readonly TypeObjet[]; inverse: true } | undefined =>
  s.sens === 'entrant' && s.cle in LISTES_INVERSES && ((fiche.liensGerables?.length ?? 0) > 0 || (LISTES_INVERSES[s.cle]?.sansLienPropre === true && (fiche.modifiable?.length ?? 0) > 0)) ? { lien: s.type, cibles: s.cibles ?? [], inverse: true } : undefined

/**
 * Modèle d'affichage d'une fiche : applique la configuration du type à la réponse de `LireFiche`. Pure, sans Vue :
 * c'est ici que se décide ce qui est affiché. Les liens entrants détaillés par une section « cité par » de la
 * configuration y restent ; tous les autres vont dans le groupe générique « cité par » : aucun lien entrant n'est perdu.
 */
export const construireFiche = (fiche: FicheApi): FicheVue => {
  const { objet } = fiche
  const config = configurationDe(objet.type)
  const sections: SectionVue[] = config.sections.map((s) => {
    const colonnes = s.colonnes ?? []
    const lignes =
      s.sens === 'sortant'
        ? fiche.sortants.filter((x) => correspond(s, x.lien, x.cible?.type ?? typeDeId(x.lien.cible))).map((x) => ligne(x.cible, x.lien.cible, x.lien, colonnes, x))
        : fiche.entrants.filter((x) => correspond(s, x.lien, x.source.type)).map((x) => ligne(x.source, x.source.id, x.lien, colonnes))
    const gerable = s.sens === 'sortant' ? gerables(s, fiche) : inverse(s, fiche)
    return { cle: s.cle, sens: s.sens, colonnes, lignes, ...(gerable === undefined ? {} : { gerable }) }
  })
  // Liens sortants hors configuration : section par défaut par type de lien (un type sans configuration n'est jamais muet).
  const connus = new Set(config.sections.filter((s) => s.sens === 'sortant').map((s) => s.type))
  for (const type of [...new Set(fiche.sortants.map((x) => x.lien.type))].filter((t) => !connus.has(t))) {
    sections.push({
      cle: `sortant_${type}`,
      sens: 'sortant',
      colonnes: [],
      lignes: fiche.sortants.filter((x) => x.lien.type === type).map((x) => ligne(x.cible, x.lien.cible, x.lien, [])),
    })
  }
  const detailles = config.sections.filter((s) => s.sens === 'entrant')
  const citePar = new Map<TypeObjet, LigneLienVue[]>()
  for (const e of fiche.entrants) {
    if (detailles.some((s) => correspond(s, e.lien, e.source.type))) continue
    const groupe = citePar.get(e.source.type) ?? []
    groupe.push(ligne(e.source, e.source.id, e.lien, []))
    citePar.set(e.source.type, groupe)
  }
  const groupes: GroupeCiteVue[] = [...citePar].map(([type, lignes]) => ({ type, lignes }))
  return {
    id: objet.id,
    type: objet.type,
    titre: objet.titre,
    statut: objet.statut,
    bandeau: champs(config.bandeau, objet, false, fiche.noms),
    attributs: champs(config.attributs, objet, false, fiche.noms),
    corps: typeof objet.corps === 'string' && objet.corps.trim() !== '' ? objet.corps : null,
    sections,
    citePar: groupes,
    commentaires: objet.commentaires ?? [],
    piecesJointes: objet.piecesJointes ?? [],
    brut: objet,
    modifiable: fiche.modifiable ?? [],
    statutsAtteignables: fiche.statutsAtteignables ?? [],
    empreinte: fiche.empreinte ?? null,
    noms: fiche.noms ?? {},
    hierarchie: fiche.hierarchie ?? null,
    calendrier: fiche.calendrier ?? null,
    calcules: fiche.calcules ?? {},
    maturiteChiffrage: fiche.maturiteChiffrage ?? null,
    qualificationDeduite: fiche.qualificationDeduite ?? {},
    etats: fiche.etats ?? null,
    alertesLiens: fiche.alertesLiens ?? [],
    finDeSupport: fiche.finDeSupport ?? null,
    gestesEnjeu: fiche.gestesEnjeu ?? null,
    notations: fiche.notations ?? null,
    depreciation: fiche.depreciation ?? null,
  }
}
