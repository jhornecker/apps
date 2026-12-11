import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { lireDescripteur, validerDescripteur, type Descripteur } from '../descripteur.ts'
import type { Secrets } from '../secrets.ts'

/** Données d'essai : fictives, jamais de valeur réelle. */

export const CHEMIN_EXEMPLE = fileURLToPath(new URL('../../../exemples/client.exemple.yaml', import.meta.url))
export const CHEMIN_SECRETS_EXEMPLE = fileURLToPath(new URL('../../../exemples/secrets.exemple.yaml', import.meta.url))

export const texteExemple = (): string => readFileSync(CHEMIN_EXEMPLE, 'utf8')

export const descripteurExemple = (): Descripteur => lireDescripteur(texteExemple())

/** Variante « acme » modifiée par fusion superficielle de clés de premier niveau. */
export const descripteurAvec = (surcharge: Readonly<Record<string, unknown>>): Descripteur => {
  const brut = lireBrut()
  return lireDescripteurObjet({ ...brut, ...surcharge })
}

const lireBrut = (): Record<string, unknown> => parse(texteExemple()) as Record<string, unknown>
const lireDescripteurObjet = (o: unknown): Descripteur => validerDescripteur(o)

export const SECRETS_ESSAI: Secrets = {
  CADRE_SESSION_CLE: 'cle-de-session-essai-0123456789abcdefghijklmnopqrstuvwxyz',
  CADRE_OIDC_CLIENT_SECRET: 'secret-oidc-essai',
}

/** Descripteur qui active toutes les options : sert à vérifier que le gabarit n'oublie aucune variable. */
export const descripteurMaximal = (): Descripteur =>
  descripteurAvec({
    session_duree_s: 3600,
    donnees_depart: 'demo-assurance',
    offre: {
      extensions: ['architecture'],
      licence_paliers: [25, 50],
      mcp: {
        actif: true,
        audience: 'cadre-acme-mcp',
        url: 'https://cadre.acme.exemple/mcp',
        scopes: 'cadre.lecture',
        origines: 'https://cadre.acme.exemple',
        debit_max: 60,
        debit_fenetre_s: 60,
        reindex_s: 60,
      },
      assistant: {
        fournisseur: 'openai',
        url: 'https://ia.acme.exemple/v1',
        modele: 'm',
        modele_simple: 'ms',
        modele_orchestration: 'mo',
        modele_analyse: 'ma',
        delai_ms: 240000,
        max_jetons: 16000,
        reflexion: 'desactivee',
      },
      notifications: {
        mode: 'smtp',
        expediteur: 'cadre@acme.exemple',
        langue: 'fr',
        intervalle_min: 60,
        graph_tenant: 'tenant-graph',
        graph_client_id: 'client-graph',
        smtp_hote: 'smtp.acme.exemple',
        smtp_port: 587,
        smtp_tls_implicite: false,
        smtp_utilisateur: 'cadre',
      },
      transcriptions: {
        defaut: 'teams',
        teams_tenant: 'tenant-teams',
        teams_client_id: 'client-teams',
        teams_organisateur: 'orga@acme.exemple',
        plaud_url: 'https://plaud.acme.exemple/mcp',
        plaud_outil: 'get_transcript',
      },
      gabarits_rendu: true,
    },
  })

export const SECRETS_MAXIMAUX: Secrets = {
  ...SECRETS_ESSAI,
  CADRE_ASSISTANT_CLE: 'cle-ia-essai',
  CADRE_GRAPH_CLIENT_SECRET: 'secret-graph-essai',
  CADRE_TEAMS_CLIENT_SECRET: 'secret-teams-essai',
  CADRE_SMTP_MOT_DE_PASSE: 'mdp-smtp-essai',
  CADRE_PLAUD_MCP_JETON: 'jeton-plaud-essai',
  CADRE_HUB_JETON: 'jeton-hub-essai',
}
