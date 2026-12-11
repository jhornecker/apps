// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { messages } from '~/i18n/messages'
import { calculerBadges } from '~/utils/badges'
import { decouperIds, estId, lienFiche, typeDeId } from '~/utils/ids'
import { RUBRIQUES, rubriqueDeRoute, rubriquesVisibles } from '~/utils/menu'
import { codesStatut, couleurStatut } from '~/utils/statuts'
import { filtrerLignes, trierLignes } from '~/utils/tableau'
import { basculerSombre, THEMES, themeValide } from '~/utils/themes'
import type { TypeObjet } from '~/composables/useI18nStatut'

const racine = fileURLToPath(new URL('../..', import.meta.url))
const TYPES: TypeObjet[] = ['regle', 'enjeu', 'gap', 'application', 'initiative', 'decision', 'instance', 'nc']

describe('thèmes', () => {
  it('une valeur hors liste retombe sur le clair', () => {
    expect(themeValide('sombre')).toBe('sombre')
    expect(themeValide('violet')).toBe('clair')
    expect(themeValide(undefined)).toBe('clair')
    expect(themeValide('</style>')).toBe('clair')
  })
  it('la bascule va du sombre au clair et de tout autre thème au sombre', () => {
    expect(basculerSombre('clair')).toBe('sombre')
    expect(basculerSombre('chaud')).toBe('sombre')
    expect(basculerSombre('sombre')).toBe('clair')
  })
  it('chaque thème a son fichier ; seul le clair définit les couleurs de statut', () => {
    const dossier = join(racine, 'assets/themes')
    expect(readdirSync(dossier).sort()).toEqual(THEMES.map((t) => `${t}.css`).sort())
    for (const theme of THEMES) {
      const css = readFileSync(join(dossier, `${theme}.css`), 'utf8')
      if (theme === 'clair') expect(css).toMatch(/--statut-conforme:/)
      else {
        expect(css, theme).not.toMatch(/--statut-/)
        expect(css, theme).toContain(`:root[data-theme='${theme}']`)
      }
    }
  })
  it('les quatre thèmes définissent les mêmes variables de base', () => {
    const base = ['--fond', '--surface', '--texte', '--texte-secondaire', '--couleur-accent', '--bordure']
    for (const theme of THEMES) {
      const css = readFileSync(join(racine, 'assets/themes', `${theme}.css`), 'utf8')
      for (const v of base) expect(css, `${theme} ${v}`).toContain(`${v}:`)
    }
  })
  it('aucune couleur en dur (hex, rgb, hsl) dans les composants du socle ni dans la mise en page', () => {
    const fichiers = [...readdirSync(join(racine, 'components/socle')).map((f) => join('components/socle', f)), 'layouts/default.vue', 'error.vue']
    for (const f of fichiers) {
      const source = readFileSync(join(racine, f), 'utf8')
      expect(source.match(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g) ?? [], f).toEqual([])
    }
  })
})

describe('statuts', () => {
  it('tous les codes traduits ont une couleur, et inversement', () => {
    for (const type of TYPES) {
      const traduits = Object.keys((messages['fr']?.['statut'] as Record<string, Record<string, string>>)[type] ?? {}).sort()
      expect([...codesStatut(type)].sort(), type).toEqual(traduits)
    }
  })
  it('les couleurs de la spec : accepté vert, en attente orange, écart rouge, nuance violet, brouillon gris', () => {
    expect(couleurStatut('decision', 'acceptee')).toBe('conforme')
    expect(couleurStatut('decision', 'soumise')).toBe('attente')
    expect(couleurStatut('nc', 'ouverte')).toBe('ecart')
    expect(couleurStatut('nc', 'acceptee')).toBe('nuance')
    expect(couleurStatut('decision', 'brouillon')).toBe('brouillon')
  })
  it('un code inconnu est gris', () => {
    expect(couleurStatut('decision', 'inconnu')).toBe('brouillon')
  })
})

