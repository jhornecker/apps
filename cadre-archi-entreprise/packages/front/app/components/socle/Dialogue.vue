<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Le seul `<dialog>` natif de l'application (focus piégé, Échap, fond inerte) : un titre, un corps et un pied d'actions. Le contenu et
 * les boutons viennent des slots `default` et `pied` ; le dialogue annonce `ferme` quand il se ferme (Échap, Annuler ou succès) et rend
 * le focus au déclencheur. Un test interdit tout autre `<dialog>`.
 *
 * Variantes de mise en page :
 * - `sections` (défaut, maquette 32) : en-tête, corps et pied séparés par des filets ;
 * - `simple` : titre, contenu et pied sur un seul bloc (`largeur` moyenne ou large, `espaceTitre` sous le titre) ;
 * - `popup` : petite fenêtre flottante, avec une croix de fermeture (`croix`) et la fermeture d'un clic hors de la fenêtre ;
 * - `tiroir` : panneau latéral pleine hauteur, non modal (ni voile ni Échap : la saisie en cours n'est jamais perdue) ; le titre n'est pas affiché, il nomme seulement le panneau.
 *   Avec `voile` (fiche commune de la campagne, UX-E04-F07), le tiroir devient modal : voile, focus piégé, fermeture par ✕ (`croix`), Échap et clic sur le voile.
 * Avec `soumettre`, le corps et le pied sont un seul formulaire : la touche Entrée ou le bouton `type="submit"` du pied annonce `soumet`.
 */
export type VarianteDialogue = 'sections' | 'simple' | 'popup' | 'tiroir'
const props = withDefaults(defineProps<{
  titre: string
  variante?: VarianteDialogue
  largeur?: 'moyenne' | 'large' | 'plein'
  espaceTitre?: 'normal' | 'moyen' | 'serre'
  soumettre?: boolean
  croix?: boolean
  /** Tiroir seulement : fenêtre modale avec voile (fermeture par ✕, Échap ou clic sur le voile). */
  voile?: boolean
}>(), { variante: 'sections', largeur: 'moyenne', espaceTitre: 'normal', soumettre: false, croix: false, voile: false })
const modalTiroir = (): boolean => props.variante === 'tiroir' && props.voile
const { t } = useI18n()
const emit = defineEmits<{ ferme: []; soumet: [] }>()
const dialogue = ref<HTMLDialogElement | null>(null)
const idTitre = `dlg-${useId()}`
const precedent = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null)
onMounted(() => {
  // Le tiroir reste non modal, comme l'ancien panneau : le reste de la page garde la main et Échap ne ferme pas (la saisie en cours est conservée).
  if (props.variante === 'tiroir' && !props.voile) dialogue.value?.show()
  else dialogue.value?.showModal()
  // Popups et tiroir : le focus reste sur la fenêtre (sans anneau), comme avant ; les autres prennent le premier champ.
  if (props.variante === 'popup' || props.variante === 'tiroir') dialogue.value?.focus()
})
onBeforeUnmount(() => {
  if (dialogue.value?.open) dialogue.value.close()
  precedent?.focus()
})
/** Un clic sur le fond ferme la popup. Le padding étant sur le `<dialog>`, `e.target` ne suffit pas : on teste la position du clic. */
const clicFond = (e: MouseEvent): void => {
  const d = dialogue.value
  if ((props.variante !== 'popup' && !modalTiroir()) || !d || e.target !== d) return
  const r = d.getBoundingClientRect()
  const dedans = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
  if (!dedans) emit('ferme')
}
defineExpose({ fermer: (): void => dialogue.value?.close() })
</script>

<template>
  <dialog
    ref="dialogue"
    class="dialogue"
    :tabindex="variante === 'popup' || variante === 'tiroir' ? -1 : undefined"
    :class="[variante, `largeur-${largeur}`, `titre-${espaceTitre}`, { voile }]"
    :aria-labelledby="variante === 'tiroir' && !voile ? undefined : idTitre"
    :aria-label="variante === 'tiroir' && !voile ? titre : undefined"
    @close="emit('ferme')"
    @cancel="emit('ferme')"
    @click="clicFond"
  >
    <component
      :is="soumettre ? 'form' : 'div'"
      class="contenu"
      v-bind="soumettre ? { method: 'dialog', novalidate: true } : {}"
      @submit.prevent="emit('soumet')"
    >
      <header
        v-if="variante !== 'tiroir' || voile"
        :class="{ 'entete-voile': voile }"
      >
        <h2
          v-if="variante !== 'popup'"
          :id="idTitre"
          :class="{ 'visuellement-cache': variante === 'tiroir' }"
        >
          {{ titre }}
        </h2>
        <h3
          v-else
          :id="idTitre"
        >
          {{ titre }}
        </h3>
        <button
          v-if="croix"
          type="button"
          class="fermer"
          :aria-label="t('socle.dialogue.fermer')"
          @click="emit('ferme')"
        >
          {{ t('socle.dialogue.croix') }}
        </button>
      </header>
      <div class="corps">
        <slot />
      </div>
      <footer
        v-if="$slots['pied']"
        class="boutons"
      >
        <slot name="pied" />
      </footer>
    </component>
  </dialog>
</template>

