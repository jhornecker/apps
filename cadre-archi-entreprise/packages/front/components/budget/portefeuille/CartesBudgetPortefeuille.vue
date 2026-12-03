<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import { budgetDe, largeurJauge, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { formaterMontant, pourcentEntier } from '~/utils/budget'

/**
 * Cartes du budget d'un portefeuille (maquette 22) : capex et opex avec leur jauge et leur dépassement, revex « non réparti » (coût de
 * structure global, jamais par portefeuille), enveloppe de squads (extension Capacité). Sans enveloppe : montant seul, ni jauge ni
 * dépassement. Le dépassement se lit ligne par ligne : une marge d'opex ne compense pas un capex dépassé.
 */
const props = defineProps<{ budget: BudgetRoadmapApi; portefeuille: string }>()
const { t, n } = useI18n()
const p = computed(() => budgetDe(props.budget, props.portefeuille))
const m = (v: number): string => formaterMontant(v, props.budget.devise)

type Jauge = { cle: 'capex' | 'opex'; titre: string; valeur: string; enveloppe: string | null; largeur: number; depasse: boolean; note: string | null }
const jauge = (cle: 'capex' | 'opex'): Jauge | null => {
  const b = p.value
  if (b === undefined) return null
  const montant = b[cle]
  const env = cle === 'capex' ? b.enveloppeCapex : b.enveloppeOpex
  const part = cle === 'capex' ? b.partCapex : b.partOpex
  const ecart = cle === 'capex' ? b.ecartCapex : b.ecartOpex
  const depasse = cle === 'capex' ? b.depasseCapex : b.depasseOpex
  let note: string | null = null
  if (env !== null && part !== null && ecart !== null) note = depasse ? t('budget.portefeuille_budget.cartes.depasse', { pourcent: pourcentEntier(part), montant: m(ecart) }) : t('budget.portefeuille_budget.cartes.reste', { pourcent: pourcentEntier(part), montant: m(-ecart) })
  return { cle, titre: t(`budget.portefeuille_budget.cartes.${cle}`), valeur: m(montant), enveloppe: env === null ? null : m(env), largeur: largeurJauge(part), depasse, note }
}
const jauges = computed(() => [jauge('capex'), jauge('opex')].filter((j): j is Jauge => j !== null))
const revex = computed(() => props.budget.global.revex)
</script>

<template>
  <div
    v-if="p"
    class="cartes"
    data-testid="cartes-budget"
  >
    <Carte
      v-for="j in jauges"
      :key="j.cle"
      class="carte-budget"
      :data-carte="j.cle"
    >
      <h3>{{ j.titre }}</h3>
      <p class="valeur">
        {{ j.valeur }}
        <span
          v-if="j.enveloppe"
          class="sur"
        >{{ t('budget.portefeuille_budget.cartes.sur', { montant: j.enveloppe }) }}</span>
      </p>
      <template v-if="j.enveloppe">
        <div
          class="jauge"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="j.largeur"
          :aria-label="j.titre"
        >
          <i
            :class="{ depasse: j.depasse }"
            :style="{ width: `${String(j.largeur)}%` }"
          />
        </div>
        <p
          class="note"
          :class="j.depasse ? 'depasse' : 'ok'"
        >
          {{ j.note }}
        </p>
      </template>
      <p
        v-else
        class="note"
      >
        {{ t('budget.portefeuille_budget.cartes.sans_enveloppe') }}
      </p>
    </Carte>
    <Carte
      class="carte-budget"
      data-carte="revex"
    >
      <h3>{{ t('budget.portefeuille_budget.cartes.revex') }}</h3>
      <p class="valeur">
        {{ t('budget.portefeuille_budget.cartes.revex_valeur') }}
      </p>
      <p class="note">
        {{ revex === null ? t('budget.portefeuille_budget.cartes.revex_note_absent') : t('budget.portefeuille_budget.cartes.revex_note', { montant: m(revex) }) }}
      </p>
    </Carte>
    <Carte
      v-if="p.squads"
      class="carte-budget squads"
      data-carte="squads"
    >
      <h3>{{ t('budget.portefeuille_budget.squads.titre') }}</h3>
      <p class="valeur">
        {{ t('budget.portefeuille_budget.squads.valeur', { nombre: p.squads.nombre, dev: n(p.squads.dev) }) }}
      </p>
      <p class="note">
        {{ t('budget.portefeuille_budget.squads.note') }}
      </p>
    </Carte>
  </div>
</template>

<style scoped>
.cartes { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.9rem; }
.carte-budget h3 { margin: 0 0 0.3rem; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--texte-secondaire); }
.valeur { margin: 0; font-size: 1.4rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.sur { font-size: 0.9rem; font-weight: 400; color: var(--texte-secondaire); }
.jauge { position: relative; height: 0.8rem; margin: 0.4rem 0; overflow: hidden; border-radius: 999px; background: var(--bordure); }
.jauge i { position: absolute; inset: 0 auto 0 0; border-radius: 999px; background: var(--couleur-accent); }
.jauge i.depasse { background: var(--statut-ecart); }
.note { margin: 0.4rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.note.depasse { margin: 0; color: var(--statut-ecart); }
.note.ok { margin: 0; color: var(--statut-conforme); }
</style>
