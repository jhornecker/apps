import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SousEnveloppesInitiative from '~/components/budget/SousEnveloppesInitiative.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import { creerI18n } from '~/i18n/options'
import { messageErreur } from '~/utils/erreurs'

const global = { plugins: [creerI18n()] }

describe('ChampSaisie : la saisie remplace la valeur', () => {
  it('sélectionne la valeur à l\'entrée dans le champ, pour que « 4 » remplace « 1 »', async () => {
    const w = mount(ChampSaisie, { props: { modelValue: 1, etiquette: 'Durée', modifiable: true }, global, attachTo: document.body })
    const champ = w.find('input').element as HTMLInputElement
    champ.focus()
    await w.find('input').trigger('focus')
    expect(champ.selectionStart).toBe(0)
    expect(champ.selectionEnd).toBe(champ.value.length)
    w.unmount()
  })
  it('un champ quitté (Tab) envoie sa valeur', async () => {
    const w = mount(ChampSaisie, { props: { modelValue: 1, etiquette: 'Montant', modifiable: true }, global })
    await w.find('input').setValue('4')
    await w.find('input').trigger('blur')
    expect(w.emitted('valider')?.[0]).toEqual([4])
  })
})

describe('erreur de validation : le champ se dit en français', () => {
  const i18n = creerI18n().global
  const t = (cle: string, p?: Record<string, unknown>): string => i18n.t(cle, p ?? {})
  const te = (cle: string): boolean => i18n.te(cle)
  it('« saisie.duree » devient « la durée »', () => {
    const e = { statusCode: 422, data: { erreur: { code: 'validation', chemin: 'saisie.duree' } } }
    const m = messageErreur(e, t, te)
    expect(m).toContain('la durée')
    expect(m).not.toContain('saisie.duree')
  })
})

describe('sous-enveloppes : deux champs quittés à la suite', () => {
  const montants = { alertes: [] } as never
  const complements = { partsExercice: { sousEnveloppes: [0, 0] }, tableau: [], accompagnementPct: 0 } as never
  const liste = [
    { libelle: 'A', montant: 100, nature: 'capex', source: 'interne' },
    { libelle: 'B', montant: 200, nature: 'capex', source: 'interne' },
  ] as never
  it('le second envoi garde le premier changement tant que la relecture n\'est pas arrivée', async () => {
    const w = mount(SousEnveloppesInitiative, { props: { sousEnveloppes: liste, montants, complements, annee: 2027, modifiable: true }, global, shallow: false })
    const champs = w.findAll('[data-champ-montant] input')
    expect(champs.length).toBe(2)
    await champs[0]?.setValue('150')
    await champs[0]?.trigger('blur')
    await champs[1]?.setValue('250')
    await champs[1]?.trigger('blur')
    const envois = w.emitted('changer') as unknown as { montant: number }[][][]
    expect(envois.length).toBe(2)
    expect(envois[1]?.[0]?.map((s) => s.montant)).toEqual([150, 250])
  })
})

describe('pluriel des trimestres', () => {
  it('écrit « 1 trimestre » au singulier', () => {
    const t = creerI18n().global
    expect(t.t('fiche.planning_budget.n_trimestres', { n: 1 }, 1)).toBe('1 trimestre')
    expect(t.t('fiche.planning_budget.n_trimestres', { n: 3 }, 3)).toBe('3 trimestres')
  })
})

describe('verdict : l\'explication d\'un « non conforme » part avec la saisie', () => {
  it('envoie l\'explication pour moyennement/non conforme seulement, et son changement seul suffit', async () => {
    const { saisieAdequationDe } = await import('~/composables/useAdequationBrouillon')
    const base = { criticite: 'haute', utilisateurs: '', criteres: {}, verdicts: { 'REG-A-01': 'non_conforme', 'REG-A-02': 'conforme' }, raisons: {}, explications: { 'REG-A-01': '', 'REG-A-02': '' }, familles: {}, globale: { note: '', motif: '' }, retenue: '', motifRetenue: '', avis: '' } as never
    const apres = JSON.parse(JSON.stringify(base)) as { explications: Record<string, string> }
    apres.explications['REG-A-01'] = 'Échange par fichier plat'
    apres.explications['REG-A-02'] = 'ignorée'
    const s = saisieAdequationDe(apres as never, base, 'technique')
    expect(s.verdicts).toEqual([{ regle: 'REG-A-01', niveau: 'non_conforme', explication: 'Échange par fichier plat' }])
  })
})
