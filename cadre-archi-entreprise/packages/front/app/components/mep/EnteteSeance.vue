<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import type { VueSeanceApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Titre de la séance choisie (UX-E37) : « Instance INS-22 · Comité de mise en production du JJ/MM/AAAA », pastille de statut (« En séance » si tenue) et, à droite,
 * « Clore la séance » ou « Démarrer la séance ». Les gestes (`gestes.clore`, `gestes.demarrer`) sont servis par le serveur, qui refuse le reste ; la clôture
 * demande confirmation : les versions sans verdict sont reportées à la séance suivante.
 */
const props = defineProps<{ vue: VueSeanceApi }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const apiInstances = useApiInstances()
const confirmation = ref(false)
const envoi = ref(false)
const erreur = ref('')

const agir = async (commande: () => Promise<unknown>): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    await commande()
    confirmation.value = false
    emit('change')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  } finally {
    envoi.value = false
  }
}
const demarrer = (): Promise<void> => agir(() => apiInstances.demarrerSeance({ revue: props.vue.seance.id }))
const clore = (): Promise<void> => agir(() => apiInstances.cloreRevue({ revue: props.vue.seance.id, actions: [] }))
</script>

<template>
  <header
    class="entete-seance"
    data-testid="entete-seance"
  >
    <h3>
      <span class="instance">{{ t('mep.seance.instance') }}</span>
      <IdLink :id="vue.seance.id" />
      <span class="titre">{{ t('mep.seance.titre', { date: date(vue.seance.date) }) }}</span>
      <Pill
        v-if="vue.seance.statut === 'tenue'"
        couleur="conforme"
        :libelle="t('mep.seance.en_seance')"
      />
      <Pill
        v-else-if="vue.seance.statut !== undefined"
        type="instance"
        :code="vue.seance.statut"
      />
    </h3>
    <button
      v-if="vue.gestes.clore"
      type="button"
      class="bouton principal"
      data-testid="clore-seance"
      @click="confirmation = true"
    >
      {{ t('mep.seance.clore') }}
    </button>
    <button
      v-else-if="vue.gestes.demarrer"
      type="button"
      class="bouton principal"
      :disabled="envoi"
      data-testid="demarrer-seance"
      @click="demarrer"
    >
      {{ t('mep.seance.demarrer') }}
    </button>
    <MessageErreur :message="erreur" />
    <Dialogue
      v-if="confirmation"
      :titre="t('mep.seance.clore_titre', { id: vue.seance.id })"
      data-testid="dialogue-clore-seance"
      @ferme="confirmation = false"
    >
      <p class="aide">
        {{ t('mep.seance.clore_confirmation') }}
      </p>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="confirmation = false"
        >
          {{ t('mep.comite.annuler') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          :disabled="envoi"
          data-testid="confirmer-clore"
          @click="clore"
        >
          {{ t('mep.seance.clore_valider') }}
        </button>
      </template>
    </Dialogue>
  </header>
</template>

<style scoped>
.entete-seance { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; }
h3 { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.75rem; margin: 0; font-weight: 400; }
.instance { color: var(--texte-secondaire); font-size: 0.9rem; }
.titre { font-size: 1.3rem; font-weight: 700; }
.aide { margin: 0; color: var(--texte); }
</style>
