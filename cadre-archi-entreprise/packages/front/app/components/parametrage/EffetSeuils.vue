<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CouleurStatut } from '~/utils/statuts'
import type { ApercuSeuilsApi, EffetSeuilsApi } from '~/utils/seuils'

/**
 * « Effet sur le parc avant d'enregistrer » (maquette 08) : pour chaque indicateur, le décompte avec les seuils saisis et son écart aux seuils
 * enregistrés, « n (+d) ». Décomptes et écarts sont rendus par le serveur ; seul le signe passe par l'i18n.
 */
defineProps<{ apercu: ApercuSeuilsApi | null }>()
const { t } = useI18n()
const CLES = ['haute', 'moyenne', 'basse', 'sansPriorite', 'aRevoir', 'finProche'] as const
const PASTILLES: Partial<Record<(typeof CLES)[number], CouleurStatut>> = { haute: 'ecart', moyenne: 'attente', basse: 'brouillon' }
const valeur = (a: ApercuSeuilsApi, c: keyof EffetSeuilsApi): string => {
  if (a.apercu === null || a.ecart === null) return t('parametrage.seuils.effet.indisponible', { n: a.actuel[c] })
  const d = a.ecart[c]
  if (d === 0) return String(a.apercu[c])
  return t(d > 0 ? 'parametrage.seuils.effet.hausse' : 'parametrage.seuils.effet.baisse', { n: a.apercu[c], d: Math.abs(d) })
}
</script>

<template>
  <Carte :titre="t('parametrage.seuils.effet.titre')">
    <ul
      v-if="apercu"
      class="effet"
      aria-live="polite"
    >
      <li
        v-for="c in CLES"
        :key="c"
        :class="{ change: apercu.ecart !== null && apercu.ecart[c] !== 0 }"
      >
        <Pill
          v-if="PASTILLES[c]"
          :couleur="PASTILLES[c] ?? 'brouillon'"
          :libelle="t(`parametrage.seuils.effet.${c}`)"
        />
        <span v-else>{{ t(`parametrage.seuils.effet.${c}`) }}</span>
        <b :data-cle="c">{{ valeur(apercu, c) }}</b>
      </li>
    </ul>
    <Chargement v-else />
  </Carte>
</template>

<style scoped>
.effet { list-style: none; margin: 0; padding: 0; font-size: 0.88rem; }
.effet li { display: flex; gap: 0.5rem; align-items: center; justify-content: space-between; padding: 0.4rem 0; border-top: 1px solid var(--bordure); }
.effet li:first-child { border-top: 0; }
.effet .change b { color: var(--couleur-accent); }
</style>
