import {
  err, ok, erreursSchema, libelleNormalise, miseEnPage, ContenuSchema, HAUTEUR_BOITE_EDITEUR, LARGEUR_BOITE_EDITEUR, NiveauSchema, PAS_EDITEUR, type IniId, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { DonneeAssistant, DonneeImage } from '../ports/assistant.ts'
import type { DiapositiveLue } from '../ports/rendu-documents.ts'
import { tousVisibles } from '../requetes/commun.ts'
import {
  CONSIGNE_IMPORT_MAX, IMAGE_MAX_OCTETS, MARQUES_MAX, PPTX_MAX_OCTETS, DiapositiveRelue, SortieImport, consigneImport, decoderBase64, decrireDiapositive, formatDe,
} from '../schemas/import-fichier.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, type DepsAssistant } from './appel-assistant.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import type { DepsSchemas } from './schemas.ts'

export { CONSIGNE_IMPORT_MAX, IMAGE_MAX_OCTETS, PPTX_MAX_OCTETS } from '../schemas/import-fichier.ts'

export type EntreeReconstruireSchema = {
  /** Utilisateur qui demande (trace de l'appel). */
  auteur: string
  /** Objet nommé dans la trace de l'appel (initiative, donnée maître…) ; choisi par la commande appelante. */
  objet: string
  /** Fichier lu puis oublié : jamais stocké. `diapositive` (à partir de 1, 1 par défaut) ne sert qu'à un pptx. */
  fichier: { readonly octets: Uint8Array; readonly diapositive?: number | undefined }
  /** Niveau C1/C2 : ses règles s'appliquent à la sortie ; absent (schéma hors initiative), seules la structure et les flux sont vérifiés. */
  niveau?: NiveauSchema | undefined
  consigne?: string | undefined
  /** Marques demandées (`['maitre']`) : le modèle indique les boîtes qui les portent ; rendues dans `marques`. */
  marques?: readonly string[] | undefined
}

export type ResultatReconstruction = {
  contenu: ContenuSchema
  marques: Readonly<Record<string, readonly string[]>>
  /** Clés des boîtes rapprochées d'une application du référentiel par le code. */
  rapprochees: readonly string[]
  explication: string
}

type Deps = Pick<DepsAssistant, 'assistant' | 'traces' | 'diagnostic' | 'horloge' | 'index' | 'extensions'> & Pick<DepsSchemas, 'rendu'>

const MarqueValide = z.string().regex(/^[a-z][a-z_]{0,19}$/)
const refus = (chemin: string, detail: string): Result<never, ErreurCommande> => err(validation(chemin, detail))

/** Ce que le modèle va lire : la description d'une diapositive à formes reliées, sinon une image (le fichier lui-même ou l'image incrustée). */
type Lecture = { readonly donnees: readonly DonneeAssistant[]; readonly images: readonly DonneeImage[]; readonly source: 'diapositive' | 'image' }

const lireFichier = async (deps: Pick<Deps, 'rendu'>, octets: Uint8Array, diapositive: number | undefined): Promise<Result<Lecture, ErreurCommande>> => {
  const format = formatDe(octets)
  if (format === undefined) return refus('fichier', 'fichier_non_pris_en_charge')
  if (octets.byteLength > (format === 'pptx' ? PPTX_MAX_OCTETS : IMAGE_MAX_OCTETS)) return refus('fichier', 'fichier_trop_gros')
  if (format !== 'pptx') {
    return ok({ donnees: [], images: [{ nom: 'schema', image: { type: format === 'png' ? 'image/png' : 'image/jpeg', octets } }], source: 'image' })
  }
  const numero = z.number().int().min(1).max(1000).default(1).safeParse(diapositive)
  if (!numero.success) return refus('diapositive', 'diapositive_invalide')
  const lue = await deps.rendu.lireDiapositive({ pptx: octets, diapositive: numero.data })
  if (!lue.ok) {
    const raison = lue.erreur.code === 'rendu_refuse' ? lue.erreur.raison : undefined
    return raison === undefined ? lue : refus('fichier', raison === 'diapositive_inconnue' ? 'diapositive_inconnue' : 'fichier_illisible')
  }
  // Le contenu relu d'un fichier utilisateur est borné avant tout usage.
  const relue = DiapositiveRelue.safeParse(lue.valeur)
  if (!relue.success) return refus('fichier', 'fichier_illisible')
  const diapo: DiapositiveLue = relue.data
  const reliees = diapo.connecteurs.some((c) => c.depart !== null && c.arrivee !== null)
  // Image incrustée : type reconnu à sa signature (pas au type déclaré dans le pptx) et même plafond qu'une image déposée.
  const image = [...diapo.images]
    .sort((a, b) => b.l * b.h - a.l * a.h)
    .flatMap((i) => {
      const f = formatDe(i.octets)
      return (f === 'png' || f === 'jpeg') && i.octets.byteLength <= IMAGE_MAX_OCTETS ? [{ type: f === 'png' ? 'image/png' as const : 'image/jpeg' as const, octets: i.octets }] : []
    })[0]
  const description = reliees || image === undefined ? decrireDiapositive(diapo, numero.data) : undefined
  if (description !== undefined) return ok({ donnees: [{ nom: 'diapositive', contenu: description.texte }], images: [], source: 'diapositive' })
  if (image === undefined) return refus('fichier', 'diapositive_sans_schema')
  return ok({ donnees: [], images: [{ nom: 'schema', image }], source: 'image' })
}

const arrondi = (v: number): number => Math.min(20_000, Math.max(0, Math.round(v / PAS_EDITEUR) * PAS_EDITEUR))
const seChevauchent = (a: { x: number; y: number }, b: { x: number; y: number }): boolean =>
  Math.abs(a.x - b.x) < LARGEUR_BOITE_EDITEUR && Math.abs(a.y - b.y) < HAUTEUR_BOITE_EDITEUR

/** Contenu du modèle → contenu de l'éditeur : positions bornées et arrondies ; sans position lisible pour toutes les boîtes, ou boîtes qui se recouvrent, mise en page classique. */
const contenuDe = (sortie: SortieImport): ContenuSchema | undefined => {
  const positions = sortie.boites.map((b) => (b.position === null ? null : { x: arrondi(b.position.x), y: arrondi(b.position.y) }))
  const pleines = positions.flatMap((p) => (p === null ? [] : [p]))
  const placees = pleines.length === positions.length && !pleines.some((a, i) => pleines.slice(i + 1).some((b) => seChevauchent(a, b)))
  const lu = ContenuSchema.safeParse({
    elements: sortie.boites.map((b, i) => ({ cle: b.cle, nom: b.nom, type: b.type, description: b.description, application: null, technologies: b.technologies, x: placees ? (positions[i]?.x ?? null) : null, y: placees ? (positions[i]?.y ?? null) : null })),
    relations: sortie.flux.map((f) => ({ de: f.de, vers: f.vers, libelle: f.libelle, technologie: f.technologie, mode: f.mode })),
  })
  if (!lu.success) return undefined
  return placees ? lu.data : miseEnPage(lu.data, 0)
}

/** Rapprochement par le code : titre normalisé égal à celui d'une seule application lisible ; sinon la boîte reste libre. Une personne n'en a jamais. */
const rapprocher = (contenu: ContenuSchema, applications: readonly { id: string; titre: string }[]): { contenu: ContenuSchema; rapprochees: string[] } => {
  const rapprochees: string[] = []
  const elements = contenu.elements.map((e) => {
    if (e.type === 'personne') return e
    const candidats = applications.filter((a) => libelleNormalise(a.titre) === libelleNormalise(e.nom))
    const app = candidats.length === 1 ? candidats[0] : undefined
    if (app === undefined) return e
    rapprochees.push(e.cle)
    return { ...e, application: app.id as typeof e.application }
  })
  return { contenu: { ...contenu, elements }, rapprochees }
}

/**
 * Cœur réutilisable, sans initiative ni contrôle de droit (à faire par la commande appelante) : lit une image (png, jpg ; 5 Mo) ou une
 * diapositive de pptx (20 Mo) et propose un schéma à reconstruire. Le fichier n'est jamais stocké. Le modèle ne donne que des boîtes,
 * des flux et les marques demandées, jamais d'identifiant d'application ; le code revalide tout (`ContenuSchema`, règles du niveau),
 * borne les positions et rapproche les boîtes du référentiel. Sortie invalide : refusée en entier. Sans assistant : `assistant_inactif`
 * (rien à reconstruire sans lecture). N'écrit rien ; l'appel est tracé sous `auteur` et `objet`.
 */
export const reconstruireSchema = async (deps: Deps, entree: EntreeReconstruireSchema): Promise<Result<ResultatReconstruction, ErreurCommande>> => {
  let niveau: NiveauSchema | undefined
  if (entree.niveau !== undefined) {
    const lu = NiveauSchema.safeParse(entree.niveau)
    if (!lu.success) return refus('niveau', 'niveau_inconnu')
    niveau = lu.data
  }
  const consigne = z.string().max(CONSIGNE_IMPORT_MAX).optional().safeParse(entree.consigne)
  if (!consigne.success) return refus('consigne', 'consigne_trop_longue')
  const marques = z.array(MarqueValide).max(MARQUES_MAX).safeParse(entree.marques ?? [])
  if (!marques.success) return refus('marques', 'marques_invalides')
  if (!actif(deps)) return refus('assistant', 'assistant_inactif')
  const lecture = await lireFichier(deps, entree.fichier.octets, entree.fichier.diapositive)
  if (!lecture.ok) return lecture
  const precision = consigne.data === undefined || consigne.data.trim() === '' ? [] : [{ nom: 'consigne_architecte', contenu: consigne.data.trim() }]
  const r = await appeler(
    deps, entree.auteur,
    {
      usage: 'schema_depuis_image', objet: entree.objet,
      donnees: [{ nom: 'consigne', contenu: consigneImport(niveau, marques.data, lecture.valeur.source) }, ...lecture.valeur.donnees, ...precision],
      ...(lecture.valeur.images.length === 0 ? {} : { images: lecture.valeur.images }),
    },
    SortieImport,
  )
  if (!r.ok) return err(enErreurCommande(r.erreur))
  const sortie = r.valeur.sortie
  const refuse = refus('sortie', 'sortie_assistant_invalide')
  const contenu = contenuDe(sortie)
  if (contenu === undefined) return refuse
  const cles = new Set(contenu.elements.map((e) => e.cle))
  const erreurs = niveau === undefined
    ? (cles.size !== contenu.elements.length ? ['cle_dupliquee'] : contenu.relations.some((x) => !cles.has(x.de) || !cles.has(x.vers)) ? ['relation_inconnue'] : [])
    : erreursSchema(niveau, contenu)
  if (erreurs.length > 0) return refuse
  const rendues: Record<string, readonly string[]> = {}
  for (const m of sortie.marques) {
    if (!marques.data.includes(m.marque) || Object.hasOwn(rendues, m.marque) || m.boites.some((c) => !cles.has(c))) return refuse
    rendues[m.marque] = [...new Set(m.boites)]
  }
  const applications = (await tousVisibles(deps, 'application')).map((a) => ({ id: a.id, titre: a.titre }))
  const rapproche = rapprocher(contenu, applications)
  return ok({ contenu: rapproche.contenu, marques: rendues, rapprochees: rapproche.rapprochees, explication: sortie.explication })
}

/** Fichier reçu en base64 : taille contrôlée avant le décodage (20 Mo de pptx tiennent en 27 Mo de base64), puis décodé ; jamais stocké. */
export const decoderReconstruction = (fichier: string): Result<Uint8Array, ErreurCommande> => {
  if (fichier.length > Math.ceil((PPTX_MAX_OCTETS * 4) / 3) + 8) return refus('fichier', 'fichier_trop_gros')
  const octets = decoderBase64(fichier)
  return octets === undefined ? refus('fichier', 'fichier_illisible') : ok(octets)
}

export type EntreeReconstruireDepuisFichier = {
  initiative: IniId
  niveau: z.infer<typeof NiveauSchema>
  /** Fichier en base64 (corps de la route) ; décodé ici, jamais stocké. */
  fichier: string
  diapositive?: number | undefined
  consigne?: string | undefined
}

/**
 * Refaire le schéma d'une initiative depuis une image ou une diapositive (architecte) : contrôle le droit, le niveau et l'initiative,
 * décode le fichier, puis appelle le cœur `reconstruireSchema` avec l'initiative comme objet tracé. N'écrit rien.
 */
export const reconstruireSchemaDepuisFichier =
  (deps: DepsSchemas) =>
  async (entree: EntreeReconstruireDepuisFichier): Promise<Result<ResultatReconstruction, ErreurCommande>> => {
    const acces = autoriser(deps, 'reconstruireSchemaDepuisFichier', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return refus('niveau', 'niveau_inconnu')
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    const octets = decoderReconstruction(entree.fichier)
    if (!octets.ok) return octets
    return reconstruireSchema(deps, {
      auteur: acces.valeur.id, objet: initiative.valeur.id, niveau: niveau.data, fichier: { octets: octets.valeur, diapositive: entree.diapositive }, consigne: entree.consigne,
    })
  }
