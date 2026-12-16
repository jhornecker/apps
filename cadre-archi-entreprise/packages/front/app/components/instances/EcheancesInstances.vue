<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { EcheancesApi } from '~/utils/agenda'

/**
 * Échéances de l'horizon (30 jours aujourd'hui, `horizonJours` du serveur) (`GET /agenda/echeances`) : les séances à venir et, pour chacune, les décisions inscrites à son ordre du jour.
 * La fenêtre (de la date du jour du serveur à l'horizon) est bornée par le serveur ; l'écran ne fait que l'afficher.
 */
const props = defineProps<{ echeances: EcheancesApi }>()
const { t, te } = useI18n()
const { date } = useFormat()
const { libelle: libellePortefeuille } = useParametrage()
const libelleType = (code: string): string => (te(`code.type_instance.${code}`) ? t(`code.type_instance.${code}`) : code)
const enTete = (typeInstance: string, portefeuille: string | null): string => (portefeuille === null ? libelleType(typeInstance) : `${libelleType(typeInstance)} · ${libellePortefeuille(portefeuille)}`)
</script>

<template>
  <Carte :titre="t('instances.echeances.titre', { n: props.echeances.horizonJours })">
    <p class="periode">
      {{ t('instances.echeances.periode', { debut: date(props.echeances.aujourdhui, 'long'), fin: date(props.echeances.jusquau, 'long') }) }}
    </p>
    <EtatVide
      v-if="props.echeances.seances.length === 0"
      :titre="t('instances.echeances.vide_titre')"
      :texte="t('instances.echeances.vide_texte', { n: props.echeances.horizonJours })"
    />
    <ol
      v-else
      class="echeances"
      :aria-label="t('instances.echeances.liste_etiquette')"
    >
      <li
        v-for="s in props.echeances.seances"
        :key="s.id"
        class="echeance"
        :class="`type-${s.typeInstance}`"
      >
        <time
          class="date"
          :datetime="s.date"
        >{{ date(s.date, 'jourSemaine') }}</time>
        <IdLink
          :id="s.id"
          :titre="s.titre"
          en-ligne
        />
        <span class="meta">{{ enTete(s.typeInstance, s.portefeuille) }}</span>
        <ul
          v-if="s.decisions.length > 0"
          class="decisions"
          :aria-label="t('instances.echeances.inscrit')"
        >
          <li
            v-for="d in s.decisions"
            :key="d.id"
          >
            <IdLink
              :id="d.id"
              :titre="d.titre"
              en-ligne
            />
          </li>
        </ul>
        <span
          v-else
          class="meta"
        >{{ t('instances.echeances.aucune_decision') }}</span>
      </li>
    </ol>
  </Carte>
</template>

<style scoped>
.periode { margin: 0 0 0.75rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
.echeances { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .echeances { grid-template-columns: minmax(0, 1fr); } }
.echeance { display: grid; gap: 0.2rem; justify-items: start; min-width: 0; padding: 0.5rem 0.65rem; border-radius: var(--rayon-petit); border-left: 4px solid var(--trait-type, var(--bordure-forte)); background: var(--calendrier-seance-fond); overflow-wrap: anywhere; }
.echeance.type-comite_portefeuille { --trait-type: var(--calendrier-comite-portefeuille); }
.echeance.type-comite_dsi { --trait-type: var(--calendrier-comite-dsi); }
.echeance.type-comite_investissement { --trait-type: var(--calendrier-comite-investissement); }
.echeance.type-comite_mep { --trait-type: var(--calendrier-comite-mep, var(--calendrier-comite-dsi)); }
.echeance.type-revue_architecture { --trait-type: var(--calendrier-revue-architecture); }
.date { font-size: 0.8125rem; font-weight: 700; }
.date::first-letter { text-transform: uppercase; }
.meta { font-size: 0.75rem; color: var(--texte-secondaire); }
.decisions { list-style: none; margin: 0.15rem 0 0; padding: 0 0 0 0.75rem; border-left: 1px solid var(--bordure); display: grid; gap: 0.2rem; font-size: 0.8125rem; }
@media (max-width: 56.25rem) { .decisions { grid-template-columns: minmax(0, 1fr); } }
</style>
