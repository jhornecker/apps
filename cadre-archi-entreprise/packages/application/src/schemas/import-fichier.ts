import { CleElement, HAUTEUR_BOITE_EDITEUR, LARGEUR_BOITE_EDITEUR, MAX_ELEMENTS, MAX_RELATIONS, ModeEchange, PAS_EDITEUR, TypeElement, type NiveauSchema } from '@cadre/domaine'
import { z } from 'zod'
import type { DiapositiveLue } from '../ports/rendu-documents.ts'

/** Lecture d'une image ou d'une diapositive pour refaire un schéma (UX-E22 § 2.9) : formats, bornes, description, sortie du modèle. */
export const IMAGE_MAX_OCTETS = 5 * 1024 * 1024
export const PPTX_MAX_OCTETS = 20 * 1024 * 1024
export const CONSIGNE_IMPORT_MAX = 500
export const MARQUES_MAX = 3
const COORDONNEE_MAX = 20_000

export type FormatFichier = 'png' | 'jpeg' | 'pptx'

/** Format reconnu à la signature du fichier (jamais à son nom ni au type annoncé par le client) ; `undefined` : non pris en charge. */
export const formatDe = (o: Uint8Array): FormatFichier | undefined => {
  const debut = (...octets: number[]): boolean => octets.every((b, i) => o[i] === b)
  if (debut(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png'
  if (debut(0xff, 0xd8, 0xff)) return 'jpeg'
  if (debut(0x50, 0x4b, 0x03, 0x04)) return 'pptx'
  return undefined
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const RECHERCHE: Readonly<Record<string, number>> = Object.fromEntries([...ALPHABET].map((c, i) => [c, i]))

/** Base64 strict (alphabet standard, remplissage `=` exact, longueur multiple de 4) → octets ; `undefined` si illisible. Le domaine n'a ni `Buffer` ni `atob`. */
export const decoderBase64 = (texte: string): Uint8Array | undefined => {
  if (texte.length === 0 || texte.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(texte)) return undefined
  const remplissage = texte.endsWith('==') ? 2 : texte.endsWith('=') ? 1 : 0
  const sortie = new Uint8Array((texte.length / 4) * 3 - remplissage)
  let n = 0
  for (let i = 0; i < texte.length; i += 4) {
    const v = [0, 1, 2, 3].map((k) => RECHERCHE[texte[i + k] ?? ''] ?? 0)
    const bloc = ((v[0] ?? 0) << 18) | ((v[1] ?? 0) << 12) | ((v[2] ?? 0) << 6) | (v[3] ?? 0)
    for (const octet of [(bloc >> 16) & 255, (bloc >> 8) & 255, bloc & 255]) if (n < sortie.length) sortie[n++] = octet
  }
  return sortie
}

/** Diapositive relue : le service est de confiance, pas le contenu d'un fichier utilisateur. */
const Boite = { x: z.number().int(), y: z.number().int(), l: z.number().int().min(0), h: z.number().int().min(0) }
export const DiapositiveRelue = z.strictObject({
  largeur: z.number().int().positive(), hauteur: z.number().int().positive(), nombreDiapositives: z.number().int().positive(),
  formes: z.array(z.strictObject({ id: z.number().int(), texte: z.string().max(500), forme: z.string().max(40), ...Boite })).max(200),
  connecteurs: z.array(z.strictObject({ depart: z.number().int().nullable(), arrivee: z.number().int().nullable(), texte: z.string().max(500),
    sens: z.enum(['avant', 'deux', 'aucun']), liaisonDepart: z.enum(['accroche', 'proximite', 'aucune']), liaisonArrivee: z.enum(['accroche', 'proximite', 'aucune']), texteVoisin: z.string().max(500),
  })).max(400),
  images: z.array(z.strictObject({ type: z.string().max(20), octets: z.instanceof(Uint8Array), ...Boite })).max(3),
})

const propre = (t: string, max: number): string => t.replaceAll(/\s+/g, ' ').trim().slice(0, max)

export type Description = { readonly texte: string; readonly formes: number; readonly liens: number }

/**
 * Description structurée d'une diapositive à formes reliées : les formes à texte (numérotées) avec leur position remise à l'échelle de
 * l'éditeur (la forme médiane mesure à peu près une boîte de l'éditeur, le coin haut gauche du dessin est ramené près de l'origine),
 * puis les liens (départ, arrivée, texte). Sans forme lisible : `undefined`.
 */
export const decrireDiapositive = (d: DiapositiveLue, numero: number): Description | undefined => {
  const formes = d.formes.filter((f) => propre(f.texte, 200) !== '')
  if (formes.length === 0) return undefined
  const largeurs = formes.map((f) => f.l).sort((a, b) => a - b)
  const mediane = largeurs[Math.floor(largeurs.length / 2)] ?? 0
  const minX = Math.min(...formes.map((f) => f.x))
  const minY = Math.min(...formes.map((f) => f.y))
  const etendue = Math.max(...formes.map((f) => f.x + f.l - minX), ...formes.map((f) => f.y + f.h - minY), 1)
  const echelle = Math.min((LARGEUR_BOITE_EDITEUR * 1.2) / (mediane > 0 ? mediane : etendue), (COORDONNEE_MAX - 400) / etendue)
  const place = (v: number, mini: number): number => Math.round(((v - mini) * echelle + 40) / PAS_EDITEUR) * PAS_EDITEUR
  const numeros = new Map(formes.map((f, i) => [f.id, `f${String(i + 1)}`]))
  const pose = (l: 'accroche' | 'proximite' | 'aucune'): string => (l === 'accroche' ? 'accroché' : 'rattaché par proximité (moins sûr)')
  let ignores = 0
  const liens = d.connecteurs.flatMap((c) => {
    const de = c.depart === null ? undefined : numeros.get(c.depart)
    const vers = c.arrivee === null ? undefined : numeros.get(c.arrivee)
    if (de === undefined || vers === undefined) {
      ignores += 1
      return []
    }
    const sens = c.sens === 'avant' ? `flèche de ${de} vers ${vers}` : c.sens === 'deux' ? `flèche à deux pointes entre ${de} et ${vers} (flux dans les deux sens)` : 'trait sans pointe (sens inconnu)'
    const texte = propre(c.texte, 100)
    const voisin = texte === '' && c.texteVoisin !== '' ? `libellé probable (zone de texte voisine) : ${propre(c.texteVoisin, 100)}` : ''
    return [`${de} > ${vers} | ${texte === '' ? voisin : texte} | ${sens} | départ ${pose(c.liaisonDepart)}, arrivée ${pose(c.liaisonArrivee)}`]
  })
  const lignes = formes.map((f) => `${numeros.get(f.id) ?? ''} | ${f.forme} | ${propre(f.texte, 200)} | x=${String(place(f.x, minX))} y=${String(place(f.y, minY))}`)
  return {
    formes: formes.length, liens: liens.length,
    texte: `Diapositive ${String(numero)} sur ${String(d.nombreDiapositives)}. Formes (numéro | forme | texte | position du coin haut gauche) :\n${lignes.join('\n')}\n\nLiens (départ > arrivée | texte du lien | sens de la pointe de flèche | rattachement des extrémités ; pour une flèche, départ > arrivée suit la pointe) :\n${liens.join('\n')}${ignores === 0 ? '' : `\n(${String(ignores)} trait(s) dont une extrémité ne touche aucune forme lisible : ignoré(s).)`}`,
  }
}

/** Consigne écrite par le code, jamais par l'utilisateur ni par le fichier. */
export const consigneImport = (niveau: NiveauSchema | undefined, marques: readonly string[], avecPositions: 'diapositive' | 'image'): string => {
  const types = niveau === 'c1' ? 'systeme (le système étudié, un seul), personne, externe' : niveau === 'c2' ? 'application, base, composant (conteneurs du système étudié), personne, externe' : 'personne, systeme, externe, application, base, composant'
  return [
    niveau === undefined ? 'Refais le schéma lu comme un graphe de boîtes et de flux.' : `Refais le schéma ${niveau.toUpperCase()} lu comme un graphe de boîtes et de flux.`,
    `Types de boîte autorisés : ${types}. Clés : minuscules, chiffres et _ (32 caractères au plus), uniques. Au plus ${String(MAX_ELEMENTS)} boîtes et ${String(MAX_RELATIONS)} flux.`,
    `Positions : coin haut gauche en unités de l'éditeur, multiples de ${String(PAS_EDITEUR)}, entre 0 et ${String(COORDONNEE_MAX)} ; une boîte mesure ${String(LARGEUR_BOITE_EDITEUR)} sur ${String(HAUTEUR_BOITE_EDITEUR)} et ne doit en recouvrir aucune autre. ` +
      (avecPositions === 'diapositive' ? 'Reprends les positions indiquées pour les formes.' : 'Estime-les d\'après l\'image ; position nulle si tu ne peux pas.'),
    `Ne donne aucun identifiant d'application. Mode d'un flux : ${ModeEchange.options.join(', ')} ou nul si on ne le lit pas.`,
    marques.length === 0 ? 'Aucune marque demandée : renvoie `marques` vide.' : `Marques demandées : ${marques.join(', ')} (dans \`marques\`, une entrée par marque avec les clés des boîtes concernées).`,
  ].join('\n')
}

/** Sortie du modèle : boîtes, flux, marques demandées, explication ; jamais d'identifiant d'application (un champ en trop refuse tout). */
export const SortieImport = z.strictObject({
  boites: z.array(z.strictObject({
    cle: CleElement, nom: z.string().trim().min(1).max(80), type: TypeElement, description: z.string().trim().max(240), technologies: z.string().trim().max(80),
    position: z.strictObject({ x: z.number(), y: z.number() }).nullable(),
  })).min(1).max(MAX_ELEMENTS),
  flux: z.array(z.strictObject({
    de: CleElement, vers: CleElement, libelle: z.string().trim().min(1).max(80), technologie: z.string().trim().max(60), mode: ModeEchange.nullable(),
  })).max(MAX_RELATIONS),
  marques: z.array(z.strictObject({ marque: z.string().max(20), boites: z.array(CleElement).max(MAX_ELEMENTS) })).max(MARQUES_MAX),
  explication: z.string().trim().max(400),
})
export type SortieImport = z.infer<typeof SortieImport>
