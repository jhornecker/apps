import { ErreurDomaineNonAutorise, type Configuration, type DepotLots, type DepotObjets, type Horloge, type Index, type JournalAcces } from '@cadre/application'
import { creerVerificateurJetons } from '@cadre/adaptateur-identite'
import { creerServeurMcp, evenementDemarrage, fabriqueCasLots, fabriqueRegistre, lireConfigurationMcp, PERIMETRE_V1 } from '@cadre/mcp'
import { assainirChampsJournal, type Extension } from '@cadre/domaine'

/**
 * Montage du serveur MCP **dans le processus de l'API** quand `CADRE_MCP_ECRITURE=actif` (LLD mcp-ecriture § 8, UX-E14-F04) : un seul processus écrit,
 * donc les mêmes verrous (`enEcriture`), le même dépôt et le même index que l'API. Le MCP séparé (lecture seule) reste possible sans cette variable.
 * Cette composition est le seul fichier de l'API qui connaît `@cadre/mcp` (règle d'architecture `api-sans-mcp`, exception à ce fichier).
 */
export const SCOPE_ECRITURE = 'cadre.ecriture'

export const demarrerMcpEcriture = async (
  source: Configuration,
  deps: { depot: DepotObjets; index: Index; horloge: Horloge; journal: JournalAcces; lots: DepotLots; extensions: readonly Extension[]; lienBase: string; journaliser: (ligne: Record<string, string | number | boolean>) => void },
): Promise<void> => {
  const etat = await lireConfigurationMcp(source)
  if (!etat.actif) {
    deps.journaliser({ evenement: 'mcp_ecriture_inactif', raison: etat.raison })
    return
  }
  const c = etat.configuration
  const registre = fabriqueRegistre({ depot: deps.depot, index: deps.index, horloge: deps.horloge, journal: deps.journal, extensions: deps.extensions })
  // UX-E15-F08 : même filtre de domaines que l'API et que le MCP séparé. Une adresse hors domaines est refusée comme un jeton invalide (401), refus journalisé sans l'adresse.
  const verifier = creerVerificateurJetons(
    { emetteur: c.emetteur, audience: c.audience, claimGroupes: c.claimGroupes, groupes: c.groupes, domainesAutorises: c.domainesAutorises },
    { refusDomaine: (r) => console.warn(JSON.stringify(assainirChampsJournal({ evenement: 'acces_refuse_domaine', raison: r.raison, domaine: r.domaine }))) },
  )
  const authentifier = async (jeton: string) => {
    try {
      return await verifier(jeton)
    } catch (e) {
      if (e instanceof ErreurDomaineNonAutorise) return undefined
      throw e
    }
  }
  const serveur = await creerServeurMcp({
    authentifier,
    fabriqueRegistre: registre,
    url: c.url,
    emetteur: c.emetteur,
    scopes: [...new Set([...c.scopes, SCOPE_ECRITURE])],
    perimetre: PERIMETRE_V1,
    debit: c.debit,
    origines: c.origines,
    ecriture: { cas: fabriqueCasLots({ depot: deps.depot, index: deps.index, horloge: deps.horloge, journal: deps.journal, lots: deps.lots, extensions: deps.extensions }), lienBase: deps.lienBase, scope: SCOPE_ECRITURE },
  })
  deps.journaliser({ evenement: 'mcp_ecriture_actif', ...evenementDemarrage(etat, []) as Record<string, string | number | boolean> })
  await serveur.listen({ host: c.hote, port: c.port })
  console.info(`serveur MCP Cadre (écriture par lots) à l'écoute sur ${c.hote}:${String(c.port)}, dans le processus de l'API`)
}
