import type { LotEcriture, LotEcritureId } from '@cadre/domaine'

/**
 * Stockage des lots d'écriture (LLD mcp-ecriture § 4) : **par utilisateur**, hors de l'index des objets et hors export du référentiel.
 * Le lot d'un autre utilisateur est, pour l'appelant, un lot qui n'existe pas.
 */
export interface DepotLots {
  /** Alloue le numéro suivant (`LOT-n`). */
  prochainId(): Promise<LotEcritureId>
  lire(proprietaire: string, id: string): Promise<LotEcriture | undefined>
  /** Écriture atomique ; remplace le lot de même propriétaire et même ID. */
  ecrire(lot: LotEcriture): Promise<void>
  lister(proprietaire: string): Promise<readonly LotEcriture[]>
}

/** Adaptateur mémoire : tests, maquette. */
export const depotLotsMemoire = (): DepotLots => {
  const lots = new Map<string, LotEcriture>()
  let n = 0
  const cle = (p: string, id: string) => `${p}\u0000${id}`
  return {
    prochainId: () => Promise.resolve(`LOT-${String(++n)}` as LotEcritureId),
    lire: (p, id) => Promise.resolve(lots.get(cle(p, id))),
    ecrire: (lot) => { lots.set(cle(lot.proprietaire, lot.id), JSON.parse(JSON.stringify(lot)) as LotEcriture); return Promise.resolve() },
    lister: (p) => Promise.resolve([...lots.values()].filter((l) => l.proprietaire === p).map((l) => JSON.parse(JSON.stringify(l)) as LotEcriture)),
  }
}