<style scoped>
.dialogue { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.dialogue::backdrop { background: color-mix(in srgb, var(--texte) 45%, transparent); }
h2, h3 { overflow-wrap: anywhere; }

/* sections : en-tête, corps et pied séparés par des filets */
.sections { width: min(38rem, 92vw); padding: 0; box-shadow: var(--ombre-panneau); }
.sections header { padding: 1rem 1.2rem; border-bottom: 1px solid var(--bordure); }
.sections h2 { margin: 0; font-size: 1.05rem; }
.sections header:has(.fermer) { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; }
.sections .fermer { font: inherit; border: 0; background: transparent; color: var(--texte-secondaire); cursor: pointer; font-size: 1.25rem; line-height: 1; }
.sections .fermer:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.sections .corps { padding: 1.1rem 1.2rem; display: grid; gap: 0.8rem; }
@media (max-width: 56.25rem) { .sections .corps { grid-template-columns: minmax(0, 1fr); } }
.sections footer { padding: 0.8rem 1.2rem; border-top: 1px solid var(--bordure); display: flex; justify-content: flex-end; gap: 0.5rem; }

/* simple : un seul bloc */
.simple { padding: 1.5rem; }
.simple.largeur-moyenne { width: min(32rem, 92vw); }
.simple.largeur-large { width: min(40rem, 94vw); }
/* plein : toute la fenêtre (schéma « Ouvrir en grand ») ; le corps prend la hauteur restante. */
.simple.largeur-plein { width: 100vw; height: 100dvh; max-width: none; max-height: none; margin: 0; border: 0; border-radius: 0; padding: 1rem 1.25rem; }
.simple.largeur-plein .contenu { display: flex; flex-direction: column; height: 100%; }
.simple.largeur-plein .corps { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.simple.largeur-plein header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
.simple.largeur-plein h2 { margin-bottom: 0.6rem; }
.simple.largeur-plein .fermer { font: inherit; border: 0; background: transparent; color: var(--texte-secondaire); cursor: pointer; font-size: 1.25rem; }
.simple.largeur-plein footer { margin-top: 0.6rem; }
.simple h2 { margin: 0 0 1rem; font-size: 1.15rem; }
.simple.titre-moyen h2 { margin-bottom: 0.5rem; }
.simple.titre-serre h2 { margin-bottom: 0.25rem; }
.simple footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.6rem; margin-top: 1rem; }

/* popup : petite fenêtre flottante */
.popup:focus, .tiroir:focus { outline: none; }
.popup::backdrop { background: color-mix(in srgb, var(--texte) 35%, transparent); }
.popup { width: min(32rem, calc(100vw - 2rem)); max-width: none; max-height: 80vh; overflow: auto; padding: 1rem 1.25rem; }
.popup header { display: flex; justify-content: space-between; align-items: center; gap: 1rem; margin-bottom: 0.75rem; }
.popup h3 { margin: 0; font-size: 1.0625rem; }
.popup .fermer { font: inherit; border: 0; background: transparent; color: var(--texte-secondaire); cursor: pointer; font-size: 1.25rem; }

/* tiroir : panneau latéral pleine hauteur, sans voile */
.tiroir::backdrop { background: transparent; }
.tiroir { position: fixed; inset: 0 0 auto auto; z-index: 40; margin: 0; width: min(34rem, 100vw); max-width: none; height: 100%; max-height: none; overflow: auto; padding: 1rem; border-width: 0 0 0 1px; border-radius: 0; }
.tiroir[open] { display: grid; align-content: start; gap: 0.75rem; }
@media (max-width: 56.25rem) { .tiroir[open] { grid-template-columns: minmax(0, 1fr); } }
.tiroir .contenu, .tiroir .corps { display: contents; }
.tiroir.voile { width: min(42rem, 100vw); }
.tiroir.voile.largeur-plein { width: min(44rem, 100vw); }
.tiroir.voile::backdrop { background: color-mix(in srgb, var(--texte) 35%, transparent); }
.tiroir .entete-voile { display: flex; justify-content: flex-end; }
.tiroir .entete-voile .fermer { font: inherit; border: 0; background: transparent; color: var(--texte-secondaire); cursor: pointer; font-size: 1.25rem; }
/* Téléphone (variante validée) : les fenêtres de saisie deviennent une feuille plein écran ; le corps défile et la barre d'actions (Annuler / Enregistrer) reste fixe en bas, à portée du pouce. */
@media (max-width: 40rem) {
  .sections, .simple.largeur-moyenne, .simple.largeur-large { width: 100vw; max-width: none; height: 100dvh; max-height: none; margin: 0; border: 0; border-radius: 0; overflow-y: auto; }
  .sections .contenu, .simple .contenu { display: flex; flex-direction: column; min-height: 100%; }
  .sections .corps, .simple .corps { flex: 1 1 auto; }
  .sections footer, .simple footer {
    position: sticky; bottom: 0; z-index: 1; margin-top: auto; padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom)); background: var(--surface);
    border-top: 1px solid var(--bordure); flex-wrap: nowrap; justify-content: flex-end;
  }
  .sections footer :slotted(*), .simple footer :slotted(*) { min-height: 2.75rem; }
  .simple { padding: 1rem 1rem 0; }
  .simple footer { margin-inline: -1rem; }
}
.visuellement-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