describe('ID', () => {
  it.each(['INI-009', 'ADR-034', 'REG-DON-01', 'REG-SAAS-02', 'G-03', 'ENJ-02', 'CAP-04', 'APP-012', 'REV-2026-12', 'NC-014'])('%s est un ID', (id) => {
    expect(estId(id)).toBe(true)
    expect(typeDeId(id)).toBeDefined()
  })
  it.each(['INI-9', 'ini-009', 'INI-009 ', '../etc', 'INI-009/../x', 'CAP-4', ''])('%j n’en est pas un', (id) => {
    expect(estId(id)).toBe(false)
  })
  it('lienFiche encode l’ID', () => {
    expect(lienFiche('INI-009')).toBe('/fiches/INI-009')
    expect(lienFiche('a/b')).toBe('/fiches/a%2Fb')
  })
  it('découpe un texte en morceaux, ID entiers seulement', () => {
    expect(decouperIds('Voir INI-009 et REG-SAAS-02, pas XINI-009 ni INI-0091x')).toEqual([
      { texte: 'Voir ', id: false },
      { texte: 'INI-009', id: true },
      { texte: ' et ', id: false },
      { texte: 'REG-SAAS-02', id: true },
      { texte: ', pas XINI-009 ni INI-0091x', id: false },
    ])
  })
})

describe('types retirés (UX-E12-L3)', () => {
  it('un ancien ID de scénario n\'est plus un ID d\'objet et n\'a plus de statut ni de libellé', () => {
    expect(estId('SCN-001')).toBe(false)
    expect(typeDeId('SCN-001')).toBeUndefined()
    const fr = messages['fr'] as Record<string, Record<string, unknown>>
    expect(fr['statut']).not.toHaveProperty('scenario')
    expect(fr['fiche']?.['type']).not.toHaveProperty('scenario')
    expect(fr['choix']?.['type_decision']).not.toHaveProperty('planification')
    expect(fr['code']?.['type_decision']).not.toHaveProperty('planification')
  })
})

describe('menu', () => {
  it('toutes les rubriques ont un libellé, une route unique, et la spec est respectée (5 + 5 d\'extension + 2)', () => {
    const libelles = messages['fr']?.['navigation'] as Record<string, string>
    for (const r of RUBRIQUES) expect(libelles[r.cle], r.cle).toBeTruthy()
    expect(new Set(RUBRIQUES.map((r) => r.route)).size).toBe(RUBRIQUES.length)
    // Spec-roadmap : Flash, …, Initiatives, …, Décisions, Instances, Applications ; les extensions en bas (Roadmap et Adhérences ont chacune leur epic ; Planification, Scénarios et Capacité sont retirés par UX-E12-L3, Priorisation par UX-E12-L4).
    expect(RUBRIQUES.filter((r) => r.groupe === 'principal').map((r) => r.cle)).toEqual(['flash', 'roadmap', 'initiatives', 'adherences', 'decisions', 'instances', 'comite_mep', 'applications', 'technologies'])
    expect(RUBRIQUES.filter((r) => r.groupe === 'extension').map((r) => r.cle)).toEqual(['matrice_gaps', 'nc', 'regles', 'enjeux', 'capacites'])
    expect(RUBRIQUES.filter((r) => r.groupe === 'extension').every((r) => r.extension === 'architecture')).toBe(true)
    // UX-E12-L3 : plus de page Capacité ni de groupe « Capacité » ; Planification et Scénarios ont disparu du menu, Priorisation est retirée par L4.
    for (const cle of ['planification', 'scenarios', 'capacite']) expect(RUBRIQUES.map((r) => r.cle), cle).not.toContain(cle)
    expect(RUBRIQUES.map((r) => r.groupe as string)).not.toContain('extension_capacite')
    expect(RUBRIQUES.map((r) => r.cle)).not.toContain('priorisation')
    // Extension Budget (UX-E04) : son propre groupe ; Budget (paramètres, snapshots) et Arbitrage (campagne : grille, vues Roadmap).
    expect(RUBRIQUES.filter((r) => r.groupe === 'extension_budget').map((r) => [r.cle, r.extension])).toEqual([['budget', 'budget'], ['arbitrage', 'budget']])
    expect(rubriquesVisibles(['architecture']).map((r) => r.cle)).not.toContain('arbitrage')
    // L'arbitrage est une étape de l'exercice budgétaire : plus d'entrée de menu, la route reste connue.
    expect(rubriquesVisibles(['budget']).map((r) => r.cle)).not.toContain('arbitrage')
    expect(rubriquesVisibles(['architecture']).map((r) => r.cle)).not.toContain('budget')
    expect(rubriquesVisibles(['budget']).map((r) => r.cle)).toContain('budget')
    expect(RUBRIQUES.filter((r) => r.groupe === 'configuration').map((r) => r.cle)).toEqual(['portefeuilles', 'import', 'parametrage', 'sante'])
  })
  it('extension Architecture inactive : ses rubriques disparaissent du menu, le cœur reste', () => {
    expect(rubriquesVisibles([]).map((r) => r.cle)).toEqual(['flash', 'roadmap', 'initiatives', 'adherences', 'decisions', 'instances', 'comite_mep', 'applications', 'technologies', 'portefeuilles', 'import', 'parametrage'])
    expect(rubriquesVisibles(['architecture', 'budget'], ['architecte'])).toHaveLength(RUBRIQUES.length - 1)
    expect(rubriquesVisibles(['architecture'], ['architecte'])).toHaveLength(RUBRIQUES.length - 2)
  })
  it('retrouve la rubrique d’une route, sous-pages comprises', () => {
    expect(rubriqueDeRoute('/initiatives')?.cle).toBe('initiatives')
    expect(rubriqueDeRoute('/initiatives/INI-009')?.cle).toBe('initiatives')
    expect(rubriqueDeRoute('/initiativesX')).toBeUndefined()
  })
})

