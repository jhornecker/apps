import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import Markdown from '~/components/socle/Markdown.vue'
import { creerI18n } from '~/i18n/options'
import { messages } from '~/i18n/messages'
import { CONFIGURATIONS, configurationDe } from '~/utils/fiches/configuration'
import { construireFiche } from '~/utils/fiches/construire'
import { formaterChamp, type OutilsFormat } from '~/utils/fiches/format'
import type { FicheApi, ResumeApi } from '~/utils/fiches/types'
import { rendreMarkdown } from '~/utils/markdown'

const r = (id: string, type: ResumeApi['type'], titre = id, statut = 'brouillon'): ResumeApi => ({ id, type, titre, statut })

const fiche: FicheApi = {
  objet: {
    id: 'INI-009', type: 'initiative', titre: 'Portail', statut: 'en_instruction', categorie: 'nouveau_produit', classement: 'cible', priorite: 'p2', completude: 8,
    sponsor: 'Direction commerciale', porteur: null, corps: '## Contexte\nVoir ADR-034 et `INI-001`.',
    commentaires: [{ auteur: 'a.durand', date: '2026-11-28', source: 'manuel', texte: 'À voir avec ADR-034' }],
    piecesJointes: [{ nom: 'edb.docx', chemin: 'documents/INI-009/x.docx', ajoutePar: 'a.durand', date: '2026-11-20' }],
  },
  sortants: [
    { lien: { type: 'vise', cible: 'G-03', niveau: 'reduit' }, cible: r('G-03', 'gap', 'Souscription manuelle', 'ouvert') },
    { lien: { type: 'touche', cible: 'APP-021', nature: 'cree' }, cible: null },
    { lien: { type: 'evaluee_sur', cible: 'REG-SAAS-02', evaluation: 'ecart' }, cible: r('REG-SAAS-02', 'regle') },
    { lien: { type: 'lien_inconnu', cible: 'ENJ-02' }, cible: r('ENJ-02', 'enjeu') },
  ],
  entrants: [
    { source: r('ADR-034', 'decision', 'SaaS ou dév', 'soumise'), lien: { type: 'decide_pour', cible: 'INI-009', bloquant: true, requisAvant: 'REV-2026-12' } },
    { source: r('NC-014', 'nc'), lien: { type: 'concerne', cible: 'INI-009' } },
    { source: r('REV-2026-12', 'instance'), lien: { type: 'traite', cible: 'INI-009', sujet: 'information' } },
    { source: r('ADR-040', 'decision'), lien: { type: 'remplace', cible: 'INI-009' } },
  ],
}

describe('configuration d’affichage', () => {
  it('chaque type d’objet a sa configuration ; un type inconnu retombe sur la configuration par défaut', () => {
    expect(Object.keys(CONFIGURATIONS).sort()).toEqual(['application', 'capacite', 'decision', 'donnee_maitre', 'enjeu', 'exercice', 'gap', 'initiative', 'instance', 'nc', 'regle', 'technologie'])
    expect(configurationDe('inconnu')).toEqual({ bandeau: [], attributs: [], sections: [] })
  })
  it('chaque section, chaque champ et chaque code ont un libellé (aucun texte manquant)', () => {
    const fr = messages['fr'] as Record<string, Record<string, unknown>>
    const section = fr['fiche']?.['section'] as Record<string, string>
    const champ = fr['fiche']?.['champ'] as Record<string, string>
    const code = fr['code'] as Record<string, Record<string, string>>
    const manquants: string[] = []
    for (const [type, c] of Object.entries(CONFIGURATIONS)) {
      for (const s of c.sections) {
        if (!section[s.cle]) manquants.push(`${type} section ${s.cle}`)
        for (const col of s.colonnes ?? []) if (!champ[col.cle]) manquants.push(`${type} colonne ${col.cle}`)
      }
      for (const f of [...c.bandeau, ...c.attributs]) {
        if (!champ[f.cle]) manquants.push(`${type} champ ${f.cle}`)
        if (f.format === 'code' && !code[f.code ?? f.cle]) manquants.push(`${type} code ${f.code ?? f.cle}`)
      }
    }
    expect(manquants).toEqual([])
  })
  it('les clés de section sont uniques par type', () => {
    for (const [type, c] of Object.entries(CONFIGURATIONS)) expect(new Set(c.sections.map((s) => s.cle)).size, type).toBe(c.sections.length)
  })
})

