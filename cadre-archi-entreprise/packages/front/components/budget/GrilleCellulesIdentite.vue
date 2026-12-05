<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import type { OngletFiche } from '~/utils/fiche-arbitrage'
import type { LigneGrilleApi } from '~/utils/grille'
import { teintePortefeuille } from '~/utils/roadmap'

/**
 * Cellules d'identité de la grille : l'ID (ouvre la fiche commune sur Arbitrer), la loupe (Détail), le titre et le portefeuille. Mise en forme seulement ;
 * la fiche s'ouvre par `ouvrir` (UX-E04-F07).
 */
const props = defineProps<{ colonne: 'initiative' | 'titre' | 'portefeuille'; ligne: LigneGrilleApi; portefeuilles: readonly string[]; libelle: (code: string) => string }>()
const emit = defineEmits<{ ouvrir: [id: string, onglet: OngletFiche] }>()
const { t } = useI18n()
const classePortefeuille = (): string => `teinte-${String(teintePortefeuille(props.portefeuilles, props.ligne.portefeuille ?? ''))}`
</script>

<template>
  <span
    v-if="colonne === 'initiative'"
    :id="`ligne-${ligne.initiative}`"
    class="initiative"
  >
    <button
      type="button"
      class="id"
      :aria-label="t('budget.grille.ouvrir_fiche', { id: ligne.initiative })"
      :data-testid="`ouvrir-${ligne.initiative}`"
      @click="emit('ouvrir', ligne.initiative, 'arbitrer')"
    >{{ ligne.initiative }}</button>
    <button
      type="button"
      class="loupe"
      :aria-label="t('budget.grille.detail_ouvrir', { id: ligne.initiative })"
      :data-testid="`detail-${ligne.initiative}`"
      @click="emit('ouvrir', ligne.initiative, 'detail')"
    >{{ t('budget.symbole.detail') }}</button>
  </span>
  <template v-else-if="colonne === 'titre'">
    {{ ligne.titre }}
    <Pill
      v-if="ligne.reliquat"
      :libelle="t('budget.grille.reliquat')"
      couleur="brouillon"
    />
  </template>
  <span
    v-else-if="ligne.portefeuille !== null"
    class="portefeuille"
    :class="classePortefeuille()"
  >{{ libelle(ligne.portefeuille) }}</span>
</template>

<style scoped>
.initiative { white-space: nowrap; }
.id, .loupe { font: inherit; border: 0; background: none; padding: 0; cursor: pointer; color: var(--couleur-accent); }
.id { font-weight: 600; text-decoration: underline; }
.loupe { margin-left: 0.3rem; color: var(--texte-secondaire); }
.portefeuille { display: inline-block; padding: 0 0.5rem; border-radius: 999px; font-size: 0.8rem; border: 2px solid var(--portefeuille-0); }
.teinte-1 { border-color: var(--portefeuille-1); } .teinte-2 { border-color: var(--portefeuille-2); } .teinte-3 { border-color: var(--portefeuille-3); }
.teinte-4 { border-color: var(--portefeuille-4); } .teinte-5 { border-color: var(--portefeuille-5); } .teinte-6 { border-color: var(--portefeuille-6); }
</style>
