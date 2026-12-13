<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { LectureEvaluationApi } from '~/utils/evaluation'

/**
 * Sources (maquette 03) : import d'un graphe écrit en markdown (`importerGrapheMarkdown`, par `ZoneDepot`), sources citées par les preuves
 * du graphe, fiche application toujours incluse ; l'extraction par l'assistant (pptx, transcriptions) est désactivée jusqu'à son lot.
 * Légende de la confiance. Les sources et leur nombre sont rendus par le serveur.
 */
const props = defineProps<{ lecture: LectureEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const info = ref('')
// Sans l'extension Architecture (geste `creerNc` absent), la fiche ne mentionne pas les NC.
const fiche = computed(() => (props.lecture.gestes.creerNc === null ? 'evaluation.ecran.sources.fiche_sans_nc' : 'evaluation.ecran.sources.fiche'))
const importer = async (fichiers: File[]): Promise<void> => {
  const [f] = fichiers
  if (!f) return
  info.value = ''
  const markdown = await f.text()
  if (await executer(() => api.importerGrapheMarkdown({ id: props.lecture.evaluation.id, markdown }))) {
    info.value = t('evaluation.ecran.sources.importe', { nom: f.name })
    emit('change')
  }
}
</script>

<template>
  <Carte :titre="t('evaluation.ecran.sources.titre')">
    <template #action>
      <Pill
        couleur="brouillon"
        :libelle="String(lecture.sources.nombre)"
      />
    </template>
    <div v-if="lecture.gestes.modifierGraphe.permis">
      <p class="discret">
        {{ t('evaluation.ecran.sources.depot') }}
      </p>
      <ZoneDepot
        :acceptees="['.md']"
        :occupe="envoi"
        @fichiers="importer"
      />
    </div>
    <MessageErreur :message="erreur" />
    <p
      v-if="info"
      class="discret"
      role="status"
    >
      {{ info }}
    </p>
    <ul class="def">
      <li
        v-for="s in lecture.sources.citees"
        :key="s"
      >
        {{ t('evaluation.ecran.sources.source', { source: s }) }}
      </li>
      <li v-if="lecture.application">
        <i18n-t
          :keypath="fiche"
          tag="span"
        >
          <template #app>
            <IdLink
              :id="lecture.application.id"
              :titre="lecture.application.titre"
              en-ligne
            />
          </template>
        </i18n-t>
      </li>
    </ul>
    <BoutonGeste
      :geste="lecture.gestes.extraire"
      :libelle="t('evaluation.ecran.sources.relancer')"
      petit
    />
    <p class="discret">
      {{ t('evaluation.ecran.sources.assistant') }}
    </p>
    <h3>{{ t('evaluation.ecran.confiance.titre') }}</h3>
    <ul class="def">
      <li
        v-for="c in (['haute', 'moyenne', 'basse'] as const)"
        :key="c"
      >
        {{ t(`evaluation.ecran.confiance.${c}`) }}
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
.discret { margin: 0.3rem 0; color: var(--texte-secondaire); font-size: 0.82rem; }
h3 { margin: 0.8rem 0 0.2rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); }
.def { list-style: none; margin: 0.5rem 0; padding: 0; font-size: 0.85rem; }
.def li { padding: 0.3rem 0; border-top: 1px solid var(--bordure); }
.def li:first-child { border-top: 0; }
</style>
