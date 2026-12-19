// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { THEMES } from '~/utils/themes'

// Gardes du socle (audit du 4 décembre 2026, constat 4) : les éléments natifs que le socle encapsule ne se réécrivent pas ailleurs,
// et un thème ne laisse aucune couleur du thème clair sans équivalent.
const racine = fileURLToPath(new URL('../../app/', import.meta.url))

const vues = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const c = join(d, n)
  if (statSync(c).isDirectory()) return n === 'node_modules' || n === '.nuxt' || n === '.output' ? [] : vues(c)
  return /\.vue$/.test(n) ? [c] : []
})
const avecBalise = (balise: string): string[] => vues(racine)
  .filter((f) => new RegExp(`<${balise}[\\s>]`).test(readFileSync(f, 'utf8')))
  .map((f) => f.slice(racine.length))
  .sort()

/**
 * Seuls tableaux natifs admis hors du socle : des matrices, des grilles à cellules fusionnées ou à saisie, des tableaux à mise en page propre.
 * Une liste d'objets passe par `Tableau` (ou `ListeGeree`) ; n'ajouter ici qu'un tableau que `Tableau` ne sait pas rendre, avec sa raison.
 */
const TABLEAUX_NATIFS_ADMIS = [
  // Lots d'écriture (UX-E14) : liste et détail des lignes d'un lot, colonnes propres à chaque vue.
  'pages/lots-ecriture.vue',
  // Matrices : en-têtes sur les deux axes, cellules cliquables.
  'components/adherences/MatriceAdherences.vue',
  'components/gaps/GrilleGaps.vue',
  // Tableaux à mise en page propre, chacun pour une raison précise :
  // - HistoriqueExercice : lignes repliables par snapshot (ligne de synthèse avec bouton Déplier, lignes de détail, repères en cellule pleine largeur) et colonnes avant/après alignées à droite ;
  'components/budget/HistoriqueExercice.vue',
  // - OptionsCoteACote : comparaison d'options (UX-E27) dont les en-têtes de colonne sont des boutons de choix et les colonnes « recommandée » et « choisie » sont teintées d'un bloc ;
  'components/decision/OptionsCoteACote.vue',
  // Propositions de l'assistant sur une transcription : lignes à cocher et à corriger sur place.
  'components/fiches/CarteTranscription.vue',
  'components/fiches/ApplicationsDeLEnjeu.vue',
  'components/fiches/CeQueToucheApplication.vue',
  'components/fiches/CeQueToucheInitiative.vue',
  'components/fiches/PropositionsTranscription.vue',
  // Consommé et atterrissage (UX-E36) : champs de saisie dans les cellules et pied à deux lignes (total, atterrissage détaillé) ; même mise en page dans la fenêtre de modulation.
  'components/fiches/planning-budget/ConsommeAtterrissage.vue',
  'components/fiches/planning-budget/FenetreModulation.vue',
  // Onglets Planning et Budget par lot (UX-E40) : tableaux de lecture calculés par le serveur (lots, build par lot, répartition par trimestre), transposés de la maquette.
  'components/fiches/planning-lots/OngletBudgetLots.vue',
  'components/fiches/planning-lots/OngletPlanningLots.vue',
  // Onglets Architecture et Gouvernance d'une initiative (UX-E20) : documents attendus avec état et lien par ligne ; décisions et séances en lignes courtes sans en-tête. À rapprocher de `Tableau` plus tard.
  'components/mep/DocumentsGouvernance.vue',
  'components/validation/OngletValidation.vue',
  // Paramétrage › Tags : familles et valeurs à cocher pour fusionner, avec un bouton de renommage par ligne.
  'components/parametrage/OngletTags.vue',
  // Assistants de préparation de porte et de création d'une opportunité : récapitulatif à deux colonnes et saisie de chiffrage en ligne. À rapprocher de `Tableau` plus tard.
  'components/preparation/CreerOpportunite.vue',
  'components/preparation/PreparationPorte.vue',
].sort()

describe('éléments natifs réservés au socle', () => {
  it('<dialog> n’apparaît que dans Dialogue', () => {
    expect(avecBalise('dialog')).toEqual(['components/socle/Dialogue.vue'])
  })

  it('<table> n’apparaît que dans le socle et dans la liste blanche', () => {
    const horsSocle = avecBalise('table').filter((f) => !f.startsWith('components/socle/'))
    expect(horsSocle).toEqual(TABLEAUX_NATIFS_ADMIS)
  })
})

// UX-E13-L1 : le panneau de l'assistant est découpé ; aucun composant de `components/chat/` ne dépasse 250 lignes (plus d'exception depuis L2 : CarteSynthese est sans formulaire).
describe('composants du chat', () => {
  it('restent sous 250 lignes', () => {
    const dossier = join(racine, 'components/chat')
    const trop = readdirSync(dossier)
      .filter((n) => n.endsWith('.vue'))
      .map((n) => [n, readFileSync(join(dossier, n), 'utf8').split('\n').length] as const)
      .filter(([, lignes]) => lignes > 250)
    expect(trop).toEqual([])
  })
  it('n\'écrivent ni `v-html` ni `style` en ligne', () => {
    const dossier = join(racine, 'components/chat')
    for (const n of readdirSync(dossier).filter((f) => f.endsWith('.vue'))) {
      const source = readFileSync(join(dossier, n), 'utf8').replace(/<style[\s\S]*?<\/style>/g, '')
      expect(source, n).not.toMatch(/v-html|\sstyle=|:style=/)
    }
  })
})

