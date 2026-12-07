<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixNiveau from '~/components/notation/ChoixNiveau.vue'
import { useFormat } from '~/composables/useFormat'
import { AVIS_FAMILLE, type ArchitectureApi, type ApercuNotation } from '~/utils/notation'

/**
 * Évaluation de l'architecture en trois façons (maquette 06, UX-E10-F06) : note de l'architecte, avis par principe ou famille, règle
 * par règle (lecture de la dernière évaluation validée). La note qui compte (la plus fine) vient de l'aperçu du serveur.
 */
const props = defineProps<{ architecture: ArchitectureApi; apercu: ApercuNotation; modifiable: boolean }>()
const architecte = defineModel<string>('architecte', { required: true })
const familles = defineModel<Record<string, string>>('familles', { required: true })
const { t, te } = useI18n()
const { date } = useFormat()
const mode = ref<string>(props.architecture.niveau ?? 'familles')
const modes = computed(() => (['architecte', 'familles', 'regles'] as const).map((m) => ({ cle: m, libelle: t(`notation.architecture.${m}`) })))
const echelle = computed(() => [
  { valeur: '', titre: t('notation.tiret'), aide: t('notation.non_renseigne') },
  ...[1, 2, 3, 4, 5].map((n) => ({ valeur: String(n), titre: String(n), aide: t(`notation.architecte_aide.${n}`) })),
])
const libelleCible = (c: string): string => (te(`code.famille.${c}`) ? t(`code.famille.${c}`) : c)
const colonnesFamilles = computed(() => [{ cle: 'libelle', libelle: t('notation.architecture.cible'), entete: true, tri: false }, { cle: 'avis', libelle: t('notation.architecture.avis'), tri: false }])
const lignesFamilles = computed(() => props.architecture.cibles.map((c) => ({ cible: c, libelle: libelleCible(c) })))
const changerAvis = (cible: string, avis: string): void => {
  familles.value = { ...familles.value, [cible]: avis }
}
const compte = computed(() => {
  const a = props.apercu.architecture
  return a.note === null || a.niveau === null ? t('notation.architecture.aucune_note') : t('notation.architecture.compte', { note: a.note, niveau: t(`evaluation.niveau_note.${a.niveau}`) })
})
</script>

<template>
  <div class="architecture">
    <InterrupteurChoix
      v-model="mode"
      :options="modes"
      :etiquette="t('notation.architecture.mode')"
    />
    <ChoixNiveau
      v-if="mode === 'architecte'"
      v-model="architecte"
      class="echelle"
      :options="echelle"
      :etiquette="t('notation.architecture.architecte')"
      :modifiable="modifiable"
      echelle
    />
    <Tableau
      v-else-if="mode === 'familles'"
      class="familles"
      :colonnes="colonnesFamilles"
      :lignes="lignesFamilles"
      cle-ligne="cible"
      :tri-externe="null"
      dense
    >
      <template #cell-avis="{ ligne: l }">
        <select
          class="selecteur"
          :value="familles[String(l['cible'])] ?? ''"
          :disabled="!modifiable"
          :aria-label="t('notation.architecture.avis') + t('notation.symbole.point') + String(l['libelle'])"
          @change="changerAvis(String(l['cible']), ($event.target as HTMLSelectElement).value)"
        >
          <option value="">
            {{ t('notation.tiret') }}
          </option>
          <option
            v-for="a in AVIS_FAMILLE"
            :key="a"
            :value="a"
          >
            {{ t(`evaluation.avis.${a}`) }}
          </option>
        </select>
      </template>
    </Tableau>
    <p
      v-else
      class="regles"
    >
      <template v-if="architecture.regles && architecture.evaluation">
        {{ t('notation.architecture.regles_texte', { regles: t('notation.architecture.regles_n', architecture.regles.comptees), conformes: t('notation.architecture.conformes_n', architecture.regles.conformes), ecarts: t('notation.architecture.ecarts_n', architecture.regles.ecarts), note: architecture.regles.note }) }}
        <span class="eva">{{ architecture.evaluation.id }} · {{ architecture.evaluation.titre }} · {{ date(architecture.evaluation.valideeLe) }}</span>
      </template>
      <template v-else>
        {{ t('notation.architecture.regles_aucune') }}
      </template>
    </p>
    <p class="compte">
      {{ compte }}
    </p>
  </div>
</template>

<style scoped>
.architecture { display: grid; gap: 0.5rem; justify-items: start; }
.architecture > .echelle { justify-self: stretch; grid-template-columns: repeat(6, minmax(0, 1fr)); }
.familles { justify-self: stretch; font-size: 0.84rem; }
.familles .selecteur { font-size: 0.84rem; padding: 0.25rem 0.5rem; }
.regles, .compte { margin: 0; font-size: 0.82rem; }
.eva { display: block; color: var(--texte-secondaire); }
.compte { color: var(--texte-secondaire); }
@media (max-width: 47.5rem) { .architecture > .echelle { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
