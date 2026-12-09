<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PastillePosition from '~/components/technologies/PastillePosition.vue'
import { useFormat } from '~/composables/useFormat'
import type { Colonne } from '~/components/socle/Tableau.vue'
import { lignesCatalogue, type EcranTechnologiesApi, type LigneCatalogue, type LigneTableauCatalogue } from '~/utils/technologies'

/**
 * Catalogue (maquette 07) : une ligne par technologie et version, rangée sous sa catégorie. Le serveur filtre, groupe et trie ; une ligne
 * s'ouvre sur le détail de sa technologie (`ouvrir`), celle choisie est marquée.
 */
const props = defineProps<{ ecran: EcranTechnologiesApi; choisie: string | null }>()
const emit = defineEmits<{ ouvrir: [technologie: string]; trier: [tri: { cle: string; sens: 'asc' | 'desc' }] }>()
const { t } = useI18n()
const { date } = useFormat()
const CLES = ['technologie', 'version', 'position', 'fin', 'source', 'applications'] as const
const colonnes = computed<Colonne[]>(() => CLES.map((cle) => ({
  cle, libelle: t(`technologie.ecran.catalogue.col.${cle}`), tri: true, entete: cle === 'technologie', ...(cle === 'applications' ? { aligne: 'droite' as const } : {}),
})))
const lignes = computed(() => lignesCatalogue(props.ecran.groupes))
const de = (l: Record<string, unknown>): LigneCatalogue | null => (l as LigneTableauCatalogue).ligne
const groupe = (l: Record<string, unknown>) => (l as LigneTableauCatalogue).groupe
const classe = (l: Record<string, unknown>): string | undefined => {
  if (groupe(l) !== null) return 'groupe'
  return de(l)?.technologie === props.choisie ? 'choisie' : undefined
}
const fin = (l: LigneCatalogue): string => {
  if (l.finAtteinte) return t('technologie.ecran.catalogue.fin_atteinte')
  if (l.sansCalendrier) return t('technologie.ecran.catalogue.sans_calendrier')
  return l.finRetenue === null ? t('technologie.ecran.catalogue.sans_date') : date(l.finRetenue, 'mois')
}
const ouvrir = (l: Record<string, unknown>): void => {
  const c = de(l)
  if (c !== null) emit('ouvrir', c.technologie)
}
</script>

<template>
  <Tableau
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="cle"
    ouvrable
    dense
    :tri-externe="ecran.tri"
    :classe-ligne="classe"
    :etendue="(l) => (groupe(l) !== null ? CLES.length : 1)"
    @ouvrir="ouvrir"
    @trier="emit('trier', $event)"
  >
    <template #cell-technologie="{ ligne }">
      <b v-if="groupe(ligne) !== null">{{ t(`technologie.categorie_groupe.${groupe(ligne)}`) }}</b>
      <b v-else>{{ de(ligne)?.titre }}</b>
    </template>
    <template #cell-version="{ ligne }">
      {{ de(ligne)?.cycle ?? t('technologie.ecran.catalogue.sans_version') }}
    </template>
    <template #cell-position="{ ligne }">
      <PastillePosition
        v-if="de(ligne)"
        :position="de(ligne)?.position ?? null"
      />
    </template>
    <template #cell-fin="{ ligne }">
      <span
        v-if="de(ligne)"
        class="fin"
        :class="de(ligne)?.niveau ?? 'sans'"
      >{{ fin(de(ligne) as LigneCatalogue) }}</span>
    </template>
    <template #cell-source="{ ligne }">
      <span
        v-if="de(ligne)?.source"
        class="prov"
        :class="de(ligne)?.source"
      >{{ t(`technologie.source.${de(ligne)?.source}`) }}</span>
    </template>
    <template #cell-applications="{ ligne }">
      {{ de(ligne)?.applications }}
    </template>
  </Tableau>
</template>

<style scoped>
:deep(tr.groupe td), :deep(tr.groupe th) { background: var(--surface-douce); font-size: 0.8rem; color: var(--texte-secondaire); }
:deep(tr.choisie td), :deep(tr.choisie th) { background: var(--surface-douce); }
:deep(tr.choisie > :first-child) { box-shadow: inset 3px 0 0 var(--couleur-accent); }
:deep(table) { font-size: 0.85rem; }
:deep(th), :deep(td) { padding-left: 0.5rem; padding-right: 0.5rem; }
.fin { white-space: nowrap; }
.fin.hors_support { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 700; }
.fin.moins_de_2_ans { color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); font-weight: 600; }
.fin.sans { color: var(--texte-secondaire); }
.prov { padding: 0.05rem 0.45rem; border-radius: 99px; font-size: 0.75rem; white-space: nowrap; }
.prov.endoflife { background: var(--provenance-importe-fond); color: var(--provenance-importe-texte); }
.prov.manuelle { background: var(--provenance-saisi-fond); color: var(--provenance-saisi-texte); }
</style>
