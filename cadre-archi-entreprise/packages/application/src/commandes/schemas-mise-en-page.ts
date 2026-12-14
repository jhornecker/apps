import {
  err, ok, miseEnPage, erreursSchema, CleElement, ContenuSchema, NiveauSchema, HAUTEUR_BOITE_EDITEUR, LARGEUR_BOITE_EDITEUR, PAS_EDITEUR, type IniId, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { DonneeAssistant } from '../ports/assistant.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import type { DepsSchemas } from './schemas.ts'

const CONSIGNE_MAX = 500
const COORDONNEE_MAX = 20_000
const POSITIONS_MAX = 40

const Position = z.strictObject({
  cle: CleElement,
  x: z.number().int().min(0).max(COORDONNEE_MAX),
  y: z.number().int().min(0).max(COORDONNEE_MAX),
})
export type PositionSchema = z.infer<typeof Position>

/** Sortie du modèle : des positions et une explication courte, rien d'autre (aucune boîte ni aucun flux). */
const SortieMiseEnPage = z.strictObject({
  positions: z.array(z.strictObject({ cle: CleElement, x: z.number().min(0).max(COORDONNEE_MAX), y: z.number().min(0).max(COORDONNEE_MAX) })).max(POSITIONS_MAX),
  explication: z.string().trim().max(400),
})

export type EntreeProposerMiseEnPage = {
  initiative: IniId
  niveau: z.infer<typeof NiveauSchema>
  contenu: ContenuSchema
  consigne?: string | undefined
  precedente?: readonly PositionSchema[] | undefined
}
export type ResultatMiseEnPage = { degrade: boolean; positions: readonly PositionSchema[]; explication: string }

const CONSIGNE_CODE =
  'Place chaque boîte du schéma : personnes à gauche, système étudié au centre, systèmes externes à droite, dans le sens des flux. ' +
  `Chaque boîte mesure ${String(LARGEUR_BOITE_EDITEUR)} sur ${String(HAUTEUR_BOITE_EDITEUR)} (x et y désignent son coin haut gauche), ` +
  `aucune boîte n'en recouvre une autre, x et y sont des multiples de ${String(PAS_EDITEUR)} entre 0 et ${String(COORDONNEE_MAX)}, ` +
  'les libellés des flux doivent rester lisibles. Ne renvoie que les positions des clés fournies : n\'ajoute, ne retire ni ne modifie aucune boîte ni aucun flux.'

const donneesDe = (e: { contenu: ContenuSchema; consigne: string | undefined; precedente: readonly PositionSchema[] | undefined }): readonly DonneeAssistant[] => [
  { nom: 'consigne', contenu: CONSIGNE_CODE },
  { nom: 'boites', contenu: e.contenu.elements.map((x) => `${x.cle} | ${x.type} | ${x.nom}`).join('\n') },
  { nom: 'flux', contenu: e.contenu.relations.map((r) => `${r.de} > ${r.vers}`).join('\n') },
  ...(e.consigne === undefined || e.consigne.trim() === '' ? [] : [{ nom: 'consigne_architecte', contenu: e.consigne.trim() }]),
  ...(e.precedente === undefined || e.precedente.length === 0
    ? []
    : [{ nom: 'disposition_precedente', contenu: `Propose une disposition différente de celle-ci :\n${e.precedente.map((p) => `${p.cle} : ${String(p.x)}, ${String(p.y)}`).join('\n')}` }]),
]

const arrondi = (v: number): number => Math.round(v / PAS_EDITEUR) * PAS_EDITEUR

const seChevauchent = (a: PositionSchema, b: PositionSchema): boolean =>
  Math.abs(a.x - b.x) < LARGEUR_BOITE_EDITEUR && Math.abs(a.y - b.y) < HAUTEUR_BOITE_EDITEUR

/** Garde-fous du code : mêmes clés exactement, positions arrondies au pas, aucun chevauchement. Toute la sortie est refusée au moindre écart. */
const verifier = (contenu: ContenuSchema, sortie: z.infer<typeof SortieMiseEnPage>): Result<readonly PositionSchema[], ErreurCommande> => {
  const refus = err(validation('sortie', 'sortie_assistant_invalide'))
  const attendues = new Set(contenu.elements.map((x) => x.cle))
  const vues = new Set(sortie.positions.map((p) => p.cle))
  if (vues.size !== sortie.positions.length || vues.size !== attendues.size || [...vues].some((c) => !attendues.has(c))) return refus
  const parCle = new Map(sortie.positions.map((p) => [p.cle, { cle: p.cle, x: arrondi(p.x), y: arrondi(p.y) }]))
  const positions = contenu.elements.flatMap((x) => parCle.get(x.cle) ?? [])
  for (let i = 0; i < positions.length; i++) {
    for (let j = i + 1; j < positions.length; j++) {
      const a = positions[i]
      const b = positions[j]
      if (a !== undefined && b !== undefined && seChevauchent(a, b)) return refus
    }
  }
  return ok(positions)
}

/** Mise en page classique : variante 0, ou 1 quand la disposition précédente est déjà la variante 0 (l'« autre proposition » diffère toujours). */
const miseEnPageClassique = (contenu: ContenuSchema, precedente: readonly PositionSchema[] | undefined): readonly PositionSchema[] => {
  const versPositions = (c: ContenuSchema): PositionSchema[] => c.elements.flatMap((x) => (x.x === null || x.y === null ? [] : [{ cle: x.cle, x: x.x, y: x.y }]))
  const zero = versPositions(miseEnPage(contenu, 0))
  const memeQuePrecedente = precedente !== undefined && precedente.length === zero.length && zero.every((p) => precedente.some((q) => q.cle === p.cle && q.x === p.x && q.y === p.y))
  return memeQuePrecedente ? versPositions(miseEnPage(contenu, 1)) : zero
}

export type EntreeMiseEnPage = {
  /** Utilisateur qui demande (trace de l'appel). */
  auteur: string
  /** Objet nommé dans la trace de l'appel (initiative, donnée maître…) ; choisi par la commande appelante. */
  objet: string
  contenu: ContenuSchema
  /** Niveau C1/C2 : ses règles s'appliquent au contenu ; absent (schéma hors initiative), seules la structure et les flux sont vérifiés. */
  niveau?: z.infer<typeof NiveauSchema> | undefined
  consigne?: string | undefined
  precedente?: readonly PositionSchema[] | undefined
}

/** Contrôle structurel sans niveau : clés uniques et flux entre clés connues (les garde-fous de la sortie en dépendent). */
const erreursStructure = (contenu: ContenuSchema): readonly string[] => {
  const cles = new Set(contenu.elements.map((x) => x.cle))
  if (cles.size !== contenu.elements.length) return ['cle_dupliquee']
  return contenu.relations.some((r) => !cles.has(r.de) || !cles.has(r.vers)) ? ['relation_inconnue'] : []
}

/**
 * Cœur réutilisable, sans initiative ni contrôle de droit (à faire par la commande appelante) : propose des positions pour les
 * boîtes d'un schéma non enregistré. Le modèle ne reçoit que la structure (clé, type, nom, départ et arrivée des flux) et les
 * consignes ; sa sortie est vérifiée par le code et refusée en entier au moindre écart. Sans assistant (indisponible ou quota) :
 * mise en page classique du domaine, `degrade: true`. N'écrit rien ; l'appel est tracé sous `auteur` et `objet`.
 */
export const proposerMiseEnPage = async (
  deps: Pick<DepsAssistant, 'assistant' | 'traces' | 'diagnostic' | 'horloge'>, entree: EntreeMiseEnPage,
): Promise<Result<ResultatMiseEnPage, ErreurCommande>> => {
  let niveau: z.infer<typeof NiveauSchema> | undefined
  if (entree.niveau !== undefined) {
    const lu = NiveauSchema.safeParse(entree.niveau)
    if (!lu.success) return err(validation('niveau', 'niveau_inconnu'))
    niveau = lu.data
  }
  const consigne = z.string().max(CONSIGNE_MAX).optional().safeParse(entree.consigne)
  if (!consigne.success) return err(validation('consigne', 'consigne_trop_longue'))
  const precedente = z.array(Position).max(POSITIONS_MAX).optional().safeParse(entree.precedente)
  if (!precedente.success) return err(validation('precedente', 'positions_invalides'))
  const contenu = ContenuSchema.safeParse(entree.contenu)
  if (!contenu.success) return err(validation('contenu', 'source_invalide'))
  const erreurs = niveau === undefined ? erreursStructure(contenu.data) : erreursSchema(niveau, contenu.data)
  if (erreurs.length > 0) return err(validation('contenu', erreurs[0] ?? 'source_invalide'))

  const degrade = (): Result<ResultatMiseEnPage, ErreurCommande> =>
    ok({ degrade: true, positions: miseEnPageClassique(contenu.data, precedente.data), explication: '' })
  if (!actif(deps)) return degrade()
  const r = await appeler(
    deps, entree.auteur,
    { usage: 'schema_mise_en_page', objet: entree.objet, donnees: donneesDe({ contenu: contenu.data, consigne: consigne.data, precedente: precedente.data }) },
    SortieMiseEnPage,
  )
  if (!r.ok) return ouvreDegrade(r.erreur) ? degrade() : err(enErreurCommande(r.erreur))
  const positions = verifier(contenu.data, r.valeur.sortie)
  return positions.ok ? ok({ degrade: false, positions: positions.valeur, explication: r.valeur.sortie.explication }) : positions
}

/**
 * Mise en page proposée pour un schéma d'initiative (architecte) : contrôle le droit, le niveau et l'initiative, puis appelle le
 * cœur `proposerMiseEnPage` avec l'initiative comme objet tracé. N'écrit rien.
 */
export const proposerMiseEnPageSchema =
  (deps: DepsSchemas) =>
  async (entree: EntreeProposerMiseEnPage): Promise<Result<ResultatMiseEnPage, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerMiseEnPageSchema', entree.initiative)
    if (!acces.ok) return acces
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err(validation('niveau', 'niveau_inconnu'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    return proposerMiseEnPage(deps, {
      auteur: acces.valeur.id, objet: initiative.valeur.id, niveau: niveau.data, contenu: entree.contenu, consigne: entree.consigne, precedente: entree.precedente,
    })
  }
