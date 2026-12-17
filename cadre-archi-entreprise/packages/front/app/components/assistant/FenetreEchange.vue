<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Fenêtre d'échange avec l'assistant (UX-E32) : « Proposer avec l'assistant » n'écrit jamais d'emblée, il ouvre cette fenêtre. La personne y écrit ce qu'elle attend
 * et peut déposer des fichiers ; l'assistant répond dans la conversation. Ce que l'assistant propose arrive dans l'écran d'origine, à valider : rien n'est écrit ici.
 * `envoyer` fait le vrai appel de l'écran appelant et rend, au besoin, le texte de la réponse. Le dépôt de fichier n'est pas transmis partout (note « simulé »).
 */
export type FichierEchange = { nom: string; texte: string | null }
export type EnvoiEchange = { message: string; fichiers: readonly FichierEchange[] }
/** Après chaque demande, l'assistant dit ce qui a été fait (même rien) et ce qui manque pour avancer. */
export type BilanEchange = { fait: string; manque: readonly string[] }
const props = defineProps<{
  titre: string
  /** Premier message de l'assistant : ce qu'il sait faire ici. */
  accroche: string
  placeholder?: string
  /** `true` : les fichiers déposés ne sont pas encore transmis à l'assistant (maquette). */
  fichiersSimules?: boolean
  envoyer: (e: EnvoiEchange) => Promise<BilanEchange>
}>()
const emit = defineEmits<{ ferme: [] }>()
const { t } = useI18n()
const { traduire } = useEnvoi()
type Bulle = { auteur: 'assistant' | 'moi'; texte: string; fichiers?: readonly string[]; bilan?: BilanEchange }
const fil = ref<Bulle[]>([{ auteur: 'assistant', texte: props.accroche }])
const message = ref('')
const fichiers = ref<FichierEchange[]>([])
const occupe = ref(false)
const erreur = ref('')
const idMessage = `echange-${useId()}`
const zoneFil = ref<HTMLElement | null>(null)
const TAILLE_MAX = 200_000

const FORMATS = ['txt', 'md', 'csv', 'json', 'pdf', 'docx', 'pptx'] as const
const lire = async (liste: readonly File[]): Promise<void> => {
  for (const f of liste) {
    if (fichiers.value.some((x) => x.nom === f.name)) continue
    const textuel = f.type.startsWith('text/') || /\.(md|txt|csv|json)$/i.test(f.name)
    fichiers.value.push({ nom: f.name, texte: textuel && f.size <= TAILLE_MAX ? await f.text() : null })
  }
}
const retirer = (nom: string): void => { fichiers.value = fichiers.value.filter((f) => f.nom !== nom) }
const defiler = async (): Promise<void> => {
  await nextTick()
  zoneFil.value?.scrollTo({ top: zoneFil.value.scrollHeight })
}
const peutEnvoyer = (): boolean => !occupe.value && (message.value.trim() !== '' || fichiers.value.length > 0)
const envoyerMessage = async (): Promise<void> => {
  if (!peutEnvoyer()) return
  const envoi: EnvoiEchange = { message: message.value.trim(), fichiers: [...fichiers.value] }
  fil.value.push({ auteur: 'moi', texte: envoi.message, fichiers: envoi.fichiers.map((f) => f.nom) })
  message.value = ''
  fichiers.value = []
  erreur.value = ''
  occupe.value = true
  await defiler()
  try {
    const reponse = await props.envoyer(envoi)
    fil.value.push({ auteur: 'assistant', texte: '', bilan: reponse })
  } catch (error_) {
    erreur.value = traduire(error_)
  } finally {
    occupe.value = false
    await defiler()
  }
}
</script>

