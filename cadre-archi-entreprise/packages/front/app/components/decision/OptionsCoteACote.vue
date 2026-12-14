<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import { LIGNES_EFFET, type OptionGeste } from '~/utils/geste-decision'

/**
 * Les options d'un arbitrage, côte à côte (UX-E27-F02, PNG `fiche-decision`) : recommandée en vert léger, choisie en contour ambre, un clic sur une colonne la choisit.
 * Les chiffres sont des effets d'exemple (SIMULÉ, `utils/geste-decision.ts`) ; la colonne « Aujourd'hui » est un état d'exemple.
 */
const props = defineProps<{ options: readonly OptionGeste[]; autres: readonly OptionGeste[]; choisie: string | null; figee: boolean }>()
const emit = defineEmits<{ choisir: [id: string] }>()
const { t } = useI18n()
const choisir = (o: OptionGeste): void => { if (!props.figee) emit('choisir', o.id) }
</script>

<template>
  <section
    class="carte"
    data-testid="options-cote-a-cote"
  >
    <h2>
      {{ t('geste_decision.options.titre') }}
      <span class="aide">· {{ t('geste_decision.options.aide') }}</span>
    </h2>
    <p
      v-if="options.length === 0"
      class="aide"
    >
      {{ t('geste_decision.options.aucune') }}
    </p>
    <div
      v-else
      class="defile"
    >
      <table class="cmp">
        <thead>
          <tr>
            <th class="etiquette" />
            <th class="auj">
              {{ t('geste_decision.options.aujourdhui') }}
            </th>
            <th
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="{ reco: o.recommandee, choisie: choisie === o.id }"
              :data-testid="`colonne-${o.id}`"
            >
              <button
                type="button"
                class="choix"
                :aria-pressed="choisie === o.id"
                :aria-label="t('geste_decision.options.choisir', { option: o.phrase })"
                :disabled="figee"
                @click="choisir(o)"
              >
                <span
                  class="rond"
                  :class="{ plein: choisie === o.id }"
                  aria-hidden="true"
                />
                <span class="phrase-tete"><TexteAvecIds :texte="o.phrase" /></span>
                <span
                  v-if="o.recommandee"
                  class="pastille reco-p"
                >{{ t('geste_decision.options.recommandee') }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in LIGNES_EFFET"
            :key="l"
          >
            <th
              scope="row"
              class="etiquette"
            >
              {{ t(`geste_decision.options.ligne.${l}`) }}
            </th>
            <td class="auj">
              {{ t(`geste_decision.options.aujourdhui_valeur.${l}`) }}
            </td>
            <td
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="[`ton-${o.effets[l].ton}`, { reco: o.recommandee, choisie: choisie === o.id }]"
            >
              {{ o.effets[l].texte }}
              <span
                v-if="o.effets[l].calcule"
                class="calcule"
              >{{ o.effets[l].calcule }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p
      v-if="autres.length > 0"
      class="aide autres"
    >
      {{ t('geste_decision.options.autres_n', { n: autres.length }, autres.length) }}
    </p>
  </section>
</template>

<style scoped>
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0 0 0.6rem; font-size: 1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; font-weight: 400; }
.autres { margin: 0.6rem 0 0; }
.defile { overflow-x: auto; }
.cmp { border-collapse: separate; border-spacing: 0; width: 100%; min-width: 46rem; }
.cmp th, .cmp td { padding: 0.45rem 0.7rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--bordure); font-weight: 400; }
.etiquette { width: 11rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.auj { width: 10rem; color: var(--texte-secondaire); }
.o.reco { background: color-mix(in srgb, var(--statut-conforme) 9%, var(--surface)); }
.o.choisie { border-left: 2px solid var(--statut-attente); border-right: 2px solid var(--statut-attente); }
thead .o.choisie { border-top: 2px solid var(--statut-attente); border-radius: 6px 6px 0 0; }
tbody tr:last-child .o.choisie { border-bottom: 2px solid var(--statut-attente); }
.choix { all: unset; display: flex; gap: 0.5rem; align-items: flex-start; cursor: pointer; font-weight: 600; width: 100%; }
.choix:disabled { cursor: default; }
.choix:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.rond { flex: none; width: 0.9rem; height: 0.9rem; margin-top: 0.2rem; border: 2px solid var(--texte-secondaire); border-radius: 50%; }
.rond.plein { border-color: var(--statut-attente); background: radial-gradient(var(--statut-attente) 45%, transparent 50%); }
.pastille { font-size: 0.75rem; padding: 0.05rem 0.55rem; border-radius: 999px; white-space: nowrap; }
.reco-p { background: color-mix(in srgb, var(--statut-conforme) 16%, var(--surface)); color: var(--statut-conforme); }
.calcule { display: block; font-size: 0.8125rem; color: var(--texte-secondaire); background: color-mix(in srgb, var(--texte-secondaire) 9%, var(--surface)); border-radius: 4px; padding: 0 0.3rem; margin-top: 0.15rem; width: fit-content; }
.ton-bien { color: var(--statut-conforme); }
.ton-mal { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
