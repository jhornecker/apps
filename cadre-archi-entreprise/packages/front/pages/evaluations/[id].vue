<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ApercuC4 from '~/components/evaluation/ApercuC4.vue'
import ContradictionsGraphe from '~/components/evaluation/ContradictionsGraphe.vue'
import CreationsEvaluation from '~/components/evaluation/CreationsEvaluation.vue'
import EtapesEvaluation from '~/components/evaluation/EtapesEvaluation.vue'
import NoteArchitectureEvaluation from '~/components/evaluation/NoteArchitectureEvaluation.vue'
import ReglesEvaluation from '~/components/evaluation/ReglesEvaluation.vue'
import SourcesEvaluation from '~/components/evaluation/SourcesEvaluation.vue'
import TableauGraphe from '~/components/evaluation/TableauGraphe.vue'
import { useFormat } from '~/composables/useFormat'
import type { ArchitectureApi } from '~/utils/notation'
import { pageDeUrl, type LectureEvaluationApi, type PageEvaluation } from '~/utils/evaluation'

/**
 * Évaluation d'architecture (UX-E10-F11, maquettes 03 et 04) : 1 · Sources et graphe, 2 · Évaluation (`?etape=graphe|regles`). Le serveur
 * rend l'étape, les schémas, les compteurs, les gestes permis et leur raison ; chaque écriture relit l'évaluation.
 */
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const route = useRoute()
const { aRole } = useSession()
const id = computed(() => String(route.params['id'] ?? ''))
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lecture = ref<LectureEvaluationApi | null>(null)
const architecture = ref<ArchitectureApi | null>(null)
const page = computed<PageEvaluation>(() => pageDeUrl(route.query['etape'], lecture.value?.etape ?? 'graphe'))
const ecran = (): void => {
  const l = lecture.value
  const fil: { libelle: string; to?: string }[] = [{ libelle: t('navigation.applications'), to: '/applications' }]
  if (l?.application) fil.push({ libelle: `${l.application.id} · ${l.application.titre}`, to: `/fiches/${encodeURIComponent(l.application.id)}?onglet=evaluations` })
  fil.push({ libelle: l ? t('evaluation.ecran.fil', { date: date(l.evaluation.creeLe) }) : t('evaluation.ecran.titre') })
  definirEcran({ titre: l?.evaluation.titre ?? t('evaluation.ecran.titre'), fil })
}
ecran()
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  try {
    const l = await api.lire<LectureEvaluationApi>(`evaluations/${encodeURIComponent(id.value)}`)
    const a = l.application ? await api.lire<ArchitectureApi>(`applications/${encodeURIComponent(l.application.id)}/architecture`).catch(() => null) : null
    if (moi !== numero) return
    lecture.value = l
    architecture.value = a
    etat.value = 'pret'
    ecran()
  } catch {
    if (moi === numero) etat.value = 'erreur'
  }
}
watch(id, charger, { immediate: true })
const aller = (p: PageEvaluation): void => void navigateTo({ query: { ...route.query, etape: p } }, { replace: true })
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !lecture"
    @reessayer="charger"
  />
  <div
    v-else
    class="evaluation"
    data-testid="evaluation"
  >
    <EtapesEvaluation
      :lecture="lecture"
      :page="page"
      @aller="aller"
    />
    <p
      v-if="lecture.evaluation.statut === 'validee'"
      class="lecture"
      role="note"
    >
      {{ t('evaluation.ecran.lecture') }}
    </p>
    <template v-if="page === 'graphe'">
      <ApercuC4
        :lecture="lecture"
        @change="charger"
      />
      <div class="grille">
        <div class="colonne">
          <ContradictionsGraphe
            :lecture="lecture"
            @change="charger"
          />
          <TableauGraphe
            :lecture="lecture"
            nature="element"
            @change="charger"
          />
          <TableauGraphe
            :lecture="lecture"
            nature="echange"
            @change="charger"
          />
        </div>
        <SourcesEvaluation
          :lecture="lecture"
          @change="charger"
        />
      </div>
    </template>
    <template v-else>
      <NoteArchitectureEvaluation
        v-if="architecture"
        :lecture="lecture"
        :architecture="architecture"
        :modifiable="aRole('architecte')"
        @change="charger"
      />
      <div class="grille">
        <div class="colonne">
          <ReglesEvaluation
            :lecture="lecture"
            @change="charger"
          />
        </div>
        <CreationsEvaluation
          :lecture="lecture"
          @change="charger"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.evaluation { display: grid; gap: 1rem; min-width: 0; }
.grille { display: grid; grid-template-columns: minmax(0, 2.2fr) minmax(16rem, 1fr); gap: 1rem; align-items: start; }
.colonne { display: grid; gap: 1rem; min-width: 0; }
.lecture { margin: 0; padding: 0.5rem 0.8rem; font-size: 0.86rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); }
@media (max-width: 1100px) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
