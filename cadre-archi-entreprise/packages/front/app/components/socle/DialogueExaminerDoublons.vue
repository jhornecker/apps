<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import { useApiObjets } from '~/api/objets'
import EnjeuxGroupes from '~/components/idees/EnjeuxGroupes.vue'
import TroisGestes, { type Geste } from '~/components/idees/TroisGestes.vue'
import { useFormat } from '~/composables/useFormat'
import { useParametrage } from '~/composables/useParametrage'
import { useRapprochement } from '~/composables/useRapprochement'
import { lireCoutTotalDemande } from '~/utils/budget'
import type { FicheApi } from '~/utils/fiches/types'
import type { CoupleInitiatives } from '~/utils/rapprochement-simule'

/**
 * Popin « Examiner » de la liste des initiatives : une paire à la fois, trois choix (SIMULÉS, rien n'est écrit). « C'est la même » demande quelle initiative reste puis
 * quelle valeur garder pour le budget et la date : ils ne sont jamais additionnés. Les couples et leurs raisons sont des exemples de la maquette ; les cartes lisent les vraies fiches.
 */
type Carte = { id: string; titre: string; statut: string; portefeuille: string; sponsor: string; budget: number | null; applications: string[]; enjeux: string[]; date: string | null }
const props = defineProps<{ couples: readonly CoupleInitiatives[] }>()
const emit = defineEmits<{ ferme: [] }>()
const { t } = useI18n()
const { nombre, echeance } = useFormat()
const api = useApiObjets()
const apiBudget = useApiBudget()
const { charger: chargerParametrage, libelle: libellePortefeuille } = useParametrage()
const { decider } = useRapprochement()
/** Les couples à examiner à l'ouverture : la liste ne se raccourcit pas pendant l'examen. */
const file = ref<readonly CoupleInitiatives[]>(props.couples)
const position = ref(0)
const couple = computed(() => file.value[position.value])
const cartes = ref<Record<string, Carte>>({})
const texte = (v: unknown): string => (typeof v === 'string' ? v : '')
const lireCarte = async (id: string): Promise<Carte> => {
  const f: FicheApi = await api.lireFiche({ id })
  const o = f.objet
  // Le coût vient du budget (synthèse budgétaire), jamais de `valeur.cout`
  const budget = await lireCoutTotalDemande(apiBudget, id).catch(() => null)
  return {
    id, titre: o.titre, statut: o.statut, portefeuille: libellePortefeuille(texte(o['portefeuille'])), sponsor: texte(o['sponsor']),
    budget,
    applications: f.sortants.filter((s) => s.lien.type === 'touche').map((s) => s.cible?.titre ?? ''),
    enjeux: f.sortants.filter((s) => s.lien.type === 'sert').map((s) => s.cible?.id ?? ''),
    date: texte(o['dateSouhaitee']) || null,
  }
}
watch(couple, async (c) => {
  if (c === undefined) return
  await chargerParametrage()
  try {
    const [a, b] = await Promise.all([lireCarte(c.a), lireCarte(c.b)])
    cartes.value = { ...cartes.value, [a.id]: a, [b.id]: b }
  } catch {
    cartes.value = {}
  }
}, { immediate: true })
const carte = (id: string): Carte | undefined => cartes.value[id]
const dateTexte = (id: string): string => { const d = carte(id)?.date; return d === null || d === undefined ? t('rapprochement.initiatives.non_renseigne') : echeance(d) }
const NBSP = '\u00a0'
const kEuros = (n: number | null): string => (n === null ? t('rapprochement.initiatives.non_renseigne') : `${nombre(Math.round(n / 1000))}${NBSP}k€`)

const fusion = ref(false)
const garde = ref('')
const budget = ref('')
const date = ref('')
const gestes = computed<readonly Geste[]>(() => [
  { cle: 'pas_la_meme', symbole: '✕', libelle: t('rapprochement.initiatives.pas_la_meme'), aide: t('rapprochement.initiatives.pas_la_meme_aide'), ton: 'refus' },
  { cle: 'liees', symbole: '🔗', libelle: t('rapprochement.initiatives.liees'), aide: t('rapprochement.initiatives.liees_aide'), ton: 'neutre' },
  { cle: 'fusion', symbole: '⊕', libelle: t('rapprochement.initiatives.meme'), aide: t('rapprochement.initiatives.meme_aide'), ton: 'accord' },
])
const suivant = (): void => {
  fusion.value = false
  position.value += 1
}
const choisir = (cle: string): void => {
  const c = couple.value
  if (c === undefined) return
  if (cle === 'fusion') {
    fusion.value = true
    garde.value = c.a
    budget.value = c.a
    date.value = c.a
    return
  }
  decider(c.cle, { type: cle as 'pas_la_meme' | 'liees' })
  suivant()
}
const confirmer = (): void => {
  const c = couple.value
  if (c === undefined) return
  decider(c.cle, { type: 'fusion', gardee: garde.value })
  suivant()
}
const ids = (c: CoupleInitiatives): string[] => [c.a, c.b]
</script>

