<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { DepassementApi, VuePlanningBudgetApi } from '~/api/budget.types'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { trimestreAffiche } from '~/utils/planning-lots'

/**
 * « Je dépasse » (UX-E40, W8, maquette `je-depasse.html`) : un seul geste pour le porteur. Il dit ce qui dépasse (coût, délais, charge, périmètre ; plusieurs causes possibles),
 * Cadre déduit les conséquences (un retard coûte, un renfort coûte…), le porteur les voit avant d'envoyer (simulation, rien n'est écrit), puis Cadre applique en direct ou
 * envoie une demande au comité d'investissement selon les seuils du Paramétrage. Tout est calculé par le serveur.
 */
const props = defineProps<{ id: string; vue: VuePlanningBudgetApi }>()
const emit = defineEmits<{ ferme: []; fait: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterMontantK } = useFormatBudget()
const { envoi, erreur, executer } = useEnvoi({ generique: 'planning_lots.depasse.erreur' })

type Cause = 'cout' | 'delai' | 'charge' | 'perimetre'
const CAUSES: readonly Cause[] = ['cout', 'delai', 'charge', 'perimetre']
const lots = computed(() => props.vue.lots.filter((l) => l.statut !== 'abandonne'))
const choisies = ref<Cause[]>([])
const etape = ref(0)
const motif = ref('')
const coutParLot = ref<Record<string, string>>({})
const delaiLot = ref('')
const delaiTrim = ref(1)
const chargeLot = ref('')
const chargePers = ref('1')
const perim = ref({ description: '', cout: '', lot: '', nouvelleApplication: false, donneesSensibles: false })
const apercu = ref<DepassementApi | undefined>(undefined)
const resultat = ref<DepassementApi | undefined>(undefined)

const etapes = computed<readonly string[]>(() => ['quoi', ...CAUSES.filter((c) => choisies.value.includes(c)), 'motif', 'consequences'])
const courante = computed(() => etapes.value[etape.value] ?? 'quoi')
const premierLot = computed(() => lots.value[0]?.id ?? '')
const lotDe = (v: string): string => (v === '' ? premierLot.value : v)

const nombre = (v: string | undefined): number => {
  const n = Number((v ?? '').replace(',', '.').replace(/\s/g, ''))
  return Number.isFinite(n) ? n : 0
}
const corps = computed(() => ({
  id: props.id,
  motif: motif.value.trim(),
  ...(choisies.value.includes('cout') ? { ajustements: lots.value.flatMap((l) => (nombre(coutParLot.value[l.id]) === 0 ? [] : [{ lot: l.id, delta: Math.round(nombre(coutParLot.value[l.id]) * 1000) }])) } : {}),
  ...(choisies.value.includes('delai') ? { delais: [{ lot: lotDe(delaiLot.value), trimestres: delaiTrim.value }] } : {}),
  ...(choisies.value.includes('charge') ? { renforts: [{ lot: lotDe(chargeLot.value), personnes: Math.max(1, Math.round(nombre(chargePers.value))) }] } : {}),
  ...(choisies.value.includes('perimetre') ? { perimetre: {
    description: perim.value.description.trim(), cout: Math.round(nombre(perim.value.cout) * 1000), lot: lotDe(perim.value.lot),
    nouvelleApplication: perim.value.nouvelleApplication, donneesSensibles: perim.value.donneesSensibles,
  } } : {}),
}))
const valide = computed(() => {
  switch (courante.value) {
    case 'quoi': return choisies.value.length > 0
    case 'cout': return (corps.value.ajustements ?? []).length > 0
    case 'perimetre': return perim.value.description.trim() !== ''
    case 'motif': return motif.value.trim() !== ''
    default: return true
  }
})
const basculer = (c: Cause): void => {
  choisies.value = choisies.value.includes(c) ? choisies.value.filter((x) => x !== c) : [...choisies.value, c]
}
const simuler = async (): Promise<void> => {
  apercu.value = undefined
  await executer(async () => { apercu.value = await api.declarerDepassement({ ...corps.value, simuler: true }) })
}
const suivant = async (): Promise<void> => {
  etape.value += 1
  if (etapes.value[etape.value] === 'consequences') await simuler()
}
const precedent = (): void => { if (etape.value > 0) etape.value -= 1; apercu.value = undefined }
const envoyer = async (): Promise<void> => {
  const ok = await executer(async () => { resultat.value = await api.declarerDepassement(corps.value) })
  if (ok) emit('fait')
}
const signe = (n: number): string => `${n > 0 ? '+' : ''}${formaterMontantK(n)}`
const etpTotal = (c: DepassementApi['avant']['charge']): string => c.reduce((n, x) => n + x.etp, 0).toFixed(1)
const finDe = (e: DepassementApi['avant']): string => (e.periode === null ? '—' : trimestreAffiche(e.periode.fin))
const bloquant = computed(() => (apercu.value?.controle.bloquant == null ? '' : t(`planning_lots.depasse.bloquant_${apercu.value.controle.bloquant}`)))
const bloque = computed(() => apercu.value?.decision === 'comite' && apercu.value.demandeEnCours)
</script>

