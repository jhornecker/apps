<script setup lang="ts">
import { computed } from 'vue'

/**
 * Barre de calendrier unique (UX-E27) : couleur = portefeuille (--portefeuille-N), remplissage = état.
 * Pleine : planifiée ; contour : retenue ; pointillé : non retenue ou à placer ; pastille rouge : alerte (seul usage du rouge).
 * Le texte court (et le montant) tiennent dans la barre ; le détail est dans l'attribut title.
 */
export type EtatBarre = 'planifiee' | 'retenue' | 'non_retenue'
const props = defineProps<{ etat: EtatBarre; teinte: number; texte: string; montant?: string | undefined; alerte?: boolean | undefined; detail?: string | undefined; coupeAvant?: boolean | undefined; coupeApres?: boolean | undefined; suite?: boolean | undefined }>()
const classes = computed(() => [`teinte-${String(props.teinte)}`, props.etat, { alerte: props.alerte === true, suite: props.suite === true, 'coupe-avant': props.coupeAvant === true, 'coupe-apres': props.coupeApres === true }])
</script>

<template>
  <div
    class="barre-temps"
    :class="classes"
    role="img"
    :title="detail"
  >
    <span class="texte">{{ texte }}</span>
    <span
      v-if="montant"
      class="montant"
    >{{ montant }}</span>
    <i
      v-if="alerte"
      class="pastille-alerte"
      aria-hidden="true"
    />
  </div>
</template>

<style scoped>
.barre-temps {
  --c: var(--portefeuille-0); position: relative; z-index: 1; min-width: 0; margin: 0.25rem 0.1rem; padding: 0 0.45rem; display: flex; align-items: center; gap: 0.4rem; overflow: hidden; white-space: nowrap; container-type: inline-size;
  font-size: 0.76rem; font-weight: 600; border-radius: var(--rayon-petit); box-sizing: border-box;
}
.teinte-1 { --c: var(--portefeuille-1); }
.teinte-2 { --c: var(--portefeuille-2); }
.teinte-3 { --c: var(--portefeuille-3); }
.teinte-4 { --c: var(--portefeuille-4); }
.teinte-5 { --c: var(--portefeuille-5); }
.teinte-6 { --c: var(--portefeuille-6); }
.planifiee { color: var(--bloc-retenu-texte); background: linear-gradient(var(--bloc-retenu-voile), var(--bloc-retenu-voile)), var(--c); }
.retenue { color: var(--texte); background: var(--surface); border: 2px solid var(--c); }
.non_retenue { color: var(--texte-secondaire); background: transparent; border: 2px dashed var(--c); }
.texte { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; flex: 0 1 auto; }
.montant { margin-left: auto; font-weight: 500; flex: none; }
/* Barre étroite : le titre passe avant le montant (le montant reste dans l'infobulle). */
@container (max-width: 15rem) { .montant { display: none; } }
.pastille-alerte { position: absolute; top: 0.2rem; right: 0.25rem; width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--statut-ecart); }
.suite { outline: 2px dashed color-mix(in srgb, var(--c) 75%, transparent); outline-offset: -3px; }
.coupe-avant { border-top-left-radius: 0; border-bottom-left-radius: 0; }
.coupe-apres { border-top-right-radius: 0; border-bottom-right-radius: 0; }
</style>
