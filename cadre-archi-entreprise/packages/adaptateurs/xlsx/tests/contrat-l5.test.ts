import type { Classeur, EcrivainClasseur, LecteurClasseur, MiseEnForme, OptionsLecture } from '@cadre/application'
import { describe, expect, it } from 'vitest'
import { EcrivainXlsx, LecteurCsv, LecteurXlsx } from '../src/index.ts'

// UX-E13-L5 : contrat des ports de classeur pour une source libre. Les corps (valeur en cache, csv, surlignage, listes) sont écrits par dev-back ;
// ce fichier fixe les signatures et liste le travail (`todo`).

describe('contrat des ports de classeur (UX-E13-L5)', () => {
  it('les trois adaptateurs répondent aux ports, options comprises', () => {
    const options: OptionsLecture = { formules: 'valeur_en_cache' }
    const lecteurs: readonly LecteurClasseur[] = [new LecteurXlsx(), new LecteurCsv()]
    for (const l of lecteurs) expect(typeof l.lire).toBe('function')
    const mise: MiseEnForme = { surlignees: [{ feuille: 'arbitrage_initiatives', ligne: 3, colonne: 4 }], listes: [{ feuille: 'arbitrage_initiatives', plage: 'D3:D40', source: "'listes'!$A$2:$A$40" }], largeurs: [{ feuille: 'arbitrage_initiatives', colonne: 1, largeur: 12 }] }
    const ecrivain: EcrivainClasseur = new EcrivainXlsx()
    const classeur: Classeur = { feuilles: [{ nom: 'a', lignes: [['x']] }] }
    expect(ecrivain.ecrire(classeur, mise).length).toBeGreaterThan(0)
    expect(options.formules).toBe('valeur_en_cache')
  })
  it('le mode par défaut refuse toujours une formule : la collecte et la notation ne changent pas', () => {
    expect(new LecteurXlsx().lire(new Uint8Array([1, 2, 3]), { formules: 'refuser' })).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'format' } })
  })
  it.todo('LecteurXlsx, valeur_en_cache : la valeur calculée par Excel est lue, la formule jamais évaluée ; sans valeur ou en erreur : null, comptée dans `formulesSansValeur`')
  it.todo('LecteurXlsx, valeur_en_cache : macros, liens externes et archives démesurées refusés comme en mode `refuser`')
  it.todo('LecteurXlsx : `masquee` (feuille) et `colonnesMasquees` (rang à partir de 1)')
  it.todo('LecteurCsv : UTF-8 strict puis Windows-1252, séparateur `;` `,` tabulation `|`, tout est texte (`=1+1` reste `=1+1`), 2 000 lignes, 100 colonnes')
  it.todo('EcrivainXlsx : cellules surlignées (un style), listes de validation par plage (seule formule), largeurs ; relu par LecteurXlsx en mode `refuser` sans erreur')
})
