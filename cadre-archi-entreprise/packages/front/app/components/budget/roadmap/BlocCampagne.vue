<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BarreTemps from '~/components/socle/BarreTemps.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { ecartEnTrimestres, SEUIL_GLISSEMENT } from '~/utils/piste'
import type { BlocCampagneApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Un bloc de la frise de campagne (F09) : priorité, titre, coût ; infobulle de ses chiffres (serveur). Un clic ouvre la fiche d'arbitrage. En édition, un bloc
 * `deplacable` se glisse ou se décale aux flèches ← → : le bloc annonce `deplace` (écart en trimestres), la page envoie `definirDemarrage`. Rien n'est calculé ici.
 * UX-E04-F18 (`compact`) : le titre est à gauche de la rangée ; le bloc dit priorité, coût et état (plein : retenue ; contour : projetée ; pointillé : à placer,
 * déplaçable aussi pour le dater).
 */
const props = withDefaults(defineProps<{ bloc: BlocCampagneApi; teinte: number; rangee: number; edition: boolean; largeurColonne: () => number; libelle: (code: string) => string; fantome: boolean; compact?: boolean }>(), { compact: false })
const emit = defineEmits<{ ouvrir: []; deplace: [ecart: number] }>()
const { t } = useI18n()
const f = useFormatBudget()
const peutDeplacer = computed(() => props.edition && props.bloc.deplacable && (props.bloc.datee || props.compact))
const projetee = computed(() => props.bloc.datee && !props.bloc.retenue)
/** « · projetée », « · à placer » (F18). */
const etat = computed(() => (!props.bloc.datee ? t('budget.roadmap.bloc.etat_a_placer') : projetee.value ? t('budget.roadmap.bloc.etat_projetee') : ''))
/** Barre unique du socle (compact) : pleine = planifiée, contour = retenue, pointillé = non retenue ou à placer. */
const etatBarre = computed<'planifiee' | 'retenue' | 'non_retenue'>(() => (!props.bloc.datee ? 'non_retenue' : props.bloc.retenue ? 'planifiee' : 'retenue'))
const lib = (q: string): string => t('budget.grille.trimestre', { n: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const lignes = computed(() => {
  const b = props.bloc
  return [
    { libelle: t('budget.roadmap.bloc.periode'), valeur: b.datee ? `${lib(b.debut)} → ${lib(b.fin)}${b.etalee ? ` (${t('budget.roadmap.bloc.etale')})` : ''}` : `${t('budget.roadmap.bloc.souhaite')} ${lib(b.debut)}` },
    { libelle: t('budget.roadmap.bloc.build'), valeur: f.formaterMontantK(b.buildExercice) },
    { libelle: t('budget.roadmap.bloc.total'), valeur: f.formaterMontantK(b.totalExercice) },
    { libelle: b.ajustee ? t('budget.roadmap.bloc.cout_alloue') : t('budget.roadmap.bloc.cout'), valeur: f.formaterMontantK(b.coutTotalAlloue) },
    ...(b.ajustee ? [{ libelle: t('budget.roadmap.bloc.cout_demande'), valeur: f.formaterMontantK(b.coutTotalDemande) }] : []),
    ...(b.report > 0 ? [{ libelle: t('budget.roadmap.bloc.report'), valeur: f.formaterMontantK(b.report) }] : []),
    { libelle: t('budget.roadmap.bloc.charge'), valeur: t('budget.roadmap.bloc.jh', { n: f.formaterNombre(b.chargeInterneJhExercice, 0) }) },
  ]
})
const liste = computed(() => [
  ...(props.bloc.dependancesNonTenues.length > 0 ? [t('budget.roadmap.bloc.dependances', { ids: props.bloc.dependancesNonTenues.join(', ') })] : []),
  ...(props.bloc.annotation === null ? [] : [props.bloc.annotation]),
])
const titreBulle = computed(() => `${props.bloc.initiative} · ${props.bloc.titre} (${props.bloc.portefeuille === null ? '' : props.libelle(props.bloc.portefeuille)})`)
const etiquette = computed(() => `${props.bloc.initiative} ${props.bloc.titre}, ${lib(props.bloc.debut)} → ${lib(props.bloc.fin)}${etat.value}${peutDeplacer.value ? `, ${t('budget.roadmap.bloc.deplacer_clavier')}` : ''}`)

const glisse = ref<{ x0: number; dx: number; actif: boolean } | null>(null)
let nettoyer: (() => void) | null = null
const arreter = (): void => {
  nettoyer?.()
  nettoyer = null
  glisse.value = null
}
onBeforeUnmount(arreter)
const commencer = (e: PointerEvent): void => {
  if (!peutDeplacer.value || e.button !== 0) return
  const bouge = (m: PointerEvent): void => {
    const g = glisse.value
    if (g !== null) glisse.value = { ...g, dx: m.clientX - g.x0, actif: g.actif || Math.abs(m.clientX - g.x0) >= SEUIL_GLISSEMENT }
  }
  const fin = (): void => {
    const g = glisse.value
    arreter()
    if (g?.actif !== true) return
    const ecart = ecartEnTrimestres(g.dx, props.largeurColonne())
    if (ecart !== 0) emit('deplace', ecart)
  }
  globalThis.window.addEventListener('pointermove', bouge)
  globalThis.window.addEventListener('pointerup', fin)
  globalThis.window.addEventListener('pointercancel', arreter)
  nettoyer = () => {
    globalThis.window.removeEventListener('pointermove', bouge)
    globalThis.window.removeEventListener('pointerup', fin)
    globalThis.window.removeEventListener('pointercancel', arreter)
  }
  glisse.value = { x0: e.clientX, dx: 0, actif: false }
}
const clavier = (e: KeyboardEvent): void => {
  if (!peutDeplacer.value || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
  e.preventDefault()
  emit('deplace', e.key === 'ArrowLeft' ? -1 : 1)
}
const decalage = computed(() => (glisse.value?.actif === true ? { transform: `translateX(${String(glisse.value.dx)}px)` } : undefined))
</script>

<template>
  <div
    class="bloc"
    :class="[`teinte-${String(teinte)}`, { fantome, projetee: compact && projetee, plein: compact && bloc.retenue && bloc.datee, compact, reliquat: bloc.reliquat, 'coupe-avant': bloc.coupeAvant, 'coupe-apres': bloc.coupeApres, deplacable: peutDeplacer, glisse: glisse?.actif }]"
    :style="{ gridColumn: `${String(bloc.colonne + 1)} / span ${String(bloc.etendue)}`, gridRow: String(rangee) }"
    :data-initiative="bloc.initiative"
  >
    <Infobulle
      :titre="titreBulle"
      :lignes="lignes"
      :liste="liste"
      :focalisable="false"
      position="bas"
    >
      <BarreTemps
        v-if="compact"
        class="corps-barre"
        :etat="etatBarre"
        :teinte="teinte"
        :texte="bloc.titre"
        :montant="f.formaterK(bloc.buildExercice)"
        :alerte="bloc.dependancesNonTenues.length > 0"
        :style="decalage"
        role="button"
        tabindex="0"
        :aria-label="etiquette"
        @click="emit('ouvrir')"
        @pointerdown="commencer"
        @keydown="clavier"
      />
      <button
        v-else
        type="button"
        class="corps"
        :style="decalage"
        :aria-label="etiquette"
        @click="emit('ouvrir')"
        @pointerdown="commencer"
        @keydown="clavier"
      >
        <PastillePriorite :priorite="bloc.priorite" />
        <span
          v-if="!compact"
          class="titre"
        >{{ bloc.titre }}</span>
        <span
          v-if="bloc.dependancesNonTenues.length > 0"
          class="glyphe"
          role="img"
          :aria-label="t('budget.roadmap.bloc.dependance_non_tenue')"
        >{{ t('roadmap.glyphe.nontenu') }}</span>
        <span
          v-if="bloc.annotation !== null"
          class="glyphe"
          role="img"
          :aria-label="t('budget.roadmap.bloc.annotation')"
        >{{ t('budget.roadmap.bloc.glyphe_annotation') }}</span>
        <span class="cout">{{ compact ? f.formaterK(bloc.buildExercice) : f.formaterMontantK(bloc.coutTotalAlloue) }}</span>
        <span
          v-if="compact && etat !== ''"
          class="etat"
        >{{ etat }}</span>
      </button>
    </Infobulle>
  </div>
</template>

<style scoped>
.bloc { --c: var(--portefeuille-0); position: relative; z-index: 1; min-width: 0; margin: 0.2rem 0.1rem; }
.bloc :deep(.infobulle) { display: block; height: 100%; width: 100%; min-width: 0; }
.teinte-1 { --c: var(--portefeuille-1); }
.teinte-2 { --c: var(--portefeuille-2); }
.teinte-3 { --c: var(--portefeuille-3); }
.teinte-4 { --c: var(--portefeuille-4); }
.teinte-5 { --c: var(--portefeuille-5); }
.teinte-6 { --c: var(--portefeuille-6); }
.corps {
  font: inherit; font-size: 0.8125rem; display: flex; align-items: center; gap: 0.4rem; width: 100%; height: 100%; min-height: 2.2rem; padding: 0 0.5rem; overflow: hidden; white-space: nowrap; text-align: left; cursor: pointer;
  color: var(--texte); border: 1.5px solid color-mix(in srgb, var(--c) 70%, var(--surface)); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--c) 16%, var(--surface));
}
.deplacable .corps { cursor: grab; touch-action: none; }
.glisse { z-index: 4; opacity: 0.85; }
.fantome .corps { border-style: dashed; background: color-mix(in srgb, var(--c) 6%, var(--surface)); color: var(--texte-secondaire); }
.reliquat .corps { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--c) 14%, var(--surface)) 0 4px, var(--surface) 4px 8px); }
.coupe-avant .corps { border-top-left-radius: 0; border-bottom-left-radius: 0; border-left-style: dashed; }
.coupe-apres .corps { border-top-right-radius: 0; border-bottom-right-radius: 0; border-right-style: dashed; }
.compact { margin: 0.15rem 0.1rem; }
.compact .corps { min-height: 1.9rem; }
.corps-barre { margin: 0; min-height: 1.9rem; width: 100%; max-width: 100%; cursor: pointer; }
.deplacable .corps-barre { cursor: grab; touch-action: none; }
/* Retenue : teinte du portefeuille en plein, texte du thème lisible dessus (maquette ; contraste vérifié par thème, contraste-grille.test.ts). */
.plein .corps { background: linear-gradient(var(--bloc-retenu-voile), var(--bloc-retenu-voile)), var(--c); border-color: transparent; color: var(--bloc-retenu-texte); }
.plein .glyphe { color: inherit; }
.projetee .corps { background: var(--surface); border-color: var(--c); }
.etat { flex: none; color: var(--texte-secondaire); font-size: 0.75rem; }
.titre { overflow: hidden; text-overflow: ellipsis; flex: 1 1 auto; min-width: 0; }
.glyphe { flex: none; color: var(--texte-ecart); }
.cout { flex: none; font-weight: 600; font-variant-numeric: tabular-nums; }
</style>