/** Variables de `:root` (ou `:root[data-theme=…]`) d'une feuille de thème : nom → valeur. */
const variables = (theme: string): Map<string, string> => {
  const css = readFileSync(join(racine, 'assets/themes', `${theme}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const bloc = /:root(?:\[data-theme='[a-z]+'\])?\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
  return new Map([...bloc.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1] ?? '', (m[2] ?? '').trim()]))
}
/** Communes à tous les thèmes par décision (« couleur fixe partout ») : définies dans le thème clair seulement. */
const COMMUNE = /^--(statut-.+|geste-.+|couleur-sur-statut|priorite-\d)$/
/** Mise en page, sans rapport avec le thème : hauteurs, largeurs, polices, rayons, durées, couches (z-index). */
const MISE_EN_PAGE = /^--(rayon(-petit)?|police(-mono)?|menu-largeur(-ouvert|-rail)?|duree-effet|barre-hauteur|couche-.+)$/
const estCouleur = (valeur: string): boolean => /#[0-9a-f]{3,8}\b|rgb\(/i.test(valeur)

describe('parité des thèmes', () => {
  const clair = variables('clair')
  const couleurs = [...clair.keys()].filter((v) => !COMMUNE.test(v) && !MISE_EN_PAGE.test(v))
  const autres = THEMES.filter((t) => t !== 'clair')

  it('le thème clair classe chaque variable : couleur de thème, couleur commune ou mise en page', () => {
    expect(couleurs.length).toBeGreaterThan(30)
    expect(couleurs.filter((v) => !estCouleur(clair.get(v) ?? ''))).toEqual([])
    expect([...clair.keys()].filter((v) => MISE_EN_PAGE.test(v) && estCouleur(clair.get(v) ?? ''))).toEqual([])
    expect(autres).toEqual(['ardoise', 'sombre', 'chaud'])
  })

  it.each(autres)('le thème %s définit toutes les couleurs du thème clair', (theme) => {
    const v = variables(theme)
    expect(couleurs.filter((c) => !v.has(c))).toEqual([])
    expect(couleurs.filter((c) => !estCouleur(v.get(c) ?? ''))).toEqual([])
  })

  it.each(autres)('le thème %s ne redéfinit ni couleur commune ni mise en page, et n’invente pas de variable', (theme) => {
    const v = [...variables(theme).keys()]
    expect(v.filter((c) => COMMUNE.test(c) || MISE_EN_PAGE.test(c))).toEqual([])
    expect(v.filter((c) => !clair.has(c))).toEqual([])
  })

  it('toute variable CSS lue par un composant est définie par le thème clair ou par un composant', () => {
    const sources = vues(racine).map((f) => readFileSync(f, 'utf8'))
    const lues = new Set(sources.flatMap((s) => [...s.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1] ?? '')))
    // Variable locale : déclarée dans un style (`--x: …`), ou posée par le script (`'--x'` dans un style lié ou un `setProperty`).
    const locales = new Set(sources.flatMap((s) => [...s.matchAll(/(--[a-z][a-z0-9-]*)\s*:|['"`](--[a-z][a-z0-9-]*)['"`]/g)].map((m) => m[1] ?? m[2] ?? '')))
    expect([...lues].filter((v) => !clair.has(v) && !locales.has(v)).sort()).toEqual([])
  })
})

describe('messages d\'erreur de repli (N5)', () => {
  const sources = (d: string): string[] => readdirSync(d).flatMap((n) => {
    const c = join(d, n)
    if (statSync(c).isDirectory()) return n === 'node_modules' || n === '.nuxt' || n === '.output' || n === 'locales' ? [] : sources(c)
    return /\.(vue|ts)$/.test(n) ? [c] : []
  })
  const locale = (ns: string): Record<string, unknown> => JSON.parse(readFileSync(join(racine, 'locales/fr', `${ns}.json`), 'utf8')) as Record<string, unknown>
  it('toute clé `generique` donnée à useEnvoi existe en français : jamais de clé brute à l\'écran', () => {
    const manquantes: string[] = []
    for (const f of sources(racine)) {
      for (const m of readFileSync(f, 'utf8').matchAll(/generique: '([a-z_]+(?:\.[a-z_0-9]+)+)'/g)) {
        const [ns, ...reste] = (m[1] as string).split('.')
        let v: unknown
        try { v = locale(ns as string) } catch { v = undefined }
        for (const p of reste) v = (v as Record<string, unknown> | undefined)?.[p]
        if (typeof v !== 'string') manquantes.push(m[1] as string)
      }
    }
    expect([...new Set(manquantes)]).toEqual([])
  })
})