<template>
  <Dialogue
    :titre="t('planning_lots.depasse.titre')"
    variante="popup"
    largeur="large"
    croix
    @ferme="emit('ferme')"
  >
    <div
      v-if="resultat !== undefined"
      data-testid="depasse-resultat"
    >
      <p>
        <b>{{ resultat.decision === 'direct' ? t('planning_lots.depasse.fait_direct') : t('planning_lots.depasse.fait_comite', { demande: resultat.demande ?? '' }) }}</b>
      </p>
      <p class="note">
        {{ resultat.decision === 'direct' ? t('planning_lots.depasse.apres_direct') : t('planning_lots.depasse.apres_comite') }}
      </p>
      <p
        v-if="resultat.avisArchitecte"
        class="note"
      >
        {{ t('planning_lots.depasse.avis_architecte') }}
      </p>
    </div>
    <div
      v-else
      class="corps"
    >
      <ol
        class="etapes"
        :aria-label="t('planning_lots.depasse.etapes')"
      >
        <li
          v-for="(e, k) in etapes"
          :key="e"
          :aria-current="k === etape ? 'step' : undefined"
          :class="{ fait: k < etape }"
        >
          <b>{{ k < etape ? '✓' : k + 1 }}</b> {{ t(`planning_lots.depasse.etape_${e}`) }}
        </li>
      </ol>

      <template v-if="courante === 'quoi'">
        <p class="note">
          {{ t('planning_lots.depasse.intro', { accorde: vue.etat.retenu === null ? '—' : formaterMontantK(vue.etat.retenu) }) }}
        </p>
        <div class="choix">
          <button
            v-for="c in CAUSES"
            :key="c"
            type="button"
            class="cause"
            :aria-pressed="choisies.includes(c)"
            :data-testid="`depasse-cause-${c}`"
            @click="basculer(c)"
          >
            <b>{{ t(`planning_lots.depasse.cause_${c}`) }}</b>
            <span class="note">{{ t(`planning_lots.depasse.cause_${c}_aide`) }}</span>
          </button>
        </div>
      </template>

      <template v-else-if="courante === 'cout'">
        <p class="note">
          {{ t('planning_lots.depasse.cout_aide') }}
        </p>
        <div
          v-for="l in lots"
          :key="l.id"
          class="ligne"
        >
          <label :for="`dep-${l.id}`"><b>{{ l.titre }}</b> <span class="note">{{ formaterMontantK(l.total) }}</span></label>
          <span class="nombre">
            <input
              :id="`dep-${l.id}`"
              v-model="coutParLot[l.id]"
              inputmode="decimal"
              :placeholder="t('planning_lots.depasse.placeholder')"
              :data-testid="`depasse-lot-${l.id}`"
            >
            {{ t('planning_lots.depasse.unite') }}
          </span>
        </div>
      </template>

      <template v-else-if="courante === 'delai'">
        <label class="champ">
          <span class="k">{{ t('planning_lots.depasse.delai_lot') }}</span>
          <select
            v-model="delaiLot"
            data-testid="depasse-delai-lot"
          >
            <option
              v-for="l in lots"
              :key="l.id"
              :value="l.id"
            >{{ l.titre }}</option>
          </select>
        </label>
        <div class="champ">
          <span class="k">{{ t('planning_lots.depasse.delai_de_combien') }}</span>
          <div class="puces">
            <button
              v-for="n in [1, 2, 3]"
              :key="n"
              type="button"
              class="puce"
              :aria-pressed="delaiTrim === n"
              :data-testid="`depasse-delai-${n}`"
              @click="delaiTrim = n"
            >
              {{ t('planning_lots.depasse.trimestres', { n }, n) }}
            </button>
          </div>
        </div>
        <p class="note">
          {{ t('planning_lots.depasse.delai_aide') }}
        </p>
      </template>

      <template v-else-if="courante === 'charge'">
        <label class="champ">
          <span class="k">{{ t('planning_lots.depasse.charge_lot') }}</span>
          <select
            v-model="chargeLot"
            data-testid="depasse-charge-lot"
          >
            <option
              v-for="l in lots"
              :key="l.id"
              :value="l.id"
            >{{ l.titre }}</option>
          </select>
        </label>
        <label class="champ">
          <span class="k">{{ t('planning_lots.depasse.charge_pers') }}</span>
          <span class="nombre"><input
            v-model="chargePers"
            inputmode="numeric"
            data-testid="depasse-charge-pers"
          > {{ t('planning_lots.depasse.personnes') }}</span>
        </label>
        <p class="note">
          {{ t('planning_lots.depasse.charge_aide') }}
        </p>
      </template>

      <template v-else-if="courante === 'perimetre'">
        <label class="champ">
          <span class="k">{{ t('planning_lots.depasse.perim_quoi') }}</span>
          <textarea
            v-model="perim.description"
            maxlength="2000"
            data-testid="depasse-perim-desc"
          />
        </label>
        <div class="deux">
          <label class="champ">
            <span class="k">{{ t('planning_lots.depasse.perim_cout') }}</span>
            <span class="nombre"><input
              v-model="perim.cout"
              inputmode="decimal"
              data-testid="depasse-perim-cout"
            > {{ t('planning_lots.depasse.unite') }}</span>
          </label>
          <label class="champ">
            <span class="k">{{ t('planning_lots.depasse.perim_lot') }}</span>
            <select v-model="perim.lot">
              <option
                v-for="l in lots"
                :key="l.id"
                :value="l.id"
              >{{ l.titre }}</option>
            </select>
          </label>
        </div>
        <div class="puces">
          <button
            type="button"
            class="puce"
            :aria-pressed="perim.nouvelleApplication"
            data-testid="depasse-perim-app"
            @click="perim.nouvelleApplication = !perim.nouvelleApplication"
          >
            {{ t('planning_lots.depasse.perim_app') }}
          </button>
          <button
            type="button"
            class="puce"
            :aria-pressed="perim.donneesSensibles"
            data-testid="depasse-perim-sensibles"
            @click="perim.donneesSensibles = !perim.donneesSensibles"
          >
            {{ t('planning_lots.depasse.perim_sensibles') }}
          </button>
        </div>
      </template>

      <template v-else-if="courante === 'motif'">
        <label class="champ">
          <span class="k">{{ t('planning_lots.depasse.motif') }}</span>
          <textarea
            v-model="motif"
            maxlength="2000"
            data-testid="depasse-motif"
          />
        </label>
      </template>

      <template v-else>
        <div
          v-if="apercu !== undefined"
          class="apercu"
          data-testid="depasse-apercu"
        >
          <p class="note">
            {{ t('planning_lots.depasse.deduit_aide') }}
          </p>
          <div class="conseq">
            <span />
            <span class="k">{{ t('planning_lots.depasse.avant') }}</span>
            <span class="k">{{ t('planning_lots.depasse.apres') }}</span>
            <span class="t">{{ t('planning_lots.depasse.build') }}</span>
            <span>{{ formaterMontantK(apercu.avant.build.total) }}</span>
            <span><b>{{ formaterMontantK(apercu.apres.build.total) }}</b></span>
            <span class="t">{{ t('planning_lots.depasse.demande') }}</span>
            <span>{{ formaterMontantK(apercu.avant.demande) }}</span>
            <span><b>{{ formaterMontantK(apercu.apres.demande) }}</b></span>
            <span class="t">{{ t('planning_lots.depasse.fin') }}</span>
            <span>{{ finDe(apercu.avant) }}</span>
            <span><b>{{ finDe(apercu.apres) }}</b></span>
            <span class="t">{{ t('planning_lots.depasse.charge') }}</span>
            <span>{{ etpTotal(apercu.avant.charge) }}</span>
            <span><b>{{ etpTotal(apercu.apres.charge) }}</b></span>
          </div>
          <ul
            v-if="apercu.deduit.length > 0"
            class="deduit"
            data-testid="depasse-deduit"
          >
            <li
              v-for="d in apercu.deduit"
              :key="`${d.cause}-${d.lot}`"
            >
              {{ t(`planning_lots.depasse.deduit_${d.cause}`, { lot: d.lot.slice(d.lot.lastIndexOf('-') + 1), montant: formaterMontantK(d.montant) }) }}
            </li>
          </ul>
          <div
            class="route"
            :class="{ comite: apercu.decision === 'comite' }"
            data-testid="depasse-route"
          >
            <b>{{ apercu.decision === 'direct' ? t('planning_lots.depasse.route_direct') : t('planning_lots.depasse.route_comite') }}</b>
            <span class="note">
              {{ t('planning_lots.depasse.ecart', { ecart: signe(apercu.controle.ecart), accorde: formaterMontantK(apercu.accorde) }) }}
              <template v-if="apercu.decision === 'comite'"> {{ bloquant }}</template>
            </span>
          </div>
          <p
            v-if="apercu.avisArchitecte"
            class="note"
            data-testid="depasse-avis"
          >
            {{ t('planning_lots.depasse.avis_architecte') }}
          </p>
        </div>
        <p
          v-if="bloque"
          class="erreur"
          role="alert"
          data-testid="depasse-en-cours"
        >
          {{ t('planning_lots.depasse.en_cours') }}
        </p>
      </template>

      <p
        v-if="erreur !== ''"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
    </div>
    <template #pied>
      <button
        type="button"
        class="btn"
        @click="emit('ferme')"
      >
        {{ resultat === undefined ? t('action.annuler') : t('planning_lots.depasse.fermer') }}
      </button>
      <button
        v-if="resultat === undefined && etape > 0"
        type="button"
        class="btn"
        @click="precedent"
      >
        {{ t('planning_lots.depasse.precedent') }}
      </button>
      <button
        v-if="resultat === undefined && courante !== 'consequences'"
        type="button"
        class="btn primaire"
        data-testid="depasse-suivant"
        :disabled="!valide || envoi"
        @click="suivant"
      >
        {{ t('planning_lots.depasse.continuer') }}
      </button>
      <button
        v-else-if="resultat === undefined"
        type="button"
        class="btn primaire"
        data-testid="depasse-envoyer"
        :disabled="envoi || apercu === undefined || bloque"
        @click="envoyer"
      >
        {{ apercu?.decision === 'comite' ? t('planning_lots.depasse.envoyer_comite') : t('planning_lots.depasse.envoyer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.corps { display: grid; gap: 0.75rem; }
.note { color: var(--texte-secondaire); font-size: 0.85rem; }
.etapes { display: flex; flex-wrap: wrap; gap: 0.35rem 1rem; list-style: none; margin: 0; padding: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.etapes li[aria-current='step'] { color: var(--texte); font-weight: 600; }
.choix { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
.cause { display: grid; gap: 0.2rem; text-align: left; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); font: inherit; cursor: pointer; }
.cause[aria-pressed='true'] { border-color: var(--couleur-accent); background: var(--surface-douce); }
.ligne { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.champ { display: grid; gap: 0.25rem; }
.deux { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
.nombre { display: inline-flex; align-items: center; gap: 0.35rem; white-space: nowrap; }
.nombre input { width: 6.5rem; text-align: right; }
.puces { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.puce { padding: 0.35rem 0.8rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface); font: inherit; cursor: pointer; }
.puce[aria-pressed='true'] { border-color: var(--couleur-accent); background: var(--surface-douce); font-weight: 600; }
textarea { min-height: 4.5rem; }
.k { font-size: 0.8rem; color: var(--texte-secondaire); }
.conseq { display: grid; grid-template-columns: 1fr auto auto; gap: 0.3rem 1rem; align-items: baseline; }
.t { font-weight: 600; }
.deduit { margin: 0.5rem 0 0; padding-left: 1.2rem; font-size: 0.85rem; font-style: italic; color: var(--texte-secondaire); }
.route { display: grid; gap: 0.15rem; margin-top: 0.6rem; padding: 0.6rem 0.8rem; border-left: 3px solid var(--statut-conforme); background: var(--surface-douce); border-radius: var(--rayon); }
.route.comite { border-left-color: var(--statut-attente); }
.erreur { color: var(--texte-ecart); margin: 0; }
@media (max-width: 40rem) { .choix, .deux { grid-template-columns: minmax(0, 1fr); } .ligne { flex-wrap: wrap; } }
</style>
