import { err, ok, type Result } from '@cadre/domaine'
import { NIVEAU_USAGE, type Assistant, type DemandeAssistant, type ErreurAssistant, type NiveauModele, type ReponseAssistant } from '@cadre/application'
import { z } from 'zod'
import { posterJson, DELAI_DEFAUT_MS, type Fetch } from './http.ts'
import { imagesDeDemande, texteDeDemande, type Prompt } from './prompts.ts'
import { Reflexion } from './reflexion.ts'

const Reponse = z.object({
  model: z.string().optional(),
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  stop_reason: z.string().nullish(),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }).optional(),
})

/** Réponse structurée longue (carte de capacités) et modèles qui « réfléchissent » : 4096 était trop court. */
export const MAX_JETONS_DEFAUT = 16_000

export type OptionsAnthropic = {
  readonly url: string
  /** Modèle de chaque niveau (UX-E10-F16) ; le niveau d'un usage vient de `NIVEAU_USAGE`. */
  readonly modeles: Readonly<Record<NiveauModele, string>>
  readonly cle: string
  readonly delaiMs?: number | undefined
  readonly maxJetons?: number | undefined
  /** Désactive la réflexion interne du modèle (`thinking: disabled`, ou `between_tools` si le modèle refuse `disabled`) : plus de jetons pour la réponse, plus rapide. */
  readonly sansReflexion?: boolean | undefined
  readonly fetch: Fetch
  readonly prompts: Readonly<Record<DemandeAssistant['usage'], Prompt>>
}

/** Texte seul : une chaîne ; avec images : blocs `image` (base64) puis `text`. */
const contenuUtilisateur = (demande: DemandeAssistant): string | readonly Record<string, unknown>[] => {
  const texte = texteDeDemande(demande)
  const images = imagesDeDemande(demande)
  if (images.length === 0) return texte
  return [
    ...images.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: Buffer.from(i.octets).toString('base64') } })),
    { type: 'text', text: texte },
  ]
}

/** Anthropic : `POST <url>/v1/messages`. Le schéma de sortie est donné dans le prompt système. */
export class AssistantAnthropic implements Assistant {
  readonly actif = true
  private readonly reflexion: Reflexion
  constructor(private readonly o: OptionsAnthropic) {
    this.reflexion = new Reflexion(o.sansReflexion === true)
  }

  async completer(demande: DemandeAssistant): Promise<Result<ReponseAssistant, ErreurAssistant>> {
    const prompt = this.o.prompts[demande.usage]
    const modele = this.o.modeles[NIVEAU_USAGE[demande.usage]]
    const r = await this.reflexion.appeler(modele, (thinking) => posterJson(
      this.o.fetch,
      `${this.o.url.replace(/\/+$/, '')}/v1/messages`,
      { 'x-api-key': this.o.cle, 'anthropic-version': '2023-06-01' },
      {
        model: modele,
        max_tokens: this.o.maxJetons ?? MAX_JETONS_DEFAUT,
        ...thinking,
        system: `${prompt.texte}\n\nSchéma JSON de la sortie :\n${JSON.stringify(demande.schemaSortie)}`,
        messages: [{ role: 'user', content: contenuUtilisateur(demande) }],
      },
      this.o.delaiMs ?? DELAI_DEFAUT_MS,
    ))
    if (!r.ok) return r
    const lu = Reponse.safeParse(r.valeur)
    const texte = lu.success ? lu.data.content.find((c) => c.type === 'text')?.text : undefined
    if (!lu.success) return err({ code: 'assistant_erreur', raison: 'reponse_illisible' })
    if (texte === undefined) return err({ code: 'assistant_erreur', raison: lu.data.stop_reason === 'max_tokens' ? 'tronquee_sans_texte' : `sans_texte_${lu.data.stop_reason ?? 'inconnu'}` })
    return ok({
      contenu: texte, modele: lu.data.model ?? modele, versionPrompt: prompt.version,
      jetonsEntree: lu.data.usage?.input_tokens ?? 0, jetonsSortie: lu.data.usage?.output_tokens ?? 0,
      ...(lu.data.stop_reason === undefined || lu.data.stop_reason === null ? {} : { arret: lu.data.stop_reason }),
    })
  }
}
