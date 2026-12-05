<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { teinteOrigine } from '~/utils/parametrage'
import { SEUIL_GLISSEMENT, trimestrePoseClavier, trimestreSousPointeur, type CarteBacApi } from '~/utils/planification'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Bac des lots à placer (L4-E04-F01). On glisse une carte vers la timeline (pointeur) ou on appuie sur Entrée / Espace : le lot se
 * pose à sa date souhaitée si elle est dans la fenêtre, sinon au premier trimestre. Le bac est aussi la cible où l'on ramène un bloc.
 * Le composant n'écrit rien : il émet `poser`, l'écran envoie la commande au serveur.
 */
const props = defineProps<{
  cartes: readonly CarteBacApi[]
  origines: readonly string[]
  trimestres: readonly string[]
  modifiable: boolean
  /** Zone de la timeline (pour convertir l'abscisse du pointeur en trimestre). */
  zone: () => HTMLElement | null
}>()
const emit = defineEmits<{ poser: [cle: string, debut: string] }>()
const { t } = useI18n()

const fantome = ref<{ x: number; y: number; carte: CarteBacApi } | null>(null)
let nettoyer: (() => void) | null = null
let depart = { x: 0, y: 0, actif: false }

const arreter = (): void => {
  nettoyer?.()
  nettoyer = null
  fantome.value = null
}
onBeforeUnmount(arreter)

const trimestreDepose = (x: number, y: number): string | null => {
  const zone = props.zone()
  if (zone === null) return null
  const r = zone.getBoundingClientRect()
  if (y < r.top || y > r.bottom) return null
  const i = trimestreSousPointeur(x, r.left, r.width, props.trimestres.length)
  return i === null ? null : (props.trimestres[i] ?? null)
}

const commencer = (e: PointerEvent, carte: CarteBacApi): void => {
  if (!props.modifiable || e.button !== 0 || (e.target as HTMLElement).closest('a') !== null) return
  e.preventDefault()
  depart = { x: e.clientX, y: e.clientY, actif: false }
  const bouge = (m: PointerEvent): void => {
    depart.actif = depart.actif || Math.hypot(m.clientX - depart.x, m.clientY - depart.y) >= SEUIL_GLISSEMENT
    if (depart.actif) fantome.value = { x: m.clientX, y: m.clientY, carte }
  }
  const fin = (m: PointerEvent): void => {
    const actif = depart.actif
    arreter()
    if (!actif) return
    const debut = trimestreDepose(m.clientX, m.clientY)
    if (debut !== null) emit('poser', carte.cle, debut)
  }
  globalThis.window.addEventListener('pointermove', bouge)
  globalThis.window.addEventListener('pointerup', fin)
  globalThis.window.addEventListener('pointercancel', arreter)
  nettoyer = () => {
    globalThis.window.removeEventListener('pointermove', bouge)
    globalThis.window.removeEventListener('pointerup', fin)
    globalThis.window.removeEventListener('pointercancel', arreter)
  }
}

const clavier = (e: KeyboardEvent, carte: CarteBacApi): void => {
  if (!props.modifiable || e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
  e.preventDefault()
  emit('poser', carte.cle, trimestrePoseClavier(props.trimestres, carte.souhaite))
}

const teinte = (c: CarteBacApi): number => teinteOrigine(props.origines, c.origine)
const titre = (c: CarteBacApi): string => c.titreInitiative + (c.titreLot === null ? '' : ` · ${c.titreLot}`)
const souhaite = (s: string): string => t('planification.bac.souhaite', { trimestre: t('planification.trimestre_court', { trimestre: partiesTrimestre(s).trimestre, an: partiesTrimestre(s).an }) })
const aria = (c: CarteBacApi): string => {
  const court = t(`priorisation.court.${c.priorite}`)
  return t(props.modifiable ? 'planification.bac.carte' : 'planification.bac.carte_lecture', { titre: `${c.cle} ${titre(c)} (${court})`, duree: t('planification.duree_trimestres', { n: c.duree }, c.duree) })
}
</script>

<template>
  <section
    class="bac"
    data-depot="bac"
    :aria-label="t('planification.bac.titre', { n: cartes.length })"
  >
    <header class="entete">
      <h2>{{ t('planification.bac.titre', { n: cartes.length }) }}</h2>
      <p>{{ t('planification.bac.sous_titre') }}</p>
    </header>
    <p
      v-if="cartes.length === 0"
      class="vide"
    >
      {{ t('planification.bac.vide') }}
    </p>
    <ul
      v-else
      class="cartes"
    >
      <li
        v-for="c in cartes"
        :key="c.cle"
        class="carte-bac"
        :class="[`origine--${teinte(c)}`, { modifiable }]"
        :tabindex="modifiable ? 0 : undefined"
        :aria-label="aria(c)"
        :title="`${c.cle} · ${titre(c)}`"
        @pointerdown="commencer($event, c)"
        @keydown="clavier($event, c)"
      >
        <IdLink :id="c.cle" />
        <span class="titre">{{ titre(c) }}</span>
        <PastillePriorite
          :priorite="c.priorite"
          :rang="c.rang"
        />
        <span class="duree">{{ t('planification.bloc.duree', { n: c.duree }) }}</span>
        <span
          v-if="c.souhaite"
          class="souhaite"
        >{{ souhaite(c.souhaite) }}</span>
      </li>
    </ul>
    <div
      v-if="fantome"
      class="flottant"
      :class="`origine--${teinte(fantome.carte)}`"
      aria-hidden="true"
      :style="{ left: `${String(fantome.x + 8)}px`, top: `${String(fantome.y + 8)}px` }"
    >
      <strong>{{ fantome.carte.cle }}</strong> {{ titre(fantome.carte) }}
    </div>
  </section>
</template>

<style scoped>
.bac { border: 1.5px dashed var(--bordure); border-radius: var(--rayon); padding: 0.9rem 1rem 1rem; background: color-mix(in srgb, var(--surface-douce) 55%, var(--fond)); }
.entete { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 0.9rem; margin-bottom: 0.7rem; }
.entete h2 { margin: 0; font-size: 1rem; }
.entete p { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); }
.vide { margin: 0; color: var(--texte-secondaire); }
.cartes { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr)); gap: 0.6rem 0.75rem; }
.carte-bac, .flottant { --c: var(--origine-0); }
.carte-bac {
  display: flex; align-items: center; gap: 0.5rem; min-width: 0; padding: 0.55rem 0.7rem; font-size: 0.8125rem;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit);
  background: color-mix(in srgb, var(--c) 14%, var(--surface)); touch-action: none; user-select: none;
}
.carte-bac.modifiable { cursor: grab; }
.origine--1 { --c: var(--origine-1); }
.origine--2 { --c: var(--origine-2); }
.origine--3 { --c: var(--origine-3); }
.origine--4 { --c: var(--origine-4); }
.origine--5 { --c: var(--origine-5); }
.origine--6 { --c: var(--origine-6); }
.carte-bac :deep(.id-link) { background: transparent; padding: 0; font-weight: 700; }
.titre { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.duree, .souhaite { flex: none; color: var(--texte-secondaire); font-size: 0.75rem; white-space: nowrap; }
.flottant {
  position: fixed; z-index: 50; pointer-events: none; max-width: 18rem; padding: 0.45rem 0.7rem; font-size: 0.8125rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--c) 22%, var(--surface));
  box-shadow: var(--ombre-panneau);
}
</style>
