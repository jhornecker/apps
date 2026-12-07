<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { totalColonne as total, type ColonneBarres } from '~/utils/barres-empilees'

/** Tableau équivalent d'un graphique en barres empilées (UX-E04-F09) : lu par les lecteurs d'écran, jamais visible. */
const props = defineProps<{ colonnes: readonly ColonneBarres[]; titre: string; formater: (valeur: number) => string; libelleRepere?: string }>()
const avecRepere = computed(() => props.libelleRepere !== undefined && props.colonnes.some((c) => c.repere != null))
const { t } = useI18n()
/**
 * Une colonne du tableau par groupe (un portefeuille = nouvelles + reliquats), à défaut par segment ; les projetées (segment clair) ont leur propre colonne :
 * le lecteur d'écran les distingue des retenues comme l'œil (audit L11, M2).
 */
const cleDe = (s: ColonneBarres['segments'][number]): string => (s.clair === true ? s.cle : (s.groupe ?? s.cle))
const cles = computed(() => [...new Set(props.colonnes.flatMap((c) => c.segments.map(cleDe)))])
const libelleDe = (cle: string): string => props.colonnes.flatMap((c) => c.segments).find((s) => cleDe(s) === cle)?.libelle ?? cle
const valeurDe = (c: ColonneBarres, cle: string): number => c.segments.filter((s) => cleDe(s) === cle).reduce((s, v) => s + v.valeur, 0)
</script>

<template>
  <div class="equivalent">
    <table>
      <caption>{{ titre }}</caption>
      <thead>
        <tr>
          <th scope="col">
            {{ t('socle.barres.periode') }}
          </th>
          <th
            v-for="cle in cles"
            :key="cle"
            scope="col"
          >
            {{ libelleDe(cle) }}
          </th>
          <th scope="col">
            {{ t('socle.barres.total') }}
          </th>
          <th
            v-if="avecRepere"
            scope="col"
          >
            {{ libelleRepere }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="c in colonnes"
          :key="c.cle"
        >
          <th scope="row">
            {{ c.libelle }}
          </th>
          <td
            v-for="cle in cles"
            :key="cle"
          >
            {{ formater(valeurDe(c, cle)) }}
          </td>
          <td>{{ formater(total(c)) }}</td>
          <td v-if="avecRepere">
            {{ c.repere == null ? t('socle.barres.sans_valeur') : formater(c.repere) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.equivalent { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.equivalent table { width: max-content; }
</style>
