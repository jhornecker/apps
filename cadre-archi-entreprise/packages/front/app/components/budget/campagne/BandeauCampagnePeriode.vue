<script setup lang="ts">
import IconeInfo from '~/components/socle/IconeInfo.vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauAnnuelle from '~/components/budget/campagne/BandeauAnnuelle.vue'
import BandeauPeriode from '~/components/budget/campagne/BandeauPeriode.vue'
import EnteteBudget from '~/components/budget/EnteteBudget.vue'
import Accordeon from '~/components/socle/Accordeon.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Bandeau d'une campagne (UX-E04-F17, RG-VAR-03) : base de travail (ou disponible), retenu (ou retenu + projeté), écart à la base (ou reste à affecter) et
 * atterrissage projeté de l'exercice, puis la phrase d'atterrissage. Lit `GET /budget/campagnes/:id/synthese` ; tout chiffre, toute part et la formule de la
 * base viennent du serveur. Chiffres compacts ; la phrase d'atterrissage est dans un accordéon fermé par défaut, avec une icône « i ».
 * Les quatre cases sont ventilées en CAPEX et OPEX : `BandeauAnnuelle` pour l'annuelle, `BandeauPeriode` pour une campagne de période (UX-E04-F21, V5).
 */
/** `compact` (haut de l'Arbitrage) : les quatre cases seules ; `seulDetail` : au contraire, la ligne de pilotage et la phrase d'atterrissage seules (le « détail du calcul », déplié à la demande). */
const props = defineProps<{ synthese: SyntheseCampagnePeriodeApi; portee: string; libelle: (code: string) => string; compact?: boolean; seulDetail?: boolean }>()
const { t } = useI18n()
const { formaterK, ecartK, partSignee, resteOuDepassement } = useFormatBudget()
const s = computed(() => props.synthese.synthese)
const a = computed(() => props.synthese.atterrissage)
const annuelle = computed(() => s.value.nature === 'annuelle')
const k = (v: number | null): string => (v === null ? '—' : formaterK(v))
const depasse = computed(() => (a.value.ecart ?? 0) > 0)
const parPortefeuille = computed(() => a.value.portefeuilles.filter((p) => p.portefeuille !== null && p.ecart !== null)
  .map((p) => t('budget.arbitrer.bandeau.ecart_portefeuille', { portefeuille: props.libelle(p.portefeuille ?? ''), ecart: ecartK(p.ecart) })).join(` ${t('budget.symbole.point')} `))
</script>

<template>
  <section
    class="bandeau"
    :aria-label="t('budget.arbitrer.bandeau.etiquette')"
    data-testid="bandeau-campagne-periode"
  >
    <BandeauAnnuelle
      v-if="annuelle && !seulDetail"
      :synthese="synthese"
      :compact="compact"
      :libelle="libelle"
    />
    <BandeauPeriode
      v-else-if="!seulDetail"
      :synthese="synthese"
      :portee="portee"
      :compact="compact"
    />
    <EnteteBudget
      v-if="!compact"
      :entete="synthese.entete"
      :atterrissage="synthese.atterrissage"
      data-testid="bandeau-entete"
    />
    <Accordeon
      v-if="a.total !== null && !compact"
      :ouvert-par-defaut="seulDetail"
      class="phrase-acc"
      :titre="t('budget.arbitrer.bandeau.atterrissage')"
      :resume="`${k(a.total)} ${t('budget.arbitrer.unite')} · ${resteOuDepassement(a.ecart)}`"
      :ton="depasse ? 'alerte' : 'neutre'"
    >
      <template #icone>
        <IconeInfo
          class="info"
        />
      </template>
      <p
        class="phrase"
        :class="depasse ? 'alerte' : 'ok'"
        data-testid="bandeau-phrase"
      >
        <span aria-hidden="true">{{ depasse ? t('budget.symbole.alerte') : t('budget.arbitrer.bandeau.coche') }}</span>
        {{ depasse
          ? t('budget.arbitrer.bandeau.phrase_depasse', { total: k(a.total), ecart: ecartK(a.ecart), part: partSignee(a.ecartPart) })
          : t('budget.arbitrer.bandeau.phrase_dedans', { total: k(a.total), ecart: ecartK(a.ecart) }) }}
        <template v-if="depasse && parPortefeuille !== ''">
          {{ t('budget.arbitrer.bandeau.phrase_portefeuilles', { portefeuilles: parPortefeuille }) }}
        </template>
      </p>
    </Accordeon>
  </section>
</template>

<style scoped>
.bandeau { border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); overflow: hidden; }
.depasse { color: var(--grille-depasse); } .dedans { color: var(--grille-dedans); }
.phrase-acc { border: 0; border-top: 1px solid var(--bordure); border-radius: 0; }
.info { flex: none; color: var(--texte-secondaire); }
.phrase { margin: 0; display: flex; gap: 0.5rem; padding: 0.6rem 1.1rem; font-size: 0.86rem; }
.phrase.alerte { background: var(--bandeau-depasse-fond); }
.phrase.ok { background: var(--bandeau-dedans-fond); }
</style>
