<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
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
</script>

<template>
  <Carte :titre="t('fiche.versions.titre')">
    <p
      v-if="versions.length === 0"
      class="vide"
    >
      {{ t('technologie.ecran.detail.aucune_version') }}
    </p>
    <table
      v-else
      class="tableau"
    >
      <thead>
        <tr>
          <th scope="col">
            {{ t('fiche.versions.cycle') }}
          </th>
          <th scope="col">
            {{ t('technologie.champ.sortie') }}
          </th>
          <th scope="col">
            {{ t('fiche.versions.fin') }}
          </th>
          <th scope="col">
            {{ t('fiche.versions.position') }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="v in versions"
          :key="v.cycle"
        >
          <td>
            {{ v.cycle }}<span v-if="v.lts"> · {{ t('technologie.ecran.etat_version.lts') }}</span>
          </td>
          <td>{{ v.sortie ? date(v.sortie) : t('technologie.ecran.catalogue.sans_date') }}</td>
          <td>{{ fin(v) }}</td>
          <td>{{ position(v) }}</td>
        </tr>
      </tbody>
    </table>
  </Carte>
</template>

<style scoped>
.tableau { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--bordure); }
td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--bordure); }
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
