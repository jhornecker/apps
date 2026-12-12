<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PropositionAssistant from '~/components/notation/PropositionAssistant.vue'
import type { Colonne } from '~/components/socle/Tableau.vue'
import type { CouleurStatut } from '~/utils/statuts'
import { AVIS_FAMILLE, type ArchitectureApi } from '~/utils/notation'
import { lienEvaluation, type LectureEvaluationApi } from '~/utils/evaluation'

/**
 * Note d'architecture de la page 2 (maquette 04) : trois façons (note de l'architecte, avis par famille avec le rappel « règle par règle »
 * de cette évaluation, règle par règle). La note qui compte et son niveau viennent du serveur ; chaque choix part aussitôt
 * (`noterArchitecture`, `evaluerFamilles`), si le geste `noterArchitecture` annoncé par le serveur est permis. La note proposée par
 * l'assistant (UX-E10-F12, `evaluer_regles`) se retient ou se rejette sous la carte (geste `propositionArchitecture`), ses sources à un clic.
 */
const props = defineProps<{ lecture: LectureEvaluationApi; architecture: ArchitectureApi }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const mode = ref<string>(props.architecture.niveau ?? 'regles')
const modes = computed(() => (['architecte', 'familles', 'regles'] as const).map((m) => ({ cle: m, libelle: t(`evaluation.ecran.note.${m}`) })))
const app = computed(() => props.architecture.application)
const COULEUR_AVIS: Record<string, CouleurStatut> = { conforme: 'conforme', ecarts_mineurs: 'attente', ecart_majeur: 'ecart' }
const modifiable = computed(() => props.lecture.gestes.noterArchitecture.permis)
const optionsNote = computed(() => (modifiable.value ? [1, 2, 3, 4, 5].map((n) => ({ valeur: String(n), libelle: t('evaluation.ecran.note.option', { n, aide: t(`notation.architecte_aide.${n}`) }) })) : []))
const optionsAvis = computed(() => (modifiable.value ? [...AVIS_FAMILLE.map((a) => ({ valeur: a, libelle: t(`evaluation.avis.${a}`), couleur: COULEUR_AVIS[a] })), { valeur: '', libelle: t('evaluation.ecran.note.aucun_avis'), couleur: 'brouillon' as const }] : []))
const noter = async (v: string): Promise<void> => {
  await api.ecrire('commandes/noterArchitecture', 'POST', { id: app.value, note: Number(v), commentaire: props.architecture.architecte?.commentaire ?? null })
}
const avisDe = (cible: string): string | null => props.architecture.familles?.avis.find((a) => a.cible === cible)?.avis ?? null
const avis = async (cible: string, v: string): Promise<void> => {
  await api.ecrire('commandes/evaluerFamilles', 'POST', { id: app.value, avis: [{ cible, avis: v === '' ? null : v }] })
}
const libelleCible = (c: string): string => (te(`code.famille.${c}`) ? t(`code.famille.${c}`) : c)
const colonnes = computed<Colonne[]>(() => (['cible', 'avis', 'regles'] as const).map((cle) => ({ cle, libelle: t(`evaluation.ecran.note.col.${cle}`), tri: false, entete: cle === 'cible' })))
const lignes = computed(() => props.architecture.cibles.map((c) => ({ cle: c, cible: libelleCible(c) })))
const comptes = (c: string): string => {
  const x = props.lecture.comptesParFamille.find((f) => f.famille === c)
  return x ? t('evaluation.ecran.note.comptes', x) : t('evaluation.ecran.note.sans_regle')
}
const compte = computed(() => (props.architecture.note === null || props.architecture.niveau === null
  ? t('evaluation.ecran.note.aucune')
  : t('evaluation.ecran.note.compte', { note: props.architecture.note, niveau: t(`evaluation.niveau_note.${props.architecture.niveau}`) })))
</script>

