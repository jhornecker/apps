import { DECISIONS_ARBITRAGE, type CodeProbleme, type DecisionArbitrage, type SourceMasse } from '@cadre/domaine'
import type { Cellule, Classeur, MiseEnForme } from '../../ports/import.ts'
import { TEXTES_ARBITRAGE_FR, type TextesArbitrage } from './textes-arbitrage.ts'

/**
 * Le fichier d'arbitrage (UX-E13-L5, § 7) : **seulement** les lignes à problème d'une source (jamais une colonne non utilisée, jamais un objet invisible : `aProbleme` ne les porte pas).
 * Feuilles `arbitrage_<type>`, `listes` (décisions permises) et `lisez-moi` (qui garde l'identifiant de lecture pour reconnaître le redépôt). Colonnes : `ligne`, `id`, `titre`
 * (le nom tel qu'écrit dans la source), un champ par colonne retenue, `probleme`, `decision`. Une ligne sans correspondance est en fin de feuille, décision `ignorer` d'office.
 * Les cellules texte qui commencent par `=`, `+`, `-` ou `@` sont protégées par l'écrivain xlsx.
 */

const ENTETE_LECTURE = 'lecture'

const lettre = (n: number): string => {
  let r = ''
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) r = String.fromCharCode(65 + ((i - 1) % 26)) + r
  return r
}

export const construireArbitrage = (source: SourceMasse, textes: TextesArbitrage = TEXTES_ARBITRAGE_FR): { classeur: Classeur; mise: MiseEnForme } => {
  const champs = [...new Set(source.aProbleme.flatMap((l) => l.valeurs.map((v) => v.champ)))]
  const ordre = [...source.aProbleme.filter((l) => l.probleme !== null), ...source.aProbleme.filter((l) => l.probleme === null)]
  const nomFeuille = `arbitrage_${source.type}`
  const entetes: Cellule[] = ['ligne', 'id', 'titre', ...champs, 'probleme', 'decision']
  const lignes: Cellule[][] = [entetes]
  for (const l of ordre) {
    const sans = l.probleme === null
    lignes.push([
      l.rang, l.cible ?? '', l.libelle,
      ...champs.map((c) => {
        const v = l.valeurs.find((x) => x.champ === c)?.valeur
        return v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : v
      }),
      l.probleme === null ? '' : textes.problemes[l.probleme as CodeProbleme],
      sans ? 'ignorer' : (l.decision ?? ''),
    ])
  }
  const colDecision = entetes.length
  const mise: MiseEnForme = {
    surlignees: ordre.flatMap((l, i) => (l.probleme === null ? [] : [{ feuille: nomFeuille, ligne: i + 2, colonne: colDecision }])),
    listes: [{ feuille: nomFeuille, plage: `${lettre(colDecision)}2:${lettre(colDecision)}${String(Math.max(2, lignes.length))}`, source: `listes!$A$2:$A$${String(DECISIONS_ARBITRAGE.length + 1)}` }],
    largeurs: [{ feuille: nomFeuille, colonne: 3, largeur: 30 }, { feuille: nomFeuille, colonne: colDecision, largeur: 22 }],
  }
  const classeur: Classeur = {
    feuilles: [
      { nom: nomFeuille, lignes },
      { nom: 'listes', lignes: [['decision'], ...DECISIONS_ARBITRAGE.map((d) => [d])] },
      { nom: 'lisez-moi', lignes: [...textes.lisezMoi.map((t) => [t]), [ENTETE_LECTURE, source.lecture]] },
    ],
  }
  return { classeur, mise }
}

export type ArbitrageLu = { readonly lecture: string; readonly decisions: ReadonlyMap<number, { readonly decision: DecisionArbitrage | null; readonly id: string | null }> }

/** Relit un classeur d'arbitrage redéposé : l'identifiant de lecture et, par rang de ligne, la décision et l'identifiant saisi. `null` si ce n'en est pas un. */
export const lireArbitrage = (classeur: Classeur): ArbitrageLu | null => {
  const feuille = classeur.feuilles.find((f) => /^arbitrage_/.test(f.nom))
  const lisez = classeur.feuilles.find((f) => f.nom === 'lisez-moi')
  const lecture = lisez?.lignes.find((l) => l[0] === ENTETE_LECTURE)?.[1]
  if (feuille === undefined || typeof lecture !== 'string' || !/^TAB-\d{1,2}$/.test(lecture)) return null
  const entete = (feuille.lignes[0] ?? []).map((c) => (typeof c === 'string' ? c.trim() : ''))
  const [iLigne, iId, iDecision] = [entete.indexOf('ligne'), entete.indexOf('id'), entete.indexOf('decision')]
  if (iLigne < 0 || iDecision < 0) return null
  const decisions = new Map<number, { decision: DecisionArbitrage | null; id: string | null }>()
  for (const l of feuille.lignes.slice(1)) {
    const rang = Number(l[iLigne])
    if (!Number.isInteger(rang) || rang < 1) continue
    const brut = typeof l[iDecision] === 'string' ? l[iDecision].trim().replace(/^'/, '') : ''
    const decision = (DECISIONS_ARBITRAGE as readonly string[]).includes(brut) ? (brut as DecisionArbitrage) : null
    const idBrut = iId < 0 ? '' : String(l[iId] ?? '').trim().replace(/^'/, '')
    decisions.set(rang, { decision, id: idBrut === '' ? null : idBrut })
  }
  return { lecture, decisions }
}
