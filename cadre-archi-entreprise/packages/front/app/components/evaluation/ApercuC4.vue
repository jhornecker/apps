<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import SchemaSvg from '~/components/schemas/SchemaSvg.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import type { LectureEvaluationApi } from '~/utils/evaluation'

/**
 * Aperçu C4 de la page 1 (maquette 03) : C1 et C2 dérivés du graphe par le serveur, dessinés par `SchemaSvg` (modes d'échange, échanges
 * en question en pointillé) ; « Valider le graphe » (désactivé tant qu'une contradiction est ouverte) et l'export pptx du niveau affiché.
 */
const props = defineProps<{ lecture: LectureEvaluationApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const niveau = ref<'c1' | 'c2'>('c1')
const info = ref('')
const options = computed(() => (['c1', 'c2'] as const).map((n) => ({ cle: n, libelle: t(`evaluation.schema.${n}`) })))
const disposition = computed(() => props.lecture.schemas[niveau.value])
const valider = async (): Promise<void> => {
  if (await executer(() => api.ecrire('commandes/validerGraphe', 'POST', { id: props.lecture.evaluation.id }))) emit('change')
}
const exporter = async (): Promise<void> => {
  info.value = ''
  await executer(async () => {
    const f = await api.ecrire<{ nom: string; type: string; contenuBase64: string }>('commandes/telechargerSchemaEvaluation', 'POST', { id: props.lecture.evaluation.id, niveau: niveau.value })
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('evaluation.ecran.c4.exporte', { nom: f.nom })
  })
}
</script>

<template>
  <Carte :titre="t('evaluation.ecran.c4.titre')">
    <template #action>
      <span class="discret">{{ t('evaluation.ecran.c4.aide') }}</span>
      <InterrupteurChoix
        v-model="niveau"
        :options="options"
        :etiquette="t('evaluation.ecran.c4.vue')"
      />
    </template>
    <div
      v-if="disposition"
      class="dessin"
    >
      <SchemaSvg
        :disposition="disposition"
        :titre="t(`evaluation.schema.${niveau}`)"
        :traits="lecture.traits[niveau]"
      />
    </div>
    <EtatVide
      v-else
      :titre="t('evaluation.ecran.c4.vide')"
    />
    <p class="discret">
      {{ t('evaluation.ecran.c4.equivalent') }}
    </p>
    <div class="gestes">
      <BoutonGeste
        :geste="lecture.gestes.validerGraphe"
        :libelle="t('evaluation.ecran.c4.valider')"
        principal
        :occupe="envoi"
        @clic="valider"
      />
      <BoutonGeste
        :geste="lecture.gestes.exporterPptx"
        :libelle="t('evaluation.ecran.c4.exporter', { niveau: niveau.toUpperCase() })"
        :occupe="envoi"
        export-pptx
        @clic="exporter"
      />
      <span class="discret">{{ t('evaluation.ecran.c4.fige') }}</span>
    </div>
    <MessageErreur :message="erreur" />
    <p
      v-if="info"
      class="discret"
      role="status"
    >
      {{ info }}
    </p>
  </Carte>
</template>

<style scoped>
.dessin { max-width: 100%; overflow-x: auto; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.dessin :deep(svg) { min-width: 36rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-top: 0.5rem; }
.discret { margin: 0.4rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
:deep(.interrupteur) { flex-wrap: wrap; max-width: 100%; }
</style>
