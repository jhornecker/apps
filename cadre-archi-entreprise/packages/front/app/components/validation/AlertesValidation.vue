<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import BoutonProposerArbitrage from '~/components/fiches/BoutonProposerArbitrage.vue'
import { idFicheDe } from '~/utils/dependances'
import type { AlerteValidationApi } from '~/utils/validation'

/** Alertes de validation (maquette 10) : rouge ou orange, titre et explication ; rien n'est bloquant, le texte le rappelle. */
const props = defineProps<{ alertes: readonly AlerteValidationApi[]; initiative?: string | undefined }>()
const { t, te } = useI18n()
/** Alertes de validation (`validation.alerte.*`) ou de dépendances (`dependances.alerte_validation.*`, avec la cible citée). */
const cle = (code: string, partie: 'titre' | 'detail'): string | null => {
  if (te(`validation.alerte.${code}.${partie}`)) return `validation.alerte.${code}.${partie}`
  if (te(`dependances.alerte_validation.${code}.${partie}`)) return `dependances.alerte_validation.${code}.${partie}`
  return null
}
const texte = (a: AlerteValidationApi, partie: 'titre' | 'detail'): string => {
  const k = cle(a.code, partie)
  if (k === null) {
    if (partie === 'titre') return a.code
    return ''
  }
  return t(k, { cible: a.cible ?? '' })
}
/** L'arbitrage se propose sur une alerte de dépendance dont la cible est une initiative ou un lot (pas une décision). */
const arbitrable = (a: AlerteValidationApi): boolean => props.initiative !== undefined && a.cible !== undefined && /^INI-\d+/.test(a.cible) && idFicheDe(a.cible) !== props.initiative && te(`dependances.alerte_validation.${a.code}.titre`)
/** Un seul bouton « Proposer un arbitrage » sous les alertes : il porte sur la première alerte arbitrable. */
const aArbitrer = computed(() => props.alertes.find(arbitrable))
</script>

<template>
  <Carte :titre="t('validation.alerte.titre')">
    <p
      v-if="alertes.length === 0"
      class="vide"
    >
      {{ t('validation.alerte.aucune') }}
    </p>
    <ul
      v-else
      class="alertes"
    >
      <li
        v-for="a in alertes"
        :key="`${a.code}|${a.cible ?? ''}`"
        class="alerte"
        :class="`alerte--${a.niveau}`"
      >
        <span>
          <strong>{{ texte(a, 'titre') }}</strong>
          <span class="niveau">{{ t(`validation.alerte.niveau.${a.niveau}`) }}</span>
          {{ texte(a, 'detail') }}
        </span>
      </li>
    </ul>
    <BoutonProposerArbitrage
      v-if="initiative !== undefined && aArbitrer !== undefined && aArbitrer.cible !== undefined"
      nature="dependance_non_tenue"
      :initiatives="[initiative, idFicheDe(aArbitrer.cible)]"
    />
  </Carte>
</template>

<style scoped>
.alertes { list-style: none; margin: 0 0 0.75rem; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.alerte { display: block; padding: 0.6rem 0.75rem; border-radius: var(--rayon-petit); border-left: 4px solid var(--alerte-couleur); background: color-mix(in srgb, var(--alerte-couleur) 12%, var(--surface)); }
.alerte--rouge { --alerte-couleur: var(--statut-ecart); }
.alerte--orange { --alerte-couleur: var(--statut-attente); }
.alerte strong { color: color-mix(in srgb, var(--alerte-couleur) 55%, var(--texte)); }
.niveau { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.vide, .note { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