<template>
  <Carte :titre="t('evaluation.ecran.note.titre')">
    <template #action>
      <span class="discret">{{ t('evaluation.ecran.note.aide') }}</span>
      <NuxtLink :to="`/fiches/${encodeURIComponent(app)}?onglet=notation`">
        {{ t('evaluation.ecran.note.voir') }}
      </NuxtLink>
    </template>
    <InterrupteurChoix
      v-model="mode"
      :options="modes"
      :etiquette="t('evaluation.ecran.note.mode')"
    />
    <div
      v-if="mode === 'architecte'"
      class="volet"
    >
      <p class="discret">
        {{ t('evaluation.ecran.note.architecte_aide') }}
      </p>
      <PastilleEditable
        :libelle="architecture.architecte ? t('evaluation.ecran.note.sur_cinq', { note: architecture.architecte.note }) : t('evaluation.ecran.note.aucun_avis')"
        couleur="accent"
        :options="optionsNote"
        :etiquette="t('evaluation.ecran.note.changer_note')"
        :menu="t('evaluation.ecran.note.menu')"
        :ecrire="noter"
        @change="emit('change')"
      />
      <q v-if="architecture.architecte?.commentaire">{{ architecture.architecte.commentaire }}</q>
    </div>
    <div
      v-else-if="mode === 'familles'"
      class="volet"
    >
      <p class="discret">
        {{ t('evaluation.ecran.note.familles_aide') }}
      </p>
      <div class="defile">
        <Tableau
          :colonnes="colonnes"
          :lignes="lignes"
          cle-ligne="cle"
          dense
        >
          <template #cell-avis="{ ligne }">
            <PastilleEditable
              :libelle="avisDe(String(ligne['cle'])) ? t(`evaluation.avis.${avisDe(String(ligne['cle']))}`) : t('evaluation.ecran.note.aucun_avis')"
              :couleur="COULEUR_AVIS[avisDe(String(ligne['cle'])) ?? ''] ?? 'brouillon'"
              :options="optionsAvis"
              :etiquette="t('evaluation.ecran.note.changer_avis', { cible: ligne['cible'] })"
              :menu="t('evaluation.ecran.note.menu')"
              :ecrire="(v: string) => avis(String(ligne['cle']), v)"
              @change="emit('change')"
            />
          </template>
          <template #cell-regles="{ ligne }">
            <span class="discret">{{ comptes(String(ligne['cle'])) }}</span>
          </template>
        </Tableau>
      </div>
    </div>
    <p
      v-else
      class="discret volet"
    >
      {{ t('evaluation.ecran.note.regles_aide') }}
    </p>
    <div class="pied">
      <strong data-testid="note-compte">{{ compte }}</strong>
    </div>
    <PropositionAssistant
      :application="app"
      :proposition="lecture.propositionArchitecture"
      :geste="lecture.gestes.propositionArchitecture"
      :libelle-retenir="t('assistant.architecture.retenir', { note: String(lecture.propositionArchitecture?.valeur ?? '') })"
      @change="emit('change')"
    >
      <template #liens>
        <NuxtLink
          :to="lienEvaluation(lecture.evaluation.id, 'graphe')"
          class="sources"
        >
          {{ t('assistant.architecture.sources') }}
        </NuxtLink>
      </template>
    </PropositionAssistant>
  </Carte>
</template>

<style scoped>
.discret { color: var(--texte-secondaire); font-size: 0.82rem; margin: 0; }
.sources { font-size: 0.8rem; }
.volet { display: grid; gap: 0.5rem; margin-top: 0.75rem; justify-items: start; }
.defile { max-width: 100%; overflow-x: auto; justify-self: stretch; }
q { color: var(--texte-secondaire); font-style: italic; font-size: 0.86rem; }
.pied { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; justify-content: space-between; margin-top: 0.8rem; padding-top: 0.6rem; border-top: 1px solid var(--bordure); }
:deep(.interrupteur) { flex-wrap: wrap; max-width: 100%; }
</style>