<template>
  <Dialogue
    :titre="t('rapprochement.initiatives.popin_titre')"
    variante="simple"
    largeur="large"
    @ferme="emit('ferme')"
  >
    <template v-if="couple">
      <p class="question">
        {{ t('rapprochement.initiatives.question') }}
        <Pill
          :libelle="t(`rapprochement.proximite.${couple.proximite}`)"
          :couleur="couple.proximite === 'tres' ? 'accent' : 'brouillon'"
        />
        <span class="position">{{ t('rapprochement.initiatives.position', { i: position + 1, n: file.length }) }}</span>
      </p>
      <div class="paire">
        <article
          v-for="id in ids(couple)"
          :key="id"
          class="init"
          :class="{ retenue: fusion && garde === id }"
        >
          <p class="ident">
            <IdLink
              :id="id"
              en-ligne
            /> <Pill
              v-if="carte(id)"
              type="initiative"
              :code="carte(id)?.statut ?? ''"
            />
          </p>
          <template v-if="carte(id)">
            <h3>{{ carte(id)?.titre }}</h3>
            <p class="note">
              {{ carte(id)?.portefeuille }} · {{ t('rapprochement.initiatives.sponsor', { sponsor: carte(id)?.sponsor ?? '' }) }}
            </p>
            <p class="note">
              {{ t('rapprochement.initiatives.budget', { montant: kEuros(carte(id)?.budget ?? null) }) }}
              · {{ t('rapprochement.initiatives.date', { date: dateTexte(id) }) }}
            </p>
            <p class="note">
              {{ t('rapprochement.initiatives.applications', { liste: carte(id)?.applications.join(', ') || t('rapprochement.initiatives.aucune') }) }}
            </p>
            <EnjeuxGroupes :ids="carte(id)?.enjeux ?? []" />
          </template>
        </article>
      </div>
      <p class="simule">
        {{ t('rapprochement.initiatives.proches_parce_que', { raisons: couple.raisons.join(' · ') }) }}
        {{ t('rapprochement.initiatives.aujourdhui') }} {{ t('rapprochement.simule') }}
      </p>
      <template v-if="!fusion">
        <TroisGestes
          :gestes="gestes"
          @choisir="choisir"
        />
        <p class="regle">
          {{ t('rapprochement.initiatives.regle') }}
        </p>
      </template>
      <div
        v-else
        class="fusion"
      >
        <fieldset>
          <legend>{{ t('rapprochement.initiatives.garder') }}</legend>
          <label
            v-for="id in ids(couple)"
            :key="id"
          >
            <input
              v-model="garde"
              type="radio"
              name="garde"
              :value="id"
            > {{ id }} · {{ carte(id)?.titre }}
          </label>
        </fieldset>
        <p class="note">
          {{ t('rapprochement.initiatives.choisir_valeurs') }}
        </p>
        <fieldset>
          <legend>{{ t('rapprochement.initiatives.valeur_budget') }}</legend>
          <label
            v-for="id in ids(couple)"
            :key="id"
          >
            <input
              v-model="budget"
              type="radio"
              name="budget"
              :value="id"
            > {{ t('rapprochement.initiatives.de', { valeur: kEuros(carte(id)?.budget ?? null), id }) }}
          </label>
        </fieldset>
        <fieldset>
          <legend>{{ t('rapprochement.initiatives.valeur_date') }}</legend>
          <label
            v-for="id in ids(couple)"
            :key="id"
          >
            <input
              v-model="date"
              type="radio"
              name="date"
              :value="id"
            > {{ t('rapprochement.initiatives.de', { valeur: dateTexte(id), id }) }}
          </label>
        </fieldset>
      </div>
    </template>
    <p
      v-else
      role="status"
    >
      {{ t('rapprochement.initiatives.termine') }}
    </p>
    <template #pied>
      <template v-if="couple && fusion">
        <button
          type="button"
          class="bouton"
          @click="fusion = false"
        >
          {{ t('rapprochement.initiatives.retour') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          @click="confirmer"
        >
          {{ t('rapprochement.initiatives.valider_fusion') }}
        </button>
      </template>
      <template v-else>
        <span
          v-if="couple"
          class="plus-tard"
        >{{ t('rapprochement.initiatives.plus_tard') }}</span>
        <button
          type="button"
          class="bouton"
          @click="emit('ferme')"
        >
          {{ t('rapprochement.initiatives.fermer') }}
        </button>
      </template>
    </template>
  </Dialogue>
</template>

<style scoped>
.question { display: flex; align-items: center; gap: 0.6rem; margin: 0 0 0.8rem; color: var(--texte-secondaire); }
.position { font-size: 0.85rem; }
.paire { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin-bottom: 0.8rem; }
.init { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.init.retenue { border: 2px solid var(--statut-conforme); }
.ident { margin: 0; font-size: 0.85rem; }
h3 { margin: 0.4rem 0; font-size: 1.05rem; }
.note { margin: 0.15rem 0 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.simule { margin: 0 0 1rem; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
.regle { margin: 1rem 0 0; padding: 0.7rem 0.9rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); font-size: 0.85rem; }
.fusion { display: grid; gap: 0.6rem; }
fieldset { display: grid; gap: 0.4rem; margin: 0; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
legend { font-weight: 600; font-size: 0.88rem; padding: 0 0.3rem; }
fieldset label { display: flex; gap: 0.5rem; align-items: center; }
.plus-tard { margin-right: auto; font-size: 0.8rem; color: var(--texte-secondaire); }
</style>
