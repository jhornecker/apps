<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
/**
 * Onglets ARIA (tablist) : flèches, Début et Fin déplacent la sélection. Le contenu est dans le slot de l'onglet actif.
 * Largeur étroite (variante B, validée) : sous 40 rem la rangée devient un sélecteur « Section (3 sur 7) » ; entre les deux, les onglets qui ne tiennent
 * plus passent derrière « Plus ▾ » (le sélecteur reste natif : clavier, lecteur d'écran et sélecteur du système sur téléphone).
 */
export type Onglet = { cle: string; libelle: string; compteur?: number; /** Note sur 5 montrée en pastille bleue (fiche d'adéquation) ; l'étiquette lue au clavier garde le libellé et la note. */ note?: number }
const props = defineProps<{ onglets: readonly Onglet[]; modelValue: string; etiquette: string }>()
const emit = defineEmits<{ 'update:modelValue': [cle: string] }>()
const { t } = useI18n()
const base = useId()
const liste = ref<HTMLElement | null>(null)
const droite = ref<HTMLElement | null>(null)
/** Nombre d'onglets montrés en rangée (le reste est derrière « Plus ») ; sélecteur seul sous 40 rem. */
const visibles = ref(props.onglets.length)
const etroit = ref(false)
let observateur: ResizeObserver | undefined
const mesurer = (): void => {
  const l = liste.value
  if (!l || typeof window === 'undefined') return
  etroit.value = typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 40rem)').matches
  const largeurs = [...l.querySelectorAll<HTMLElement>('.onglet')].map((b) => b.offsetWidth)
  const place = l.clientWidth - (droite.value?.offsetWidth ?? 0)
  if (etroit.value || place === 0 || largeurs.every((w) => w === 0)) { visibles.value = props.onglets.length; return }
  const ecart = 24
  const total = largeurs.reduce((a, w) => a + w, 0) + ecart * (largeurs.length - 1)
  if (total <= place) { visibles.value = largeurs.length; return }
  const reserve = 96 + ecart
  let somme = 0
  let n = 0
  for (const w of largeurs) {
    if (somme + w > place - reserve) break
    somme += w + ecart
    n += 1
  }
  visibles.value = Math.max(1, n)
}
onMounted(() => {
  void nextTick(mesurer)
  if (typeof ResizeObserver !== 'undefined' && liste.value) {
    observateur = new ResizeObserver(mesurer)
    observateur.observe(liste.value)
  }
})
onBeforeUnmount(() => observateur?.disconnect())
watch(() => props.onglets.length, () => void nextTick(mesurer))
const rang = computed(() => Math.max(0, props.onglets.findIndex((o) => o.cle === props.modelValue)))
const libelleOnglet = (o: Onglet): string => `${o.libelle}${o.compteur !== undefined ? ` (${o.compteur})` : ''}`
const replies = computed(() => props.onglets.slice(visibles.value))
const dansPlus = computed(() => replies.value.some((o) => o.cle === props.modelValue))
/** Onglet qui porte le focus par défaut : le courant, sinon le premier (valeur inconnue). */
const actifCle = computed(() => (props.onglets.some((o) => o.cle === props.modelValue) ? props.modelValue : props.onglets[0]?.cle))

const aller = (indice: number): void => {
  const n = props.onglets.length
  const cible = props.onglets[((indice % n) + n) % n]
  if (cible) {
    emit('update:modelValue', cible.cle)
    document.getElementById(`${base}-tab-${cible.cle}`)?.focus()
  }
}
const toucher = (e: KeyboardEvent, indice: number): void => {
  const touches: Record<string, number> = { ArrowRight: indice + 1, ArrowLeft: indice - 1, Home: 0, End: props.onglets.length - 1 }
  const cible = touches[e.key]
  if (cible === undefined) return
  e.preventDefault()
  aller(cible)
}
</script>