describe('construireFiche', () => {
  const v = construireFiche(fiche)
  it('bandeau et attributs : seuls les champs renseignés', () => {
    expect(v.bandeau.map((c) => c.cle)).toEqual(['categorie', 'classement', 'priorite', 'completude'])
    expect(v.attributs.map((c) => c.cle)).toEqual(['sponsor']) // porteur null, classementEcheance absent ; l'échéance n'existe plus (fin calculée par le serveur)
  })
  it('« validé par » d\'une décision montre le nom de l\'annuaire, l\'identifiant à défaut (annuaire partout, suite)', () => {
    const decision = { ...fiche, objet: { id: 'ADR-001', type: 'decision', titre: 'Choix', statut: 'acceptee', validePar: 'c.bernard', corps: '', commentaires: [], piecesJointes: [] } } as unknown as FicheApi
    const noms = { 'c.bernard': { nom: 'Claire Bernard', direction: null } }
    expect(construireFiche({ ...decision, noms }).attributs.find((c) => c.cle === 'validePar')?.valeur).toBe('Claire Bernard')
    expect(construireFiche(decision).attributs.find((c) => c.cle === 'validePar')?.valeur).toBe('C. Bernard')
  })
  it('sections de liens sortants selon la configuration, attributs de lien en colonnes', () => {
    const vise = v.sections.find((s) => s.cle === 'sortant_vise')
    expect(vise?.lignes).toMatchObject([{ id: 'G-03', titre: 'Souscription manuelle', statut: 'ouvert', champs: [{ cle: 'niveau', valeur: 'reduit' }] }])
  })
  it('une cible disparue reste visible avec son ID et son type déduit', () => {
    const touche = v.sections.find((s) => s.cle === 'sortant_touche')
    expect(touche?.lignes).toMatchObject([{ id: 'APP-021', type: 'application', titre: null, statut: null }])
  })
  it('un type de lien non configuré n’est jamais muet : section par défaut', () => {
    expect(v.sections.find((s) => s.cle === 'sortant_lien_inconnu')?.lignes).toHaveLength(1)
  })
  it('liens entrants : détaillés par section « cité par » configurée, le reste dans « cité par »', () => {
    expect(v.sections.find((s) => s.cle === 'entrant_decide_pour_decision')?.lignes).toMatchObject([{ id: 'ADR-034', champs: [{ cle: 'bloquant', valeur: true }, { cle: 'requisAvant', valeur: 'REV-2026-12' }] }])
    expect(v.sections.find((s) => s.cle === 'entrant_concerne_nc')?.lignes).toHaveLength(1)
    expect(v.citePar).toMatchObject([{ type: 'decision', lignes: [{ id: 'ADR-040' }] }])
  })
  it('aucun lien entrant n’est perdu', () => {
    const detailles = v.sections.filter((s) => s.sens === 'entrant').flatMap((s) => s.lignes.map((l) => l.id))
    const cites = v.citePar.flatMap((g) => g.lignes.map((l) => l.id))
    expect([...detailles, ...cites].sort()).toEqual(fiche.entrants.map((e) => e.source.id).sort())
  })
  it('corps, commentaires et pièces jointes sont repris ; un corps vide est absent', () => {
    expect(v.corps).toContain('Contexte')
    expect(v.commentaires).toHaveLength(1)
    expect(v.piecesJointes).toHaveLength(1)
    expect(construireFiche({ ...fiche, objet: { ...fiche.objet, corps: '  ' } }).corps).toBeNull()
  })
  it('chaque type se construit sans erreur avec une fiche minimale', () => {
    for (const type of Object.keys(CONFIGURATIONS) as ResumeApi['type'][]) {
      expect(() => construireFiche({ objet: { id: 'X-01', type, titre: 't', statut: 's' }, sortants: [], entrants: [] })).not.toThrow()
    }
  })
})

