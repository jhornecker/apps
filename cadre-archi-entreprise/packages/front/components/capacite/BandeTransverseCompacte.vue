<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { couleurOccupation, type VueTransverseApi } from '~/utils/capacite'

/**
 * Bande « Ressources transverses » des vues capacitaires de la planification et de la roadmap (L5-E01b, spec : « une bande s'ajoute aux vues
 * capacitaires »). Lecture seule : occupation de chaque équipe par trimestre (vert, orange au-delà de 85 %, rouge au-delà de 100 %) et insights
 * qui nomment le trimestre et les initiatives. Le serveur a tout calculé (`calculerTransverse`) ; la saisie des surcharges reste à l'écran Capacité.
 */
const props = defineProps<{ vue: Pick<VueTransverseApi, 'equipes' | 'insights' | 'titres'>; trimestres: readonly string[]; libelleTrimestre: (t: string) => string }>()
const { t, n } = useI18n()
const libelleEquipe = (code: string): string => props.vue.equipes.find((e) => e.code === code)?.libelle ?? code
</script>

<template>
  <section
    class="transverse"
    :aria-label="t('capacite.bande_transverse.titre')"
  >
    <h3>{{ t('capacite.bande_transverse.titre') }}</h3>
    <p class="aide">
      {{ t('capacite.bande_transverse.aide') }}
    </p>
    <p
      v-if="vue.equipes.length === 0"
      class="aide"
    >
      {{ t('capacite.bande_transverse.vide') }}
    </p>
    <template v-else>
      <div class="defile">
        <table class="bande">
          <thead>
            <tr>
              <th scope="col">
                {{ t('capacite.bande_transverse.equipe') }}
              </th>
              <th
                v-for="q in trimestres"
                :key="q"
                scope="col"
              >
                {{ libelleTrimestre(q) }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in vue.equipes"
              :key="e.code"
            >
              <th scope="row">
                {{ e.libelle ?? e.code }}
              </th>
              <td
                v-for="c in e.trimestres"
                :key="c.trimestre"
                :title="t('capacite.bande_transverse.cellule_titre', { equipe: e.libelle ?? e.code, trimestre: libelleTrimestre(c.trimestre), besoin: n(c.besoin, 'decimal'), capacite: n(c.capacite) })"
              >
                <Pill
                  :libelle="c.occupation === null ? t('capacite.bande_transverse.sans_capacite') : t('capacite.bande_transverse.cellule', { pourcentage: n(Math.round(c.occupation * 100)) })"
                  :couleur="couleurOccupation(c.niveau)"
                />
                <span class="sr-only">{{ t(`capacite.transverse.niveau.${c.niveau}`) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="aide">
        {{ t('capacite.bande_transverse.legende') }}
      </p>
      <p
        v-if="vue.insights.length === 0"
        class="aide"
      >
        {{ t('capacite.bande_transverse.aucune_tension') }}
      </p>
      <ul
        v-else
        class="insights"
      >
        <li
          v-for="i in vue.insights"
          :key="`${i.equipe}-${i.trimestre}`"
          :class="`insight-${i.niveau}`"
        >
          {{ t('capacite.bande_transverse.insight', { trimestre: libelleTrimestre(i.trimestre), equipe: libelleEquipe(i.equipe), pourcentage: n(i.pourcentage), nombre: i.demarrent }) }}
          <span class="en-cause">
            <IdLink
              v-for="id in i.initiatives"
              :id="id"
              :key="id"
              :titre="vue.titres[id]"
            />
          </span>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.transverse { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.5rem; }
h3 { margin: 0; font-size: 1rem; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.defile { overflow-x: auto; position: relative; }
.bande { width: 100%; border-collapse: collapse; min-width: 36rem; }
.bande th, .bande td { text-align: left; padding: 0.35rem 0.5rem; border-bottom: 1px solid var(--bordure); vertical-align: middle; }
.bande thead th { font-size: 0.75rem; color: var(--texte-secondaire); white-space: nowrap; }
.bande tbody th { font-size: 0.875rem; white-space: nowrap; }
.insights { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.4rem; font-size: 0.875rem; }
.insights li { overflow-wrap: anywhere; }
.insight-rouge { color: var(--statut-ecart); }
.insight-orange { color: var(--statut-attente); }
.en-cause { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; font-size: 0.8125rem; color: var(--texte-secondaire); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