<template>
  <div class="onglets">
    <label
      v-if="etroit"
      class="section"
    >
      <span class="section-compte">{{ t('socle.onglets.section', { n: rang + 1, total: onglets.length }) }}</span>
      <select
        :id="`${base}-tab-${modelValue}`"
        class="section-choix"
        :aria-label="etiquette"
        :value="modelValue"
        @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
      >
        <option
          v-for="o in onglets"
          :key="o.cle"
          :value="o.cle"
        >{{ libelleOnglet(o) }}{{ o.note !== undefined ? ` · ${o.note}/5` : '' }}</option>
      </select>
    </label>
    <div
      v-show="!etroit"
      ref="liste"
      class="liste"
      role="tablist"
      :aria-label="etiquette"
    >
      <button
        v-for="(o, i) in onglets"
        :id="`${base}-tab-${o.cle}`"
        :key="o.cle"
        type="button"
        role="tab"
        class="onglet"
        :class="{ actif: o.cle === modelValue, replie: i >= visibles }"
        :aria-selected="o.cle === modelValue"
        :aria-controls="`${base}-panneau`"
        :tabindex="o.cle === (actifCle) && i < visibles ? 0 : -1"
        @click="emit('update:modelValue', o.cle)"
        @keydown="toucher($event, i)"
      >
        {{ o.libelle }}<span v-if="o.compteur !== undefined"> ({{ o.compteur }})</span><span
          v-if="o.note !== undefined"
          class="note"
        >{{ o.note }}</span>
      </button>
      <select
        v-if="replies.length > 0 && !etroit"
        class="plus"
        :class="{ actif: dansPlus }"
        :aria-label="t('socle.onglets.plus')"
        :value="dansPlus ? modelValue : ''"
        @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
      >
        <option
          value=""
          disabled
        >
          {{ t('socle.onglets.plus') }}
        </option>
        <option
          v-for="o in replies"
          :key="o.cle"
          :value="o.cle"
        >
          {{ libelleOnglet(o) }}
        </option>
      </select>
      <div
        v-if="$slots['droite']"
        ref="droite"
        class="droite"
      >
        <slot name="droite" />
      </div>
    </div>
    <div
      v-if="etroit && $slots['droite']"
      class="droite droite--etroit"
    >
      <slot name="droite" />
    </div>
    <div
      :id="`${base}-panneau`"
      role="tabpanel"
      class="panneau"
      :aria-labelledby="etroit || dansPlus ? undefined : `${base}-tab-${modelValue}`"
      :aria-label="etroit || dansPlus ? etiquette : undefined"
      tabindex="0"
    >
      <slot :actif="modelValue" />
    </div>
  </div>
</template>

<style scoped>
.onglets { min-width: 0; }
.liste {
  display: flex;
  gap: 1.5rem;
  border-bottom: 1px solid var(--bordure);
  overflow-x: hidden;
  align-items: flex-end;
}
.onglet.replie { position: absolute; visibility: hidden; pointer-events: none; }
.liste { position: relative; }
.plus { width: 5.5rem; font: inherit; padding: 0.6rem 0.1rem; background: none; border: 0; border-bottom: 2px solid transparent; color: var(--texte-secondaire); cursor: pointer; }
.plus.actif { color: var(--texte); font-weight: 600; border-bottom-color: var(--couleur-accent); }
.section { display: grid; gap: 0.15rem; padding: 0.55rem 0.9rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.section:focus-within { border-color: var(--couleur-accent); box-shadow: 0 0 0 2px var(--couleur-accent); }
@media (max-width: 56.25rem) { .section { grid-template-columns: minmax(0, 1fr); } }
.section-compte { font-size: 0.75rem; color: var(--couleur-accent); }
.section-choix { font: inherit; font-weight: 600; width: 100%; padding: 0; border: 0; background: transparent; color: var(--texte); }
/* Le focus est porté par le cadre de la section (une seule bordure, pas deux). */
.section-choix:focus-visible { outline: none; }
.note { display: inline-grid; place-items: center; min-width: 1.25rem; height: 1.25rem; margin-left: 0.4rem; padding: 0 0.3rem; border-radius: 999px; background: var(--couleur-accent); color: var(--couleur-sur-accent); font-size: 0.75rem; font-weight: 700; }
.onglet {
  font: inherit;
  padding: 0.6rem 0.1rem;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--texte-secondaire);
  cursor: pointer;
  white-space: nowrap;
}
.onglet:hover {
  color: var(--texte);
}
.onglet.actif {
  color: var(--texte);
  font-weight: 600;
  border-bottom-color: var(--couleur-accent);
}
.droite { margin-left: auto; align-self: center; flex: none; padding-left: 1rem; color: var(--texte-secondaire); font-size: 0.85rem; white-space: nowrap; }
.droite--etroit { margin: 0.4rem 0 0; padding: 0; white-space: normal; }
.panneau {
  padding-top: 1.25rem;
}
</style>
