import type { creerRouteur } from './routeur.ts'
import type { HorlogeMaquette } from './horloge.ts'

/**
 * Tags « famille : valeur » des initiatives (jeu fictif) : posés par la vraie commande `modifierObjet` (le champ `tags` existe sur tous les objets).
 * Les liens directs initiative → enjeu sont posés par la vraie commande `gererLien` (lien `sert`).
 */
type Routeur = ReturnType<typeof creerRouteur>

const TAGS: Readonly<Record<string, readonly string[]>> = {
  'INI-001': ['Programme : Distributeurs', 'Nature : opportunité', 'Impact : commerce', 'Impact : finance', 'Réf. PPM : PPM-4821'],
  'INI-002': ['Programme : Socle 2027', 'Nature : obligatoire', 'Impact : finance', 'Impact : logistique'],
  'INI-003': ['Programme : Socle 2027', 'Nature : opportunité', 'Impact : logistique'],
  'INI-004': ['Programme : Conformité', 'Nature : obligatoire', 'Impact : finance'],
  'INI-006': ['Programme : Distributeurs', 'Nature : opportunité', 'Impact : commerce', 'Données : client'],
  'INI-007': ['Programme : Données', 'Nature : opportunité', 'Impact : finance', 'Données : pilotage'],
  'INI-008': ['Programme : Données', 'Nature : opportunité', 'Données : produit'],
  'INI-012': ['Programme : Distributeurs', 'Nature : opportunité', 'Impact : commerce'],
}

type Identite = { utilisateur: () => { id: string; roles: readonly ['architecte'] } }
type Arbre = { strategiques: { id: string; code: string; operationnels: { id: string; code: string }[] }[] }

/** « Via un gap » : des initiatives visent, par la vraie commande, des gaps déjà rattachés à des enjeux opérationnels (le serveur calcule ensuite le lien). */
const viserGaps = async (routeur: Routeur, identite: Identite, idDe: (code: string) => string | undefined): Promise<void> => {
  const viaGap: Record<string, readonly string[]> = { 'INI-007': ['O2.1', 'O2.3'], 'INI-006': ['O1.2'], 'INI-002': ['O3.3'] }
  for (const [ini, codes] of Object.entries(viaGap)) {
    for (const code of codes) {
      const enjeu = idDe(code)
      if (enjeu === undefined) continue
      const gaps = (await routeur.appeler('GET', `/objets?type=gap&enjeu=${enjeu}`, undefined, identite))?.corps as { id: string }[] | undefined
      const gap = gaps?.[0]?.id
      if (gap === undefined) continue
      await routeur.appeler('POST', '/commandes/lierInitiative', { id: ini, action: 'ajouter', lien: { type: 'vise', cible: gap, niveau: 'contribue' } }, identite)
    }
  }
}

/** Liens directs initiative → enjeu, par la vraie commande `gererLien` (lien `sert`). */
const lierEnjeux = async (routeur: Routeur, identite: Identite, idDe: (code: string) => string | undefined): Promise<void> => {
  const directs: Record<string, readonly string[]> = { 'INI-001': ['S2'], 'INI-002': ['S3', 'O3.1'], 'INI-007': ['S2', 'O3.1'], 'INI-008': ['S2'], 'INI-004': ['S1'] }
  for (const [ini, codes] of Object.entries(directs)) {
    for (const code of codes) {
      const cible = idDe(code)
      if (cible === undefined) continue
      const r = await routeur.appeler('POST', '/commandes/gererLien', { id: ini, action: 'ajouter', lien: { type: 'sert', cible } }, identite)
      if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_tags: ${ini} sert ${code} -> ${JSON.stringify(r?.corps)}`)
    }
  }
}

export const jouerScenarioTags = async (routeur: Routeur, horloge: HorlogeMaquette): Promise<void> => {
  const identite: Identite = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }
  horloge.regler('2026-11-29T09:00:00.000Z')
  for (const [id, tags] of Object.entries(TAGS)) {
    const r = await routeur.appeler('POST', '/commandes/modifierObjet', { id, champs: { tags: [...tags] } }, identite)
    if (r === undefined || r.statut >= 400) throw new Error(`scenario_maquette_tags: ${id} -> ${JSON.stringify(r?.corps)}`)
  }
  const arbre = (await routeur.appeler('GET', '/enjeux/arbre', undefined, identite))?.corps as Arbre | undefined
  const idDe = (code: string): string | undefined => arbre?.strategiques.flatMap((s) => [s, ...s.operationnels]).find((e) => e.code === code)?.id
  await viserGaps(routeur, identite, idDe)
  await lierEnjeux(routeur, identite, idDe)
}
