<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormat } from '~/composables/useFormat'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Versions d'une technologie (cycle, sortie, fin de support, position) lues dans la fiche : les dates viennent du catalogue (endoflife.date ou saisie),
 * rien n'est calculé ici. La fin retenue est la fin des correctifs de sécurité ; « fin atteinte » et « sans calendrier » se disent en clair.
 */
type Version = { cycle: string; sortie?: string; finSecurite?: string; finSupportActif?: string; supportEtendu?: string; lts?: boolean; position?: string; sansCalendrier?: boolean; finAtteinte?: boolean }
const props = defineProps<{ fiche: FicheVue }>()
const { t, te } = useI18n()
const { date } = useFormat()
const versions = computed<readonly Version[]>(() => (Array.isArray(props.fiche.brut['versions']) ? (props.fiche.brut['versions'] as Version[]) : []))
const fin = (v: Version): string => {
  const d = v.finSecurite ?? v.finSupportActif ?? v.supportEtendu
  if (d) return date(d)
  if (v.finAtteinte) return t('technologie.ecran.catalogue.fin_atteinte')
  if (v.sansCalendrier) return t('technologie.ecran.catalogue.sans_calendrier')
  return t('technologie.ecran.catalogue.sans_date')
}
const position = (v: Version): string => (v.position && te(`technologie.position.${v.position}`) ? t(`technologie.position.${v.position}`) : t('technologie.position.aucune'))
const colonnes = computed<Colonne[]>(() => [
  { cle: 'cycle', libelle: t('fiche.versions.cycle') },
  { cle: 'sortie', libelle: t('technologie.champ.sortie') },
  { cle: 'fin', libelle: t('fiche.versions.fin') },
  { cle: 'position', libelle: t('fiche.versions.position') },
])
const lignes = computed(() => versions.value.map((v) => ({
  cycle: v.lts ? `${v.cycle} · ${t('technologie.ecran.etat_version.lts')}` : v.cycle,
  sortie: v.sortie ? date(v.sortie) : t('technologie.ecran.catalogue.sans_date'),
  fin: fin(v),
  position: position(v),
})))
</script>

<template>
  <Carte :titre="t('fiche.versions.titre')">
    <p
      v-if="versions.length === 0"
      class="vide"
    >
      {{ t('technologie.ecran.detail.aucune_version') }}
    </p>
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cycle"
    />
  </Carte>
</template>

<style scoped>
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