describe('badges', () => {
  const flash = { indicateurs: { initiativesEnInstruction: 14, decisionsAArbitrer: { total: 6, plusDe30Jours: 2 }, ncOuvertes: { total: 0 } } }
  it('calcule les badges depuis les requêtes existantes ; zéro = pas de badge ; ADR > 30 j en alerte', () => {
    expect(calculerBadges({ flash, matrice: { alertes: { gapsSansInitiative: ['G-01', 'G-02'] } }, reglesActives: new Array(64).fill(0) })).toEqual({
      initiativesEnInstruction: { valeur: 14, alerte: false },
      decisionsEnAttente: { valeur: 6, alerte: true },
      gapsSansInitiative: { valeur: 2, alerte: false },
      reglesActives: { valeur: 64, alerte: false },
    })
  })
  it('ADR en attente tous récents : pas d’alerte ; source absente : pas de badge', () => {
    const b = calculerBadges({ flash: { indicateurs: { ...flash.indicateurs, decisionsAArbitrer: { total: 3, plusDe30Jours: 0 } } } })
    expect(b.decisionsEnAttente).toEqual({ valeur: 3, alerte: false })
    expect(b.gapsSansInitiative).toBeUndefined()
    expect(b.reglesActives).toBeUndefined()
  })
})

describe('tableau', () => {
  const lignes = [
    { id: 'a', titre: 'Écran 10', n: 3 },
    { id: 'b', titre: 'écran 2', n: null },
    { id: 'c', titre: 'Zèbre', n: 1 },
  ]
  it('trie avec ordre naturel, sans casse, vides en dernier dans les deux sens', () => {
    expect(trierLignes(lignes, 'titre', 'asc').map((l) => l.id)).toEqual(['b', 'a', 'c'])
    expect(trierLignes(lignes, 'n', 'asc').map((l) => l.id)).toEqual(['c', 'a', 'b'])
    expect(trierLignes(lignes, 'n', 'desc').map((l) => l.id)).toEqual(['a', 'c', 'b'])
  })
  it('le tri est stable et ne modifie pas l’entrée', () => {
    const copie = [...lignes]
    trierLignes(lignes, 'titre', 'desc')
    expect(lignes).toEqual(copie)
  })
  it('filtre sans casse ni accents sur les colonnes données', () => {
    expect(filtrerLignes(lignes, 'ECRAN', ['titre']).map((l) => l.id)).toEqual(['a', 'b'])
    expect(filtrerLignes(lignes, 'zebre', ['titre']).map((l) => l.id)).toEqual(['c'])
    expect(filtrerLignes(lignes, '  ', ['titre'])).toHaveLength(3)
    expect(filtrerLignes(lignes, '3', ['titre'])).toHaveLength(0)
  })
})

