<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauAnnuelle from '~/components/budget/campagne/BandeauAnnuelle.vue'
import Accordeon from '~/components/socle/Accordeon.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Bandeau d'une campagne (UX-E04-F17, RG-VAR-03) : base de travail (ou disponible), retenu (ou retenu + projeté), écart à la base (ou reste à affecter) et
 * atterrissage projeté de l'exercice, puis la phrase d'atterrissage. Lit `GET /budget/campagnes/:id/synthese` ; tout chiffre, toute part et la formule de la
 * base viennent du serveur. Chiffres compacts ; la phrase d'atterrissage est dans un accordéon fermé par défaut, avec une icône « i ».
 * L'annuelle (UX-E04-F21) montre quatre cases ventilées en CAPEX et OPEX (`BandeauAnnuelle`) ; seule une campagne de période garde les quatre cases ci-dessous.
 */
const props = defineProps<{ synthese: SyntheseCampagnePeriodeApi; portee: string; libelle: (code: string) => string }>()
const { t } = useI18n()
const { formaterK, ecartK, partSignee } = useFormatBudget()
const s = computed(() => props.synthese.synthese)
const b = computed(() => props.synthese.bandeau)
const a = computed(() => props.synthese.atterrissage)
const annuelle = computed(() => s.value.nature === 'annuelle')
const court = computed(() => t(`budget.periode_campagne.${s.value.periode}`))
const k = (v: number | null): string => (v === null ? '—' : formaterK(v))
/** V5 : sous-lignes CAPEX / OPEX de la base, du retenu et de l'écart de la période (montants arrondis par le serveur ; vides sans l'option de ventilation). */
type LigneNature = { nature: 'capex' | 'opex'; libelle: string; montant: string; rouge: boolean }
const v = computed(() => b.value.ventilationPeriode ?? null)
const lignesNature = (c: { capex: number | null; opex: number | null } | null): readonly LigneNature[] =>
  c === null || c.capex === null || c.opex === null ? [] : [
    { nature: 'capex', libelle: t('budget_ventile.nature.capex'), montant: formaterK(c.capex), rouge: false },
    { nature: 'opex', libelle: t('budget_ventile.nature.opex'), montant: formaterK(c.opex), rouge: false },
  ]
