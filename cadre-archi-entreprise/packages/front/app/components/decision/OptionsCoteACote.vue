<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { OptionGesteApi } from '~/api/instances.types'
import Pill from '~/components/socle/Pill.vue'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import { LIGNES_EFFET, texteCellule, type LigneEffet } from '~/utils/geste-decision'

/**
 * Les options d'une décision, côte à côte (UX-E29-F02, PNG `fiche-decision`) : recommandée en vert léger, choisie en contour ambre, un clic sur une colonne la choisit.
 * Les effets sont calculés par le serveur ; ici on ne fait que les mettre en mots. Une option dont l'effet n'est pas calculable (`ignore`) reste en texte seul.
 */
const props = defineProps<{ options: readonly OptionGesteApi[]; autres: readonly OptionGesteApi[]; choisie: string | null; figee: boolean; aujourdhui: Readonly<Partial<Record<LigneEffet, string>>> }>()
const emit = defineEmits<{ choisir: [id: string] }>()
const { t } = useI18n()
const choisir = (o: OptionGesteApi): void => { if (!props.figee) emit('choisir', o.id) }
const cellule = (o: OptionGesteApi, l: LigneEffet): { texte: string; precision: string | null; ton: string } | null => {
  const c = o.lignes[l]
  return c === undefined ? null : texteCellule(c, (cle, v) => t(cle, v))
}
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
                :aria-label="t('geste_decision.options.choisir', { option: o.titre })"
                :disabled="figee"
                @click="choisir(o)"
              >
                <span
                  class="rond"
                  :class="{ plein: choisie === o.id }"
                  aria-hidden="true"
                />
                <span class="phrase-tete"><TexteAvecIds :texte="o.titre" /></span>
                <span
                  v-if="o.ignore"
                  class="aide"
                >{{ t(`geste_decision.ignore.${o.ignore}`) }}</span>
                <Pill
                  v-if="o.recommandee"
                  couleur="conforme"
                  :libelle="t('geste_decision.options.recommandee')"
                />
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
              {{ aujourdhui[l] ?? t('geste_decision.options.vide') }}
            </td>
            <td
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="[`ton-${cellule(o, l)?.ton ?? 'neutre'}`, { reco: o.recommandee, choisie: choisie === o.id }]"
            >
              <template v-if="cellule(o, l)">
                {{ cellule(o, l)?.texte }}
                <span
                  v-if="cellule(o, l)?.precision"
                  class="calcule"
                >{{ cellule(o, l)?.precision }}</span>
              </template>
              <template v-else>
                {{ t('geste_decision.options.vide') }}
              </template>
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
.calcule { display: block; font-size: 0.8125rem; color: var(--texte-secondaire); background: color-mix(in srgb, var(--texte-secondaire) 9%, var(--surface)); border-radius: 4px; padding: 0 0.3rem; margin-top: 0.15rem; width: fit-content; }
.ton-bien { color: var(--statut-conforme); }
.ton-mal { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
