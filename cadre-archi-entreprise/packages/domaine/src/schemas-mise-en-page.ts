import { HAUTEUR_BOITE_EDITEUR, LARGEUR_BOITE_EDITEUR, PAS_EDITEUR, type ContenuSchema, type ElementSchema } from './schemas.ts'

const aimanter = (v: number): number => Math.min(20_000, Math.max(0, Math.round(v / PAS_EDITEUR) * PAS_EDITEUR))

/** Rang de chaque boîte dans le sens des flux : les personnes et les boîtes sans flux entrant partent du rang 0. */
const rangs = (contenu: Pick<ContenuSchema, 'elements' | 'relations'>): Map<string, number> => {
  const rang = new Map<string, number>()
  const entrants = new Set(contenu.relations.map((r) => r.vers))
  const file = contenu.elements.filter((x) => x.type === 'personne' || !entrants.has(x.cle)).map((x) => x.cle)
  for (const c of file) rang.set(c, 0)
  for (let i = 0; i < file.length; i++) {
    const c = file[i]
    if (c === undefined) continue
    for (const r of contenu.relations) {
      if (r.de !== c || rang.has(r.vers)) continue
      rang.set(r.vers, (rang.get(c) ?? 0) + 1)
      file.push(r.vers)
    }
  }
  return rang
}

/**
 * Mise en page classique par zones, dans le sens des flux : personnes à gauche, système étudié au centre (empilé selon le rang
 * des flux), systèmes externes à droite. `variante` 1 : à l'horizontale (personnes en haut, externes en bas). Ne change que
 * `x` et `y` (alignés sur le pas de l'éditeur) ; fonction pure.
 */
export const miseEnPage = (contenu: ContenuSchema, variante: 0 | 1 = 0, aere = false): ContenuSchema => {
  const rang = rangs(contenu)
  const copies: ElementSchema[] = contenu.elements.map((e) => ({ ...e }))
  const parRang = (a: ElementSchema, b: ElementSchema): number => (rang.get(a.cle) ?? 99) - (rang.get(b.cle) ?? 99)
  const gauche = copies.filter((x) => x.type === 'personne').sort(parRang)
  const droite = copies.filter((x) => x.type === 'externe').sort(parRang)
  const centre = copies.filter((x) => x.type !== 'personne' && x.type !== 'externe').sort(parRang)
  const pasX = LARGEUR_BOITE_EDITEUR + (aere ? 170 : 130)
  const pasY = HAUTEUR_BOITE_EDITEUR + (aere ? 84 : 56)
  const taille = Math.max(centre.length, gauche.length, droite.length, 1)
  const hauteur = taille * pasY
  const poser = (liste: ElementSchema[], x: number, y0: number, dx: number, dy: number): void => {
    liste.forEach((el, i) => {
      el.x = aimanter(x + i * dx)
      el.y = aimanter(y0 + i * dy)
    })
  }
  if (variante === 0) {
    const centrer = (n: number): number => (aere ? (hauteur - n * pasY) / 2 : 0)
    poser(gauche, 60, 80 + centrer(gauche.length), 0, pasY)
    poser(centre, 60 + pasX, 80 + centrer(centre.length), 0, pasY)
    poser(droite, 60 + 2 * pasX + 80, 80 + (hauteur - droite.length * pasY) / 2, 0, pasY)
  } else {
    const largeur = taille * pasX
    poser(gauche, 60 + (largeur - gauche.length * pasX) / 2, 60, pasX, 0)
    poser(centre, 60, 60 + pasY * 1.6, pasX, 0)
    poser(droite, 60 + (largeur - droite.length * pasX) / 2, 60 + pasY * 3.2, pasX, 0)
  }
  return { elements: copies, relations: contenu.relations.map((r) => ({ ...r })) }
}
