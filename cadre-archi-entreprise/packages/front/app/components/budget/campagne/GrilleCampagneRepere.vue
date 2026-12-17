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
    const base = r.groupe === 'autres' && r.suite ? 'autres_suite' : r.groupe
    // Dans une campagne de période, « retenue » se dit « planifiée » : le bloc des autres s'appelle « Non planifiées dans T1 » (C5).
    const cle = !annuelle.value && (base === 'autres' || base === 'autres_suite' || base === 'ni_retenues_ni_projetees') ? `${base}_periode` : base
    return t(`budget.arbitrer.groupe.${cle}`, { periode: props.court, n: r.nombre })
  }
  if (r.genre === 'base') {
    const nom = r.bloc.portefeuille === null ? props.court : props.libelle(r.bloc.portefeuille)
    const cle = annuelle.value ? (r.bloc.portefeuille === null ? 'base_annuelle' : 'base_annuelle_portefeuille') : 'base_periode'
    // Annuelle : l'enveloppe, puis ce qu'il en reste (négatif au-delà) une fois les lignes comptées déduites.
    if (annuelle.value && r.reste !== null && r.reste < 0) return t(`budget.arbitrer.${cle}`, { nom, montant: k(r.bloc.base) })
    if (annuelle.value && r.reste !== null) return t(`budget.arbitrer.${cle}_apres`, { nom, montant: k(r.bloc.base), reste: k(r.reste) })
    const base = t(`budget.arbitrer.${cle}`, { nom, montant: k(r.bloc.base) })
    return r.reste === null ? base : t('budget.symbole.suite', { gauche: base, droite: t('budget.arbitrer.reste', { montant: k(r.reste) }) })
  }
  if (r.genre === 'atterrissage') return t('budget.arbitrer.atterrissage', { disponible: k(props.grille.atterrissage.disponible), total: k(props.grille.atterrissage.total) })
  return ''
})
// Dépassement de l'enveloppe annuelle : « dépassement 167 k€ » en rouge, sans signe moins (PNG proposition-mixte-v2).
const depassement = computed((): string | null => (annuelle.value && props.repere.genre === 'base' && props.repere.reste !== null && props.repere.reste < 0 ? k(-props.repere.reste) : null))
const bloc = computed(() => (props.repere.genre === 'bloc' ? props.repere.bloc : null))
// Signal orange : le retenu tient dans l'enveloppe mais l'atterrissage (calculé par le serveur) la dépasse ; informe sans bloquer.
const signal = computed((): string | null => {
  const a = bloc.value?.atterrissage
  return a?.auDessus === true ? t('budget.arbitrer.atterrissage_au_dessus', { total: k(a.total), ecart: k(a.ecart) }) : null
})
// Version A (PNG 12) : Enveloppe / Retenu / Reste, CAPEX et OPEX sous chaque chiffre ; seulement quand le serveur sert la ventilation (option de l'exercice active).
type Colonne = { cle: string; titre: string; total: string; rouge: boolean; lignes: readonly { cle: string; texte: string; rouge: boolean }[] }
const colonnes = computed((): readonly Colonne[] => {
  const v = bloc.value?.ventilation
  if (!v || v.base.capex === null || v.retenu.capex === null || v.base.opex === null || v.retenu.opex === null) return []
  const reste = v.ecart
  const resteCapex = reste.capex
  const resteOpex = reste.opex
  if (resteCapex === null || resteOpex === null) return []
  const nat = (cle: 'capex' | 'opex'): string => t(`budget_ventile.bloc.${cle}`)
  const ligneReste = (cle: 'capex' | 'opex', l: { etat: string; montant: number }) => ({ cle, texte: `${t(`budget_ventile.bloc.${cle}_${l.etat === 'depasse' ? 'depasse' : 'reste'}`)} ${formaterK(l.montant)}`, rouge: l.etat === 'depasse' })
  return [
    { cle: 'base', titre: annuelle.value ? t('budget_ventile.bloc.enveloppe') : t('budget_ventile.bloc.base_periode', { periode: props.court }), total: k(v.base.total),
      rouge: false, lignes: [{ cle: 'capex', texte: `${nat('capex')} ${formaterK(v.base.capex)}`, rouge: false }, { cle: 'opex', texte: `${nat('opex')} ${formaterK(v.base.opex)}`, rouge: false }] },
    { cle: 'retenu', titre: t('budget_ventile.bloc.retenu'), total: k(v.retenu.total), rouge: false,
      lignes: [{ cle: 'capex', texte: `${nat('capex')} ${formaterK(v.retenu.capex)}`, rouge: resteCapex.etat === 'depasse' }, { cle: 'opex', texte: `${nat('opex')} ${formaterK(v.retenu.opex)}`, rouge: resteOpex.etat === 'depasse' }] },
    { cle: 'reste', titre: reste.etat === 'depasse' ? t('budget_ventile.bloc.depassement') : t('budget_ventile.bloc.reste'), total: k(reste.total), rouge: reste.etat === 'depasse',
      lignes: [ligneReste('capex', resteCapex), ligneReste('opex', resteOpex)] },
  ]
})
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
    <template v-if="colonnes.length > 0">
      <span
        v-for="c in colonnes"
        :key="c.cle"
        class="colonne"
        :data-testid="`bloc-${bloc.portefeuille ?? 'hors'}-${c.cle}`"
      >
        <span class="ligne-haute">{{ c.titre }} <b :class="{ rouge: c.rouge }">{{ c.total }}</b> {{ t('budget_ventile.bloc.unite') }}</span>
        <span class="natures"><span
          v-for="l in c.lignes"
          :key="l.cle"
          :class="{ rouge: l.rouge }"
          :data-testid="`ligne-${l.cle}`"
        >{{ l.texte }}</span></span>
      </span>
    </template>
    <template v-else>
      {{ ' ' }}{{ t(annuelle ? 'budget.arbitrer.bloc_annuelle' : 'budget.arbitrer.bloc_periode', { periode: court, base: k(bloc.base), retenu: formaterK(bloc.retenu) }) }}
      <template v-if="annuelle && bloc.ecart !== null">
        {{ t('budget.symbole.point') }} <b :class="bloc.ecart > 0 ? 'depasse' : 'dedans'">{{ t(bloc.ecart > 0 ? 'budget.arbitrer.depassement' : 'budget.arbitrer.reste', { montant: formaterK(Math.abs(bloc.ecart)) }) }}</b>
      </template>
      <template v-else>
        {{ t('budget.symbole.point') }} <b :class="bloc.ecart !== null && bloc.ecart > 0 ? 'depasse' : 'dedans'">{{ ecartK(bloc.ecart) }}</b>
      </template>
    </template>
    <span
      v-if="signal !== null"
      class="signal-atterrissage"
      data-testid="signal-atterrissage"
    >{{ signal }}</span>
  </span>
  <span
    v-else
    :class="`texte-${repere.genre}`"
    :data-testid="`repere-${repere.genre}`"
  >{{ texte }}<template v-if="depassement !== null">{{ ' ' + t('budget.symbole.point') + ' ' }}<b
    class="rouge"
    data-testid="repere-depassement"
  >{{ t('budget.arbitrer.depassement', { montant: depassement }) }}</b></template></span>
