import type { Decision, DateIso } from '@cadre/domaine'
import type { DepotObjets } from '../ports/depot-objets.ts'

/**
 * Date à laquelle l'ADR est devenu « proposé » : début de la série ininterrompue de versions proposées, retrouvée dans
 * l'historique. Commenter, inscrire ou reporter ne la remet pas à zéro (contrairement à `modifieLe`).
 */
export const dateProposition = async (depot: DepotObjets, adr: Decision): Promise<DateIso> => {
  const versions = [...(await depot.versions(adr.id))].sort((a, b) => a.date.localeCompare(b.date))
  let debut = adr.modifieLe
  for (let i = versions.length - 1; i >= 0; i -= 1) {
    const ref = versions[i]?.ref
    const v = ref === undefined ? undefined : await depot.lireVersion(adr.id, ref)
    if (v === undefined || !v.ok || v.valeur.type !== 'decision' || v.valeur.statut !== 'soumise') break
    debut = v.valeur.modifieLe
  }
  return debut
}

