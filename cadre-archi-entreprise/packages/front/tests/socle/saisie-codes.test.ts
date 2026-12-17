import { describe, expect, it } from 'vitest'
import { creerI18n } from '~/i18n/options'
import { lignesValeur, parametresSignal, texteCode, texteSignal, type FormateurSaisie } from '~/utils/saisie'

// UX-E13-L2 : un code neutre servi par le serveur est toujours traduit par l'espace de son champ ; jamais montré tel quel quand sa traduction existe.

const i18n = creerI18n()
const g = i18n.global
const f: FormateurSaisie = {
  t: (cle, p) => g.t(cle, p ?? {}) as string,
  te: (cle) => g.te(cle),
  n: (v, format) => g.n(v, format) as string,
  d: (v, format) => g.d(v, format) as string,
  portefeuille: (code) => ({ socle: 'Socle technique' })[code] ?? code,
}

describe('texteCode', () => {
  it.each([
    ['nature', 'application', 'progiciel', 'Progiciel'],
    ['hebergement', 'application', 'on_premise', 'Sur site'],
    ['famille', 'regle', 'integration', 'Intégration'],
    ['niveau', 'regle', 'urbanisme', 'Urbanisme'],
    ['force', 'regle', 'recommandee', 'Recommandée'],
    ['verification', 'regle', 'flux', 'Flux'],
    ['typeInstance', 'instance', 'comite_dsi', 'Comité DSI'],
    ['organe', 'instance', 'design_authority', 'Design Authority'],
    ['priorite', 'initiative', 'p1', 'P1'],
    ['priorite', 'gap', 'haute', 'Haute'],
    ['statut', 'initiative', 'brouillon', 'Brouillon'],
    ['portefeuille', 'initiative', 'socle', 'Socle technique'],
  ])('%s (%s) : %s se lit « %s »', (champ, type, code, attendu) => {
    expect(texteCode(champ, type, code, f)).toBe(attendu)
  })

  it('un code sans traduction reste lisible tel quel', () => {
    expect(texteCode('nature', 'application', 'inconnu', f)).toBe('inconnu')
    expect(texteCode('champInconnu', 'initiative', 'x', f)).toBe('x')
  })
})

describe('paramètres des signaux et des notes', () => {
  it('le statut suit l\'espace du type, le portefeuille le paramétrage, le champ son libellé, le code l\'espace du champ', () => {
    expect(parametresSignal({ id: 'INI-002', statut: 'en_instruction', portefeuille: 'socle' }, f, 'initiative')).toEqual({ id: 'INI-002', statut: 'En instruction', portefeuille: 'Socle technique' })
    expect(parametresSignal({ id: 'GAP-1', statut: 'couvert' }, f, 'gap')).toEqual({ id: 'GAP-1', statut: 'Couvert' })
    expect(parametresSignal({ champ: 'priorite', brut: 'urgent', code: 'p1' }, f, 'initiative')).toEqual({ champ: 'Priorité', brut: 'urgent', code: 'P1' })
    expect(parametresSignal({ brut: 'x', code: 'haute' }, f, 'gap', 'priorite')).toEqual({ brut: 'x', code: 'Haute' })
  })

  it('une note de ligne « lu comme » dit le code par le libellé du champ de la ligne', () => {
    expect(texteSignal({ code: 'lu_comme', parametres: { brut: 'cours d\'instruction', code: 'en_instruction' } }, 'initiative', f, 'statut')).toBe('« cours d\'instruction » lu comme En instruction')
    expect(texteSignal({ code: 'lu_comme_choix', parametres: { brut: 'Infra', code: 'socle' } }, 'initiative', f, 'portefeuille')).toBe('« Infra » lu comme Socle technique, à votre choix')
  })
})

describe('lignesValeur : pourcentages transverses et répartition par trimestre (Assistant et Excel, lot 1)', () => {
  it('une ligne par fonction traduite, « retiré » pour un pourcentage effacé', () => {
    const l = lignesValeur({ genre: 'pourcentages', lignes: [{ code: 'securite', pourcentage: 5 }, { code: 'data', pourcentage: null }] }, 'transversesPct', 'initiative', f)
    expect(l[0]).toMatch(/^Sécurité : 5\s?%$/)
    expect(l[1]).toContain('Data : retiré')
  })
  it('une ligne par trimestre puis le total, jamais le code 2027-T2', () => {
    const l = lignesValeur({ genre: 'repartition', lignes: [{ trimestre: '2027-T2', montant: 265_000 }, { trimestre: '2027-T3', montant: null }], total: 265_000 }, 'modulation', 'initiative', f)
    expect(l).toHaveLength(3)
    expect(l.join(' ')).not.toContain('2027-T2')
    expect(l[1]).toContain('prévu d\'origine')
    expect(l[2]).toMatch(/^Total /)
  })
})

describe('avecAlerteReelle : « relisez-la » ne fait pas dire « quand même » au bouton (5e passe Haiku, C10)', () => {
  it('un rappel de prudence seul n\'est pas une alerte réelle ; une autre alerte l\'est', async () => {
    const { avecAlerteReelle } = await import('~/utils/saisie')
    expect(avecAlerteReelle([{ code: 'fondee_sur_donnees' }])).toBe(false)
    expect(avecAlerteReelle([])).toBe(false)
    expect(avecAlerteReelle([{ code: 'fondee_sur_donnees' }, { code: 'statut_final' }])).toBe(true)
  })
})