<template>
  <Dialogue
    :titre="titre"
    variante="popup"
    largeur="large"
    croix
    data-testid="fenetre-echange"
    @ferme="emit('ferme')"
  >
    <div
      ref="zoneFil"
      class="fil"
      role="log"
      :aria-label="t('echange_assistant.fil')"
    >
      <div
        v-for="(b, i) in fil"
        :key="i"
        class="bulle"
        :class="b.auteur"
      >
        <small class="qui">{{ t(`echange_assistant.${b.auteur}`) }}</small>
        <p v-if="b.texte !== ''">
          {{ b.texte }}
        </p>
        <template v-if="b.bilan">
          <p>
            <strong>{{ t('echange_assistant.fait_titre') }}</strong> {{ b.bilan.fait }}
          </p>
          <p>
            <strong>{{ t('echange_assistant.manque_titre') }}</strong>
          </p>
          <ul class="manque">
            <li
              v-for="m in b.bilan.manque.length > 0 ? b.bilan.manque : [t('echange_assistant.rien_ne_manque')]"
              :key="m"
            >
              {{ m }}
            </li>
          </ul>
        </template>
        <ul
          v-if="b.fichiers && b.fichiers.length > 0"
          class="joints"
        >
          <li
            v-for="f in b.fichiers"
            :key="f"
          >
            {{ f }}
          </li>
        </ul>
      </div>
      <p
        v-if="occupe"
        class="attente"
        role="status"
      >
        {{ t('echange_assistant.en_cours') }}
      </p>
    </div>
    <p
      v-if="erreur !== ''"
      class="erreur"
      role="alert"
    >
      {{ erreur }}
    </p>
    <div class="depot">
      <label :for="idMessage">
        <span class="visuel-cache">{{ t('echange_assistant.message') }}</span>
      </label>
      <textarea
        :id="idMessage"
        v-model="message"
        rows="3"
        :placeholder="placeholder ?? t('echange_assistant.placeholder')"
        :disabled="occupe"
        @keydown.ctrl.enter.prevent="envoyerMessage"
        @keydown.meta.enter.prevent="envoyerMessage"
      />
      <ul
        v-if="fichiers.length > 0"
        class="joints"
      >
        <li
          v-for="f in fichiers"
          :key="f.nom"
        >
          {{ f.nom }}
          <button
            type="button"
            class="lien"
            :aria-label="t('echange_assistant.retirer', { nom: f.nom })"
            @click="retirer(f.nom)"
          >
            {{ t('echange_assistant.croix') }}
          </button>
        </li>
      </ul>
      <ZoneDepot
        :acceptees="FORMATS"
        :occupe="occupe"
        multiple
        @fichiers="lire"
      />
      <small
        v-if="fichiersSimules"
        class="discret"
      >{{ t('echange_assistant.simule') }}</small>
    </div>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('echange_assistant.fermer') }}
      </button>
      <button
        type="button"
        class="bouton principal"
        :disabled="!peutEnvoyer()"
        @click="envoyerMessage"
      >
        {{ occupe ? t('echange_assistant.en_cours_court') : t('echange_assistant.envoyer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.fil { display: grid; gap: 0.6rem; max-height: 26vh; overflow-y: auto; padding: 0.2rem 0.1rem 0.6rem; }
@media (max-width: 56.25rem) { .fil { grid-template-columns: minmax(0, 1fr); } }
.bulle { display: grid; gap: 0.15rem; padding: 0.6rem 0.8rem; border-radius: var(--rayon); max-width: 85%; overflow-wrap: anywhere; }
@media (max-width: 56.25rem) { .bulle { grid-template-columns: minmax(0, 1fr); } }
.bulle p { margin: 0; white-space: pre-wrap; }
.bulle.assistant { background: var(--provenance-assistant-fond); justify-self: start; }
.bulle.moi { background: var(--surface-secondaire, var(--surface)); border: 1px solid var(--bordure); justify-self: end; }
.qui { color: var(--texte-secondaire); font-size: 0.78rem; }
.attente, .discret { color: var(--texte-secondaire); font-size: 0.85rem; margin: 0; }
.erreur { color: var(--texte-ecart); margin: 0.4rem 0; }
.depot { display: grid; gap: 0.5rem; margin-top: 0.4rem; padding: 0.6rem; border: 1px dashed var(--bordure); border-radius: var(--rayon); }
@media (max-width: 56.25rem) { .depot { grid-template-columns: minmax(0, 1fr); } }
.depot textarea { font: inherit; width: 100%; box-sizing: border-box; resize: vertical; }
ul.manque { margin: 0; padding-left: 1.2rem; }
.joints { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.joints li { padding: 0.15rem 0.5rem; border: 1px solid var(--bordure); border-radius: 999px; font-size: 0.85rem; overflow-wrap: anywhere; }
.lien { background: none; border: 0; cursor: pointer; color: inherit; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
