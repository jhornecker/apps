import { err, ok, type ChampSaisie, type GenreSource, type Result } from '@cadre/domaine'
import { appeler, ouvreDegrade, type DepsAssistant } from '../../commandes/appel-assistant.ts'
import type { Utilisateur } from '../../ports/identite.ts'
import type { DonneeAssistant, UsageAssistant } from '../../ports/assistant.ts'
import type { DepsChat } from '../deps.ts'
import { decrireModele, visibiliteModele, type DescriptionChampModele } from '../modele/decrire-modele.ts'
import { TYPES_LIBELLES } from '../modele/libelles-modele.ts'
import type { CibleChargee } from '../modification/planifier.ts'
import type { SourceLue } from './lire-source.ts'
import { SortieLectureSource } from './schemas.ts'
import { nomRepere, verifierLecture, type LectureVerifiee } from './verifier.ts'

/**
 * Appel du modèle d'analyse (UX-E13-L3, § 5.1) : un appel ponctuel, sans outil, dont la sortie est du JSON validé par `SortieLectureSource` et
 * **vérifiée par le code** (`verifierLecture`). Trois blocs, **tous délimités** par l'adaptateur : `consigne` (écrite par le code), `champs` (dérivé de
 * `decrireModele` filtré aux champs cibles ; **aucune valeur de la fiche**) et `source` (`[repère] texte` par passage : une donnée, jamais une instruction).
 */

export type UsageSource = Extract<UsageAssistant, 'remplir_source' | 'valeur_qualification'>

/** F07 pour la Qualification, F06 pour le reste. */
export const usageDe = (genre: GenreSource): UsageSource => (genre === 'qualification' ? 'valeur_qualification' : 'remplir_source')

export type Analyse = LectureVerifiee & { readonly modele: string; readonly versionPrompt: string }

/** Un champ cible tel que le modèle le voit : libellé, genre, unité, valeurs permises, question des ambiguïtés. Jamais une valeur de la fiche. */
const ligneChamp = (c: DescriptionChampModele): string => JSON.stringify({
  champ: c.champ, libelle: c.libelle, genre: c.genre, ...(c.unite === null ? {} : { unite: c.unite }),
  ...(c.valeurs === null ? {} : { valeurs: c.valeurs.map((v) => ({ code: v.code, libelle: v.libelle })) }),
  ...(c.ambiguites.length === 0 ? {} : { ambiguites: c.ambiguites.map((a) => a.question) }),
})

const ligneSource = (s: SourceLue, i: number): string => {
  const p = s.passages[i]
  if (p === undefined) return ''
  const validee = p.repere.genre === 'question' ? (p.repere.validee ? ' (validée)' : ' (non validée)') : ''
  return `[${nomRepere(p.repere)}]${validee} ${p.texte}`
}

const consigne = (type: CibleChargee['type'], objet: string, usage: UsageSource): string => [
  `Objet : ${TYPES_LIBELLES[type].libelle} ${objet}.`,
  usage === 'valeur_qualification'
    ? 'Propose les notes de valeur de cette initiative d\'après les réponses de sa Qualification (bloc source), pour les seuls champs du bloc champs.'
    : 'Propose les valeurs des champs du bloc champs que la source (bloc source) affirme de cet objet.',
  'Chaque proposition cite 1 à 3 extraits recopiés mot pour mot depuis le bloc source ; repere = le repère entre crochets du passage cité, ou null.',
  'Réponds uniquement par un objet JSON conforme au schéma fourni (propositions, contradictions), sans texte autour.',
].join('\n')

/**
 * Lit la source avec le modèle d'analyse et vérifie la lecture. Aucun appel n'est fait si l'assistant n'est pas actif (`assistant_inactif`).
 * Refus : `assistant_inactif`, `assistant_indisponible` (indisponibilité ou quota), `sortie_invalide` (JSON illisible ou forme invalide : rejetée
 * entière, rien n'est « réparé »), `assistant_erreur` (tout autre échec du fournisseur, sans détail).
 */
export const analyserSource = async (
  deps: DepsChat, utilisateur: Utilisateur,
  entree: { readonly objet: string; readonly cible: CibleChargee; readonly champs: readonly ChampSaisie[]; readonly demandes: readonly string[]; readonly source: SourceLue },
): Promise<Result<Analyse, { code: string }>> => {
  if (deps.assistant?.actif !== true) return err({ code: 'assistant_inactif' })
  const { cible, champs, source } = entree
  const usage = usageDe(source.genre)
  const description = await decrireModele({ ...deps, visibilite: visibiliteModele(deps, utilisateur) }, { niveau: 'type', type: cible.type })
  const noms = new Set(champs.map((c) => c.champ))
  const decrits = (description.types[0]?.modifiable ?? []).filter((c) => noms.has(c.champ))
  const donnees: DonneeAssistant[] = [
    { nom: 'consigne', contenu: consigne(cible.type, entree.objet, usage) },
    { nom: 'champs', contenu: decrits.map(ligneChamp).join('\n') },
    { nom: 'source', contenu: source.passages.map((_p, i) => ligneSource(source, i)).join('\n') },
  ]
  const r = await appeler(deps as DepsAssistant, utilisateur.id, { usage, objet: entree.objet, donnees }, SortieLectureSource)
  if (!r.ok) {
    if (ouvreDegrade(r.erreur)) return err({ code: 'assistant_indisponible' })
    return err({ code: r.erreur.code === 'assistant_erreur' ? 'assistant_erreur' : 'sortie_invalide' })
  }
  const verifiee = verifierLecture(r.valeur.sortie, source, champs, entree.demandes, cible)
  return ok({ ...verifiee, modele: r.valeur.reponse.modele.slice(0, 120), versionPrompt: r.valeur.reponse.versionPrompt.slice(0, 20) })
}