const lignesEcart = computed<readonly LigneNature[]>(() => {
  const e = v.value?.ecart
  if (e === undefined || e.capex === null || e.opex === null) return []
  return (['capex', 'opex'] as const).map((n) => {
    const l = n === 'capex' ? e.capex : e.opex
    return { nature: n, libelle: l?.etat === 'depasse' ? t(`budget_ventile.bandeau.${n}_depasse`) : t(`budget_ventile.nature.${n}`), montant: formaterK(l?.montant ?? 0), rouge: l?.etat === 'depasse' }
  })
})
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
      v-if="annuelle"
      :synthese="synthese"
    />
    <div
      v-else
      class="cartouche"
    >
      <div class="fort">
        <span class="k">{{ t('budget.arbitrer.bandeau.base', { periode: court }) }}</span>
        <p class="grand base">
          {{ k(s.base) }} <small>{{ t('budget.arbitrer.unite') }}</small>
        </p>
        <p class="petit">
          {{ t('budget.arbitrer.bandeau.mois', { n: b.mois, portee }) }}
          <template v-if="b.moisRestants !== null">
            <br>{{ t('budget.arbitrer.bandeau.formule', { passe: k(b.passe), mois: b.mois, restants: b.moisRestants }) }}
          </template>
        </p>
        <p
          v-for="l in lignesNature(v?.base ?? null)"
          :key="l.nature"
          class="nature"
          :class="{ depasse: l.rouge }"
          :data-testid="`periode-${l.nature}`"
        >
          <span>{{ l.libelle }}</span>
          <span class="montant">{{ l.montant }}</span>
        </p>
      </div>
      <div>
        <span class="k">{{ t('budget.arbitrer.bandeau.retenu', { periode: court }) }}</span>
        <p class="grand">
          {{ formaterK(s.retenu) }} <small>{{ t('budget.arbitrer.unite') }}</small>
        </p>
        <p class="petit">
          {{ t('budget.arbitrer.bandeau.detail_periode', { periode: court, n: b.initiatives ?? 0 }, b.initiatives ?? 0) }}
        </p>
        <p
          v-for="l in lignesNature(v?.retenu ?? null)"
          :key="l.nature"
          class="nature"
          :class="{ depasse: l.rouge }"
          :data-testid="`periode-${l.nature}`"
        >
          <span>{{ l.libelle }}</span>
          <span class="montant">{{ l.montant }}</span>
        </p>
      </div>
      <div>
        <span class="k">{{ t('budget.arbitrer.bandeau.ecart') }}</span>
        <p
          class="grand"
          :class="{ depasse: (s.ecart ?? 0) > 0 }"
        >
          {{ ecartK(s.ecart) }} <small>{{ t('budget.arbitrer.unite') }}</small>
        </p>
        <p class="petit">
          <Pill
            v-if="b.ecartPart !== null"
            :libelle="(s.ecart ?? 0) > 0 ? t('budget.arbitrer.bandeau.part_autorisee', { part: partSignee(b.ecartPart) }) : partSignee(b.ecartPart)"
            :couleur="(s.ecart ?? 0) > 0 ? 'attente' : 'conforme'"
          />
        </p>
        <p
          v-for="l in lignesEcart"
          :key="l.nature"
          class="nature"
          :class="{ depasse: l.rouge }"
          :data-testid="`periode-${l.nature}`"
        >
          <span>{{ l.libelle }}</span>
          <span class="montant">{{ l.montant }}</span>
        </p>
      </div>
      <div class="fort">
        <span class="k">{{ t('budget.arbitrer.bandeau.atterrissage') }}</span>
        <p
          class="grand"
          :class="depasse ? 'depasse' : 'dedans'"
        >
          {{ k(a.total) }} <small>{{ t('budget.arbitrer.unite') }}</small>
        </p>
        <p class="petit">
          {{ t('budget.arbitrer.bandeau.atterrissage_detail', { ecart: ecartK(a.ecart), disponible: k(a.disponible) }) }}
        </p>
      </div>
    </div>
    <Accordeon
      v-if="a.total !== null"
      class="phrase-acc"
      :titre="t('budget.arbitrer.bandeau.atterrissage')"
      :resume="`${k(a.total)} ${t('budget.arbitrer.unite')} · ${ecartK(a.ecart)}`"
      :ton="depasse ? 'alerte' : 'neutre'"
    >
      <template #icone>
        <svg
          class="info"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        ><circle
          cx="12"
          cy="12"
          r="9"
        /><path d="M12 11v5" /><path d="M12 8h.01" /></svg>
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
.cartouche { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 10.5rem), 1fr)); }
.cartouche > div { padding: 0.5rem 0.9rem; border-left: 1px solid var(--bordure); min-width: 0; }
.cartouche > div:first-child { border-left: 0; }
.cartouche > .fort { background: var(--surface-douce); }
.k { display: block; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.grand { margin: 0.05rem 0; font-size: 1.15rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.grand small { font-size: 0.8rem; font-weight: 500; color: var(--texte-secondaire); }
.base { color: var(--grille-base); }
.depasse { color: var(--grille-depasse); } .dedans { color: var(--grille-dedans); }
.nature { display: flex; justify-content: space-between; gap: 0.75rem; margin: 0.1rem 0 0; font-size: 0.8rem; color: var(--texte-secondaire); }
.nature.depasse { color: var(--graphe-alerte); }
.montant { font-variant-numeric: tabular-nums; }
.petit { margin: 0; font-size: 0.75rem; line-height: 1.3; color: var(--texte-secondaire); }
.phrase-acc { border: 0; border-top: 1px solid var(--bordure); border-radius: 0; }
.info { flex: none; color: var(--texte-secondaire); }
.phrase { margin: 0; display: flex; gap: 0.5rem; padding: 0.6rem 1.1rem; font-size: 0.86rem; }
.phrase.alerte { background: var(--bandeau-depasse-fond); }
.phrase.ok { background: var(--bandeau-dedans-fond); }
</style>
