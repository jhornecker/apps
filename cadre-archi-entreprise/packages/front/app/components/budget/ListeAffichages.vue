<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { VUES_CAMPAGNE, type CleVue } from '~/utils/campagne'

/**
 * Affichages du Planning de l'Arbitrage (E26) : une seule liste « Simplifiée ▾ » à la place des trois boutons, avec pour chaque entrée une ligne qui dit ce qu'elle montre.
 * Simplifiée par défaut ; « Charge des équipes » n'est proposée qu'avec l'extension Capacité. La liste annonce le choix (`choisir`), la page change `?vue=`.
 */
const props = defineProps<{ vue: CleVue; avecCapacite: boolean }>()
const emit = defineEmits<{ choisir: [vue: CleVue] }>()
const { t } = useI18n()
const ouvert = ref(false)
const racine = ref<HTMLElement | null>(null)
const ORDRE: readonly CleVue[] = ['simplifiee', 'budget', 'capacitaire']
const options = computed(() => [...VUES_CAMPAGNE].sort((x, y) => ORDRE.indexOf(x.cle) - ORDRE.indexOf(y.cle)).filter((v) => v.groupe === 'roadmap' && v.livree && (v.capacite !== true || props.avecCapacite)).map((v) => ({
  cle: v.cle, libelle: t(`budget.campagne.vue.${v.cle}`), aide: t(`budget.campagne.vue.aide_${v.cle}`),
})))
const courante = computed(() => options.value.find((o) => o.cle === props.vue) ?? options.value[0])
const choisir = (cle: CleVue): void => { ouvert.value = false; if (cle !== props.vue) emit('choisir', cle) }
const dehors = (e: MouseEvent): void => { if (racine.value && !racine.value.contains(e.target as Node)) ouvert.value = false }
onMounted(() => document.addEventListener('click', dehors))
onBeforeUnmount(() => document.removeEventListener('click', dehors))
</script>

<template>
  <div
    ref="racine"
    class="liste-affichages"
    data-testid="barre-vue"
    @keydown.esc="ouvert = false"
  >
    <button
      type="button"
      class="declencheur"
      aria-haspopup="menu"
      :aria-expanded="ouvert"
      :aria-label="`${t('budget.campagne.vue.affichage_liste')} : ${courante?.libelle ?? ''}`"
      data-testid="affichage-courant"
      @click="ouvert = !ouvert"
    >
      {{ courante?.libelle }} {{ t('budget.campagne.vue.deplier') }}
    </button>
    <ul
      v-if="ouvert"
      class="menu"
      role="menu"
    >
      <li
        v-for="o in options"
        :key="o.cle"
        role="none"
      >
        <button
          type="button"
          role="menuitemradio"
          :aria-checked="o.cle === vue"
          :data-cle="o.cle"
          :class="{ actif: o.cle === vue }"
          @click="choisir(o.cle)"
        >
          <strong><span
            v-if="o.cle === vue"
            aria-hidden="true"
          >{{ t('budget.campagne.vue.coche_choix') }} </span>{{ o.libelle }}</strong>
          <span>{{ o.aide }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.liste-affichages { position: relative; display: inline-block; }
.declencheur { padding: 0.25rem 0.8rem; font: inherit; font-size: 0.9rem; font-weight: 600; color: var(--couleur-accent); background: var(--surface); border: 2px solid var(--couleur-accent); border-radius: var(--rayon-petit); cursor: pointer; white-space: nowrap; }
.declencheur:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.menu { position: absolute; z-index: 20; top: calc(100% + 0.3rem); left: 0; min-width: 16rem; margin: 0; padding: 0; list-style: none; background: var(--surface); border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); box-shadow: var(--ombre-panneau); overflow: hidden; }
.menu button { display: grid; width: 100%; padding: 0.55rem 0.9rem; font: inherit; text-align: left; color: var(--texte); background: none; border: 0; cursor: pointer; }
.menu li + li button { border-top: 1px solid var(--bordure); }
.menu button:hover, .menu button.actif { background: var(--surface-douce); }
.menu strong { font-size: 0.9rem; }
.menu span { font-size: 0.8rem; color: var(--texte-secondaire); }
</style>
