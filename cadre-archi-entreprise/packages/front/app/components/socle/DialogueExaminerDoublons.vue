<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TroisGestes, { type Geste } from '~/components/idees/TroisGestes.vue'
import { useRapprochement } from '~/composables/useRapprochement'
import type { CoupleInitiatives } from '~/utils/rapprochement-simule'

/**
 * Popin « Examiner » de la liste des initiatives : une paire à la fois, trois choix (SIMULÉS, rien n'est écrit). « C'est la même » demande d'abord quelle initiative reste.
 * Les couples sont des exemples fixes de la maquette (utils/rapprochement-simule.ts).
 */
export type InitiativeResumee = { id: string; titre: string; statut: string; portefeuille: string; sponsor: string }
const props = defineProps<{ couples: readonly CoupleInitiatives[]; initiatives: Readonly<Record<string, InitiativeResumee>> }>()
const emit = defineEmits<{ ferme: [] }>()
const { t } = useI18n()
const { decider } = useRapprochement()
/** Les couples à examiner à l'ouverture : la liste ne se raccourcit pas pendant l'examen. */
const file = ref<readonly CoupleInitiatives[]>(props.couples)
const position = ref(0)
const couple = computed(() => file.value[position.value])
const garde = ref<string | null>(null)
const fusion = ref(false)
const gestes = computed<readonly Geste[]>(() => [
  { cle: 'pas_la_meme', symbole: '✕', libelle: t('rapprochement.initiatives.pas_la_meme'), aide: t('rapprochement.initiatives.pas_la_meme_aide'), ton: 'refus' },
  { cle: 'liees', symbole: '🔗', libelle: t('rapprochement.initiatives.liees'), aide: t('rapprochement.initiatives.liees_aide'), ton: 'neutre' },
  { cle: 'fusion', symbole: '⊕', libelle: t('rapprochement.initiatives.meme'), aide: t('rapprochement.initiatives.meme_aide'), ton: 'accord' },
])
const suivant = (): void => {
  fusion.value = false
  garde.value = null
  position.value += 1
}
const choisir = (cle: string): void => {
  const c = couple.value
  if (c === undefined) return
  if (cle === 'fusion') {
    fusion.value = true
    garde.value = c.a
    return
  }
  decider(c.cle, { type: cle as 'pas_la_meme' | 'liees' })
  suivant()
}
const confirmer = (): void => {
  const c = couple.value
  if (c === undefined || garde.value === null) return
  decider(c.cle, { type: 'fusion', gardee: garde.value })
  suivant()
}
const carte = (id: string): InitiativeResumee => props.initiatives[id] ?? { id, titre: id, statut: '', portefeuille: '', sponsor: '' }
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
          :couleur="couple.proximite === 'tres' ? 'attente' : 'brouillon'"
        />
        <span class="position">{{ t('rapprochement.initiatives.position', { i: position + 1, n: file.length }) }}</span>
      </p>
      <div class="paire">
        <article
          v-for="id in [couple.a, couple.b]"
          :key="id"
          class="init"
          :class="{ retenue: fusion && garde === id }"
        >
          <p class="ident">
            <IdLink
              :id="id"
              en-ligne
            /> <Pill
              v-if="carte(id).statut"
              type="initiative"
              :code="carte(id).statut"
            />
          </p>
          <h3>{{ carte(id).titre }}</h3>
          <p class="note">
            {{ carte(id).portefeuille }}<template v-if="carte(id).sponsor">
              · {{ t('rapprochement.initiatives.sponsor', { sponsor: carte(id).sponsor }) }}
            </template>
          </p>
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
      <fieldset
        v-else
        class="garder"
      >
        <legend>{{ t('rapprochement.initiatives.garder') }}</legend>
        <label
          v-for="id in [couple.a, couple.b]"
          :key="id"
        >
          <input
            v-model="garde"
            type="radio"
            name="garde"
            :value="id"
          > {{ id }} · {{ carte(id).titre }}
        </label>
      </fieldset>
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
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.simule { margin: 0 0 1rem; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
.regle { margin: 1rem 0 0; padding: 0.7rem 0.9rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); font-size: 0.85rem; }
.garder { display: grid; gap: 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.garder label { display: flex; gap: 0.5rem; align-items: center; }
.plus-tard { margin-right: auto; font-size: 0.8rem; color: var(--texte-secondaire); }
</style>