</template>

<style scoped>
.texte-groupe { color: var(--texte-secondaire); font-size: 0.85rem; font-weight: 600; }
.texte-base { color: var(--grille-base); font-weight: 700; }
.texte-atterrissage { color: var(--grille-atterrissage); font-weight: 700; }
.colonne { display: inline-flex; flex-direction: column; margin-left: 1.6rem; min-width: 10rem; vertical-align: top; }
.natures { display: flex; gap: 0.6rem; color: var(--texte-secondaire); font-size: 0.8rem; font-weight: 400; }
.rouge { color: var(--graphe-alerte); }
.signal-atterrissage { display: block; margin-top: 0.15rem; color: var(--texte-attente); font-size: 0.8rem; font-weight: 600; }
.texte-base .rouge { color: var(--texte-ecart); }
.depasse { color: var(--grille-depasse); } .dedans { color: var(--grille-dedans); }
.portefeuille { display: inline; white-space: nowrap; --teinte: var(--portefeuille-0); }
.portefeuille::before { content: ''; display: inline-block; width: 0.55rem; height: 0.55rem; margin-right: 0.35rem; vertical-align: 0.05em; border-radius: 50%; background: var(--teinte); }
.teinte-1 { --teinte: var(--portefeuille-1); } .teinte-2 { --teinte: var(--portefeuille-2); } .teinte-3 { --teinte: var(--portefeuille-3); }
.teinte-4 { --teinte: var(--portefeuille-4); } .teinte-5 { --teinte: var(--portefeuille-5); } .teinte-6 { --teinte: var(--portefeuille-6); }
</style>
