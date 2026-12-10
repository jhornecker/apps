import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { ETAPES_MIGRATION, ParametragePortefeuillesFichiers, migrer } from '../src/index.ts'
import { analyser } from '../src/format.ts'

// LLD exercice-budgetaire § 3 : la capacité en ETP saisie par portefeuille passe aux équipes du Paramétrage.
const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})
const racineTemp = async (): Promise<string> => {
  const racine = await mkdtemp(join(tmpdir(), 'cadre-capacite-'))
  nettoyages.push(() => rm(racine, { recursive: true, force: true }))
  return racine
}
const ligne = (portefeuille: string, capacite: string | null) => `  - portefeuille: ${portefeuille}
    enveloppe: null
    tj: null
${capacite === null ? '' : `    capacite_etp: ${capacite}\n`}`
const EXERCICE = (annee: number, lignes: string) => `---
id: EXE-${String(annee)}
type: exercice
statut: ouvert
annee: ${String(annee)}
titre: Budget ${String(annee)}
portefeuilles:
${lignes}transverses:
  - code: pmo
    libelle: null
    pourcentage: 2
    capacite_etp: 1.5
    active: true
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
---
Corps
`
const PARAMETRAGE = `# Commentaire gardé
origines: [metier]
portefeuilles:
  - { code: digital, libelle: Digital }
  - { code: finance, libelle: Finance }
  - { code: data, libelle: Data }
equipes:
  - { code: fin_si, libelle: SI finance, portefeuille: finance, personnes: 3 }
  - { code: digital_defaut, libelle: Déjà prise, portefeuille: null, personnes: 1 }
`
const SEULEMENT = { etapes: ETAPES_MIGRATION.filter((e) => e.code === 'capacite_equipes') }
const horloge = new HorlogeFixe('2026-12-10T10:00:00.000Z')

const preparer = async () => {
  const racine = await racineTemp()
  await mkdir(join(racine, 'exercices'), { recursive: true })
  await mkdir(join(racine, 'parametrage'), { recursive: true })
  await writeFile(join(racine, 'parametrage', 'portefeuilles.yaml'), PARAMETRAGE)
  await writeFile(join(racine, 'exercices', 'EXE-2026.md'), EXERCICE(2026, ligne('digital', '5') + ligne('data', null)))
  await writeFile(join(racine, 'exercices', 'EXE-2027.md'), EXERCICE(2027, ligne('digital', '8.5') + ligne('finance', '4') + ligne('data', 'null') + ligne('inconnu', '2')))
  return racine
}

describe('migration : étape capacite_equipes', () => {
  it('à blanc : annonce l’équipe par défaut (valeur la plus récente, arrondie au supérieur, code libre), n’écrit rien', async () => {
    const racine = await preparer()
    const avant = await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    const r = await migrer(racine, horloge, { ...SEULEMENT, aBlanc: true })
    expect(r.entrees).toEqual([
      { etape: 'capacite_equipes', id: 'EXE-2027', action: 'modifie', detail: 'equipe_par_defaut:digital_defaut_2 personnes:9' },
      { etape: 'capacite_equipes', id: 'EXE-2027', action: 'ignore', detail: 'capacite_etp_ignoree:finance ecart:1' },
      { etape: 'capacite_equipes', id: 'EXE-2027', action: 'a_saisir', detail: 'capacite_etp_ignoree:inconnu portefeuille_inconnu' },
      { etape: 'capacite_equipes', id: 'EXE-2027', action: 'modifie', detail: 'capacite_etp_retiree' },
      { etape: 'capacite_equipes', id: 'EXE-2026', action: 'ignore', detail: 'capacite_etp_ignoree:digital ecart:-4' },
      { etape: 'capacite_equipes', id: 'EXE-2026', action: 'modifie', detail: 'capacite_etp_retiree' },
    ])
    expect(r.fichierJournal).toBeNull()
    expect(await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')).toBe(avant)
    expect(await readFile(join(racine, 'exercices', 'EXE-2027.md'), 'utf8')).toContain('capacite_etp: 8.5')
  })

  it('réel : crée l’équipe dans le paramétrage (commentaires gardés), retire la clé des portefeuilles, garde celle des transverses ; idempotente', async () => {
    const racine = await preparer()
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.resume).toMatchObject({ modifie: 3, erreur: 0 })
    const yaml = await readFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(yaml).toContain('# Commentaire gardé')
    const etat = await new ParametragePortefeuillesFichiers(racine).lire()
    expect(etat.erreur).toBeNull()
    expect(etat.parametrage.equipes.find((e) => e.code === 'digital_defaut_2')).toMatchObject({ libelle: 'Équipe par défaut', portefeuille: 'digital', personnes: 9, active: true })
    expect(etat.parametrage.equipes.find((e) => e.code === 'digital_defaut_2')?.coutInternes).toBeUndefined()
    for (const id of ['EXE-2026', 'EXE-2027']) {
      const texte = await readFile(join(racine, 'exercices', `${id}.md`), 'utf8')
      const lu = analyser(texte)
      expect(lu.ok && lu.valeur.type === 'exercice' && lu.valeur.transverses[0]?.capaciteEtp).toBe(1.5)
      expect(texte.slice(texte.indexOf('portefeuilles:'), texte.indexOf('transverses:'))).not.toContain('capacite_etp')
    }
    const encore = await migrer(racine, horloge, SEULEMENT)
    expect(encore.entrees.map((e) => e.detail)).toEqual(['deja_migre', 'deja_migre'])
    expect((await new ParametragePortefeuillesFichiers(racine).lire()).parametrage.equipes).toHaveLength(3)
  })

  it('paramétrage illisible : l’exercice n’est pas touché', async () => {
    const racine = await preparer()
    await writeFile(join(racine, 'parametrage', 'portefeuilles.yaml'), 'portefeuilles: [ { code: ')
    const r = await migrer(racine, horloge, SEULEMENT)
    expect(r.entrees.map((e) => [e.id, e.action, e.detail])).toEqual([['EXE-2027', 'erreur', 'parametrage_invalide'], ['EXE-2026', 'erreur', 'parametrage_invalide']])
    expect(await readFile(join(racine, 'exercices', 'EXE-2027.md'), 'utf8')).toContain('capacite_etp: 8.5')
  })
})
