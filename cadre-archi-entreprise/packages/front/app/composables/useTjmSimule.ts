import { reactive } from 'vue'

/**
 * TJM moyen interne et externe (UX-E34, maquette) : valeur globale du client, surcharge par portefeuille, surcharge par équipe. SIMULÉ : l'état vit dans le
 * navigateur (module partagé), le serveur n'a pas encore de modèle de TJM. Priorité : équipe, puis portefeuille, puis valeur globale ; un champ vide hérite.
 */
export type Nature = 'interne' | 'externe'
export type Origine = 'equipe' | 'portefeuille' | 'global'
export type Surcharge = { interne: number | null; externe: number | null }
export type TjmResolu = { valeur: number; origine: Origine }

const vide = (): Surcharge => ({ interne: null, externe: null })
const etat = reactive({
  global: { interne: 520, externe: 680 } as { interne: number; externe: number },
  portefeuilles: { digital: { interne: 560, externe: null }, finance: { interne: null, externe: 640 } } as Record<string, Surcharge>,
  equipes: { portail: { interne: null, externe: 610 }, comptabilite: { interne: 500, externe: null } } as Record<string, Surcharge>,
})

export const useTjmSimule = () => {
  const portefeuille = (code: string): Surcharge => etat.portefeuilles[code] ?? vide()
  const equipe = (code: string): Surcharge => etat.equipes[code] ?? vide()
  /** Valeur héritée par un niveau : ce que verrait l'équipe (ou le portefeuille) si elle n'avait pas la sienne. */
  const hériteDuPortefeuille = (ptf: string | null, nature: Nature): TjmResolu => {
    const p = ptf === null ? null : portefeuille(ptf)[nature]
    return p === null || p === undefined ? { valeur: etat.global[nature], origine: 'global' } : { valeur: p, origine: 'portefeuille' }
  }
  const resoudre = (ptf: string | null, eq: string | null, nature: Nature): TjmResolu => {
    const e = eq === null ? null : equipe(eq)[nature]
    return e === null || e === undefined ? hériteDuPortefeuille(ptf, nature) : { valeur: e, origine: 'equipe' }
  }
  return {
    etat,
    portefeuille,
    equipe,
    hériteDuPortefeuille,
    resoudre,
    definirGlobal: (nature: Nature, v: number): void => { etat.global[nature] = v },
    definirPortefeuille: (code: string, s: Surcharge): void => { etat.portefeuilles[code] = s },
    definirEquipe: (code: string, s: Surcharge): void => { etat.equipes[code] = s },
    nbPortefeuilles: (): number => Object.values(etat.portefeuilles).filter((s) => s.interne !== null || s.externe !== null).length,
    nbEquipes: (): number => Object.values(etat.equipes).filter((s) => s.interne !== null || s.externe !== null).length,
  }
}