describe('markdown', () => {
  it('v-html n’apparaît que dans le composant Markdown', () => {
    const fichiers = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const c = join(d, n)
      return statSync(c).isDirectory() ? (n === 'node_modules' || n === '.nuxt' || n === '.output' ? [] : fichiers(c)) : /\.vue$/.test(n) ? [c] : []
    })
    const avec = fichiers(racine).filter((f) => /v-html/.test(readFileSync(f, 'utf8'))).map((f) => f.slice(racine.length))
    expect(avec).toEqual(['components/socle/Markdown.vue'])
  })
})

describe('cibleDeconnexion', () => {
  it('accepte un chemin du site ou une URL https, sinon retombe sur l\'accueil', async () => {
    const { cibleDeconnexion } = await import('~/utils/session')
    expect(cibleDeconnexion({ redirection: '/' })).toBe('/')
    expect(cibleDeconnexion({ redirection: '/flash' })).toBe('/flash')
    expect(cibleDeconnexion({ redirection: 'https://login.microsoftonline.com/x/oauth2/v2.0/logout?a=1' })).toBe('https://login.microsoftonline.com/x/oauth2/v2.0/logout?a=1')
    for (const mauvais of [undefined, null, {}, { redirection: '' }, { redirection: '//evil.example' }, { redirection: '/\\evil' }, { redirection: 'javascript:alert(1)' }, { redirection: 'http://evil.example' }, { redirection: 12 }, { redirection: '/\t/evil.example' }, { redirection: '/\n/evil.example' }, { redirection: ' //evil.example' }, { redirection: 'data:text/html,x' }, { redirection: 'https:\\\\evil' }]) {
      expect(cibleDeconnexion(mauvais)).toBe('/')
    }
  })
})

describe('terminerSession', () => {
  const faux = (reponses: Array<unknown | Error>) => {
    const appels: { url: string; options?: { method?: string; headers?: Record<string, string> } }[] = []
    const f = (async (url: string, options?: { method?: string; headers?: Record<string, string> }) => {
      appels.push({ url, options })
      const r = reponses.shift()
      if (r instanceof Error) throw r
      return r
    }) as never
    return { f, appels }
  }
  const erreur = (statusCode: number) => Object.assign(new Error('x'), { statusCode })

  it('envoie le jeton CSRF et suit la destination du BFF', async () => {
    const { f, appels } = faux([{ connecte: true, csrf: 'jeton-1' }, { redirection: 'https://idp.exemple.test/logout' }])
    const { terminerSession } = await import('~/utils/session')
    expect(await terminerSession(f)).toEqual({ cible: 'https://idp.exemple.test/logout' })
    expect(appels[1]).toMatchObject({ url: '/auth/deconnexion', options: { method: 'POST', headers: { 'x-csrf-token': 'jeton-1' } } })
  })

  it('session déjà expirée (pas de jeton, ou 401) : accueil, sans erreur', async () => {
    const { terminerSession } = await import('~/utils/session')
    const sansJeton = faux([{ connecte: false }, { redirection: '/' }])
    expect(await terminerSession(sansJeton.f)).toEqual({ cible: '/' })
    expect(sansJeton.appels[1]?.options?.headers).toEqual({})
    expect(await terminerSession(faux([{ csrf: 'j' }, erreur(401)]).f)).toEqual({ cible: '/' })
  })

  it('403 (CSRF, origine) ou réseau coupé : l\'erreur est relancée, la session n\'est pas donnée pour terminée', async () => {
    const { terminerSession } = await import('~/utils/session')
    await expect(terminerSession(faux([{ csrf: 'j' }, erreur(403)]).f)).rejects.toThrow()
    await expect(terminerSession(faux([new Error('réseau')]).f)).rejects.toThrow()
  })
})

describe('peutRedirigerVersConnexion', () => {
  it('première fois ou tentative ancienne : oui ; deux redirections rapprochées : non (boucle)', async () => {
    const { peutRedirigerVersConnexion, FENETRE_BOUCLE_MS } = await import('~/utils/session')
    const now = 1_000_000
    expect(peutRedirigerVersConnexion(null, now)).toBe(true)
    expect(peutRedirigerVersConnexion(now - FENETRE_BOUCLE_MS, now)).toBe(true)
    expect(peutRedirigerVersConnexion(now - 2_000, now)).toBe(false)
    expect(peutRedirigerVersConnexion(now + 5_000, now)).toBe(true) // horloge reculée : on ne bloque pas à vie
    expect(peutRedirigerVersConnexion(Number.NaN, now)).toBe(true)
  })
})
