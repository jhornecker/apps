<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import NoteSynthese from '~/components/notation/NoteSynthese.vue'
import PropositionsSynthese from '~/components/notation/PropositionsSynthese.vue'
import { useFormat } from '~/composables/useFormat'
import { useSignalRevue } from '~/composables/useSignalRevue'
import { COULEUR_PRIORITE, COULEUR_TIME, type SyntheseNotationApi } from '~/utils/notation'

/**
 * Synthèse de la notation dans l'onglet Synthèse de la fiche application (maquette 01, Q10) : poids et état, les deux notes, le classement
 * TIME depuis les notes et décidé (avec la décision qui l'a posé), les propositions de l'assistant en attente. Lecture seule : « Noter → » ouvre l'onglet Notation.
 */
const props = defineProps<{ id: string; version?: string | null }>()
const emit = defineEmits<{ noter: [] }>()
const { t, n } = useI18n()
const { date } = useFormat()
const { texteSignal } = useSignalRevue()
const api = useApiNotation()
const lue = ref<SyntheseNotationApi | null>(null)
const erreur = ref(false)
const charger = async (): Promise<void> => {
  try {
    lue.value = await api.lireSyntheseNotation({ id: props.id })
    erreur.value = false
  } catch {
    erreur.value = true
  }
}
onMounted(charger)
watch(() => [props.id, props.version], () => void charger())
</script>

<template>
  <Erreur
    v-if="erreur"
    @reessayer="charger"
  />
  <div
    v-else-if="lue"
    class="synthese-notation"
  >
    <Carte :titre="t('notation.synthese.poids')">
      <div class="corps">
        <div
          v-if="lue.notation.nombreUtilisateurs"
          class="ligne"
        >
          <span class="grand">{{ n(lue.notation.nombreUtilisateurs.valeur, 'entier') }}</span>
          <span class="discret">{{ t('notation.synthese.utilisateurs') }}</span>
        </div>
        <span
          v-else
          class="discret"
        >{{ t('notation.synthese.utilisateurs_inconnus') }}</span>
        <div class="ligne">
          <span class="discret">{{ t('notation.synthese.priorite') }}</span>
          <Pill
            v-if="lue.notation.prioriteRefonte"
            :libelle="t(`notation.priorite.${lue.notation.prioriteRefonte}`)"
            :couleur="COULEUR_PRIORITE[lue.notation.prioriteRefonte]"
          />
          <b v-else>{{ t('notation.priorite.aucune') }}</b>
        </div>
        <span
          v-if="lue.notation.adequation.retenue !== null"
          class="discret"
        >{{ t('notation.synthese.priorite_texte', { adequation: lue.notation.adequation.retenue }) }}</span>
        <p
          v-for="s in lue.notation.revue.aRevoir ? lue.signaux : []"
          :key="`${s.motif}-${s.ref}`"
          class="revoir"
        >
          {{ t('notation.onglet.revue_a_revoir', { motif: texteSignal(s) }) }}
        </p>
        <p
          v-if="lue.assistant.length > 0"
          class="revoir"
        >
          {{ t('assistant.synthese.attend', lue.assistant.length) }}
        </p>
        <span
          v-if="lue.notation.revue.prochaineRevue"
          class="discret"
        >{{ t('notation.synthese.revue_prochaine', { le: date(lue.notation.revue.prochaineRevue) }) }}</span>
      </div>
    </Carte>
    <Carte :titre="t('notation.synthese.notation')">
      <template #action>
        <button
          type="button"
          class="bouton principal petit"
          @click="emit('noter')"
        >
          {{ t('notation.synthese.noter') }}
        </button>
      </template>
      <div class="corps">
        <div class="duo">
          <div
            v-for="axe in (['sante', 'adequation'] as const)"
            :key="axe"
          >
            <NoteSynthese
              :titre="t(`notation.axe.${axe}`)"
              :axe="lue.notation[axe]"
            />
            <PropositionsSynthese
              :propositions="lue.assistant"
              :axe="axe"
            />
          </div>
        </div>
        <span class="discret">{{ t('notation.synthese.renvoi') }}</span>
      </div>
    </Carte>
    <Carte :titre="t('notation.synthese.classement')">
      <div class="corps">
        <div class="time">
          <div :class="{ ecart: lue.notation.time.ecart }">
            <span class="k">{{ t('notation.synthese.depuis_notes') }}</span>
            <Pill
              v-if="lue.notation.time.propose"
              :libelle="t(`notation.time.${lue.notation.time.propose}`)"
              :couleur="COULEUR_TIME[lue.notation.time.propose]"
            />
            <b v-else>{{ t('notation.synthese.aucun') }}</b>
            <span
              v-if="lue.notation.time.propose"
              class="discret"
            >{{ t('notation.synthese.depuis_notes_texte', { sante: lue.notation.sante.retenue ?? '', adequation: lue.notation.adequation.retenue ?? '' }) }}</span>
          </div>
          <div :class="{ ecart: lue.notation.time.ecart }">
            <span class="k">{{ t('notation.synthese.decide') }}</span>
            <Pill
              v-if="lue.notation.time.decide"
              :libelle="t(`notation.time.${lue.notation.time.decide}`)"
              :couleur="COULEUR_TIME[lue.notation.time.decide]"
            />
            <b v-else>{{ t('notation.synthese.aucun') }}</b>
            <span
              v-if="lue.decisionTime"
              class="discret"
            ><IdLink :id="lue.decisionTime.id" /> {{ t('notation.synthese.decide_par', { le: date(lue.decisionTime.le) }) }}</span>
            <span
              v-else-if="lue.notation.time.decide"
              class="discret"
            >{{ t('notation.synthese.decide_main') }}</span>
          </div>
        </div>
        <p
          v-if="lue.notation.time.ecart"
          class="message-ecart"
        >
          {{ t('notation.synthese.ecart') }}
        </p>
        <NuxtLink
          to="/applications"
          class="discret"
        >
          {{ t('notation.synthese.voir_carte') }}
        </NuxtLink>
      </div>
    </Carte>
  </div>
</template>

<style scoped>
.synthese-notation { display: grid; grid-template-columns: 0.9fr 1.7fr 1.2fr; gap: 1rem; align-items: start; }
.corps { display: flex; flex-direction: column; gap: 0.55rem; }
.ligne { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; }
.grand { font-size: 1.6rem; font-weight: 700; line-height: 1; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.revoir { margin: 0; padding: 0.45rem 0.7rem; font-size: 0.84rem; color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border-radius: var(--rayon-petit); }
.duo { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; }
.time { display: grid; grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); gap: 0.6rem; }
.time > div { display: flex; flex-direction: column; align-items: flex-start; gap: 0.3rem; padding: 0.55rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.time > div.ecart { border-color: color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); background: color-mix(in srgb, var(--statut-ecart) 5%, var(--surface)); }
.k { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.message-ecart { margin: 0; padding: 0.45rem 0.7rem; font-size: 0.84rem; color: var(--texte-ecart); background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border-radius: var(--rayon-petit); }
@media (max-width: 68.75rem) { .synthese-notation { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 43.75rem) { .duo { grid-template-columns: 1fr; } }
</style>
