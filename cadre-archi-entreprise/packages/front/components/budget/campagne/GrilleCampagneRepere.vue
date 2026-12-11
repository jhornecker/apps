<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { GrilleCampagneApi, RepereCampagne } from '~/utils/grille-campagne'
import { teintePortefeuille } from '~/utils/roadmap'

/**
 * Ligne repère de l'étape Arbitrer (UX-E04-F17, RG-VAR-06) : en-tête d'un portefeuille (base, retenu, écart), intitulé d'un groupe, ligne de base (avant la
 * ligne qui la fait dépasser, ou avec le reste), atterrissage de l'exercice. Tous les montants viennent du serveur.
 */
const props = defineProps<{ repere: RepereCampagne; grille: GrilleCampagneApi; court: string; portefeuilles: readonly string[]; libelle: (code: string) => string }>()
const { t } = useI18n()
const { formaterK, ecartK } = useFormatBudget()
const annuelle = computed(() => props.grille.nature === 'annuelle')
const k = (v: number | null): string => (v === null ? '—' : formaterK(v))
const texte = computed((): string => {
  const r = props.repere
  if (r.genre === 'groupe') {
    const cle = r.groupe === 'autres' && r.suite ? 'autres_suite' : r.groupe
    return t(`budget.arbitrer.groupe.${cle}`, { periode: props.court, n: r.nombre })
  }
  if (r.genre === 'base') {
    const nom = r.bloc.portefeuille === null ? props.court : props.libelle(r.bloc.portefeuille)
    const cle = annuelle.value ? (r.bloc.portefeuille === null ? 'base_annuelle' : 'base_annuelle_portefeuille') : 'base_periode'
    // Annuelle : l'enveloppe, puis ce qu'il en reste une fois les retenues déduites (les projetées non retenues viennent sous cette ligne).
    if (annuelle.value && r.reste !== null) return t(`budget.arbitrer.${cle}_apres`, { nom, montant: k(r.bloc.base), reste: k(r.reste) })
    const base = t(`budget.arbitrer.${cle}`, { nom, montant: k(r.bloc.base) })
    return r.reste === null ? base : t('budget.symbole.suite', { gauche: base, droite: t('budget.arbitrer.reste', { montant: k(r.reste) }) })
  }
  if (r.genre === 'atterrissage') return t('budget.arbitrer.atterrissage', { disponible: k(props.grille.atterrissage.disponible), total: k(props.grille.atterrissage.total) })
  return ''
})
const bloc = computed(() => (props.repere.genre === 'bloc' ? props.repere.bloc : null))
</script>

<template>
  <span
    v-if="bloc"
    class="bloc"
    :data-testid="`bloc-${bloc.portefeuille ?? 'hors'}`"
  >
    <span
      class="portefeuille"
      :class="`teinte-${String(teintePortefeuille(portefeuilles, bloc.portefeuille ?? ''))}`"
    >{{ bloc.portefeuille === null ? t('budget.arbitrer.hors_portefeuille') : libelle(bloc.portefeuille) }}</span>
    {{ t(annuelle ? 'budget.arbitrer.bloc_annuelle' : 'budget.arbitrer.bloc_periode', { periode: court, base: k(bloc.base), retenu: formaterK(bloc.retenu) }) }}
    {{ t('budget.symbole.point') }} <b :class="bloc.ecart !== null && bloc.ecart > 0 ? 'depasse' : 'dedans'">{{ ecartK(bloc.ecart) }}</b>
  </span>
  <span
    v-else
    :class="`texte-${repere.genre}`"
    :data-testid="`repere-${repere.genre}`"
  >{{ texte }}</span>
</template>

<style scoped>
.texte-groupe { color: var(--texte-secondaire); font-size: 0.85rem; font-weight: 600; }
.texte-base { color: var(--grille-base); font-weight: 700; }
.texte-atterrissage { color: var(--grille-atterrissage); font-weight: 700; }
.depasse { color: var(--grille-depasse); } .dedans { color: var(--grille-dedans); }
.portefeuille { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; --teinte: var(--portefeuille-0); }
.portefeuille::before { content: ''; flex: none; width: 0.55rem; height: 0.55rem; border-radius: 50%; background: var(--teinte); }
.teinte-1 { --teinte: var(--portefeuille-1); } .teinte-2 { --teinte: var(--portefeuille-2); } .teinte-3 { --teinte: var(--portefeuille-3); }
.teinte-4 { --teinte: var(--portefeuille-4); } .teinte-5 { --teinte: var(--portefeuille-5); } .teinte-6 { --teinte: var(--portefeuille-6); }
</style>
