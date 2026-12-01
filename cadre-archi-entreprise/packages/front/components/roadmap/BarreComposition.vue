<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import InterrupteurVue from '~/components/planification/InterrupteurVue.vue'
import Pill from '~/components/socle/Pill.vue'
import { couleurEtatRoadmapBarre, VUES_ROADMAP, VUES_ROADMAP_AVEC_CAPACITE, type EtatRoadmapApi, type VueRoadmapApi } from '~/utils/roadmap'

/**
 * Barre de composition de la roadmap (L4-E09-F01) : un sélecteur par portefeuille (scénario ou dates souhaitées) et l'état de la
 * roadmap, **toujours visibles**, puis le sélecteur de vue. Un choix ne change rien au référentiel : il compose ce qui s'affiche.
 * L'état est calculé par le serveur (RG-SCN-03). La vue Capacitaire n'est pas offerte (extension Capacité absente).
 */
const props = defineProps<{
  /** Extension Capacité active : la vue capacitaire est offerte. */
  capacite?: boolean
  choix: VueRoadmapApi['choix']
  selection: Readonly<Record<string, string>>
  etat: EtatRoadmapApi
  libellePortefeuille: (code: string) => string
  composition: VueRoadmapApi['composition']
}>()
const vueEcran = defineModel<string>('vue', { required: true })
const emit = defineEmits<{ choisir: [portefeuille: string, valeur: string] }>()
const { t } = useI18n()
const vues = computed(() => (props.capacite === true ? VUES_ROADMAP_AVEC_CAPACITE : VUES_ROADMAP))
const libellesVues = computed(() => ({ capacitaire: t('capacite.vue.capacitaire') }))
const titre = (s: { titre: string; statut: string }): string => t('roadmap.composition.scenario_statut', { titre: s.titre, statut: t(`statut.scenario.${s.statut}`) })
const choisir = (portefeuille: string, e: Event): void => emit('choisir', portefeuille, (e.target as HTMLSelectElement).value)
</script>

<template>
  <section
    class="composition"
    :aria-label="t('roadmap.composition.aria')"
  >
    <span class="intitule">{{ t('roadmap.composition.titre') }}</span>
    <label
      v-for="c in choix"
      :key="c.portefeuille"
      class="champ"
    >
      <span class="sr-only">{{ t('roadmap.composition.portefeuille', { portefeuille: libellePortefeuille(c.portefeuille) }) }}</span>
      <span
        class="portefeuille"
        aria-hidden="true"
      >{{ libellePortefeuille(c.portefeuille) }} :</span>
      <select
        class="selecteur"
        :value="selection[c.portefeuille] ?? 'souhaite'"
        @change="choisir(c.portefeuille, $event)"
      >
        <option
          v-for="s in c.scenarios"
          :key="s.id"
          :value="s.id"
        >{{ titre(s) }}</option>
        <option value="souhaite">{{ t('roadmap.composition.souhaite') }}</option>
      </select>
    </label>
    <Pill
      :couleur="couleurEtatRoadmapBarre(etat)"
      :libelle="t(`roadmap.etat.${etat}`)"
    />
    <span
      v-if="composition"
      class="enregistree"
    >{{ t('roadmap.composition.enregistree', { id: composition.id, titre: composition.titre }) }}</span>
    <span class="espace" />
    <InterrupteurVue
      v-if="vues.length > 1"
      v-model="vueEcran"
      :choix="vues"
      :etiquette="t('roadmap.vue.etiquette')"
      prefixe="roadmap.vue"
      :libelles="libellesVues"
    />
  </section>
</template>

<style scoped>
.composition { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 0.75rem; padding: 0.7rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: var(--ombre); }
.intitule { color: var(--texte-secondaire); font-size: 1.0625rem; margin-right: 0.25rem; }
.champ { display: inline-flex; align-items: center; gap: 0.35rem; }
.portefeuille { font-size: 0.9375rem; font-weight: 600; }
.selecteur { font: inherit; font-size: 0.9375rem; font-weight: 600; padding: 0.4rem 0.7rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.enregistree { font-size: 0.8125rem; color: var(--texte-secondaire); }
.espace { flex: 1 1 auto; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