describe('formatage des champs', () => {
  const i18n = creerI18n()
  const outils: OutilsFormat = {
    t: (cle, p) => String(i18n.global.t(cle, p ?? {})),
    te: (cle) => i18n.global.te(cle),
    date: (iso) => `date:${iso}`,
    echeance: (e) => `ech:${e}`,
    nombre: (n) => `n:${n}`,
  }
  const f = (format: Parameters<typeof formaterChamp>[0]['format'], valeur: Parameters<typeof formaterChamp>[0]['valeur'], code?: string) => formaterChamp({ cle: 'classement', format, valeur, ...(code ? { code } : {}) }, outils)
  it('traduit un code neutre, ou affiche le code s’il est inconnu', () => {
    expect(f('code', 'cible')).toBe('Classement : cible')
    expect(f('code', 'zzz')).toBe('zzz')
  })
  it('liste, oui/non, notes, dates et nombres', () => {
    expect(f('liste', ['a', 'b'])).toBe('a, b')
    expect(f('oui_non', true)).toBe('Oui')
    expect(f('oui_non', false)).toBe('Non')
    expect(f('note10', 8)).toBe('8/10')
    expect(f('date', '2026-11-28')).toBe('date:2026-11-28')
    expect(f('nombre', 3)).toBe('n:3')
    expect(f('echeance', '2027-T3')).toBe('ech:2027-T3')
    expect(f('annee', 2027)).toBe('2027')
    expect(f('texte', undefined)).toBe('')
  })
})

describe('markdown assaini', () => {
  it('rend titres, listes, code et tableaux', () => {
    const h = rendreMarkdown('## Titre\n\n- a\n- **b**\n\n`x`\n\n| a | b |\n|---|---|\n| 1 | 2 |')
    expect(h).toContain('<h2>Titre</h2>')
    expect(h).toContain('<li><strong>b</strong></li>')
    expect(h).toContain('<code>x</code>')
    expect(h).toContain('<table>')
  })
  it('le HTML brut est échappé, jamais exécuté', () => {
    const h = rendreMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n<iframe src="//evil"></iframe>')
    expect(h).not.toMatch(/<script|<img|<iframe|onerror=(?!.*&)/)
    expect(h).toContain('&lt;script&gt;')
  })
  it('un lien refusé garde son texte (jamais un paragraphe vide)', () => {
    for (const md of ['[doc](http://intranet)', '[doc](#ancre)', '[doc](./rel)', '[doc](tel:123)', '[doc](/api/commandes/x)', '[doc](/auth/connexion)', '[doc](mailto:a@b.fr)']) {
      const h = rendreMarkdown(md)
      expect(h, md).toContain('doc')
      expect(h, md).not.toMatch(/href=/)
    }
  })
  it.each(['[x](javascript:alert(1))', '[x](JaVaScRiPt:alert(1))', '[x](data:text/html;base64,PHNjcmlwdD4=)', '[x](vbscript:msgbox)', '[x](//evil.example/x)', '[x](http://insecure.example)', '[x](\\\\evil)'])('lien dangereux %s : aucun href', (md) => {
    expect(rendreMarkdown(md)).not.toMatch(/href=/)
  })
  it('garde les liens https et relatifs, avec rel=noopener', () => {
    const h = rendreMarkdown('[a](https://exemple.fr/x) [b](/fiches/INI-009)')
    expect(h).toContain('href="https://exemple.fr/x"')
    expect(h).toContain('href="/fiches/INI-009"')
    expect(h).toContain('rel="noopener noreferrer"')
  })
  it('les images sont retirées (pas de pistage ni de fuite)', () => {
    expect(rendreMarkdown('![x](https://exemple.fr/p.png)')).not.toContain('<img')
  })
  it('les ID cités deviennent des liens vers la fiche, sauf dans le code et dans un lien', () => {
    const h = rendreMarkdown('Voir ADR-034, `INI-001` et [REG-DON-01](https://exemple.fr)')
    expect(h).toContain('<a href="/fiches/ADR-034" rel="noopener noreferrer">ADR-034</a>')
    expect(h).toContain('<code>INI-001</code>')
    expect(h).not.toContain('/fiches/INI-001')
    expect(h).not.toContain('/fiches/REG-DON-01')
  })
  it('le composant Markdown affiche le HTML assaini', () => {
    const w = mount(Markdown, { props: { source: 'Voir INI-009 <b onclick="x()">gras</b>' } })
    expect(w.find('a').attributes('href')).toBe('/fiches/INI-009')
    expect(w.find('b').exists()).toBe(false)
  })
})
