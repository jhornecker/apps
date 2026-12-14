<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogueFusionnerIdees from '~/components/idees/DialogueFusionnerIdees.vue'
import TroisGestes, { type Geste } from '~/components/idees/TroisGestes.vue'
import { nomPersonne, type PersonnesIdees } from '~/utils/ideation'
import type { IdeePossible } from '~/utils/rapprochement-simule'

/** Deux idées côte à côte et trois gestes : « pas la même », « lier », « fusionner » (SIMULÉS : seul l'écran change). */
defineProps<{ a: IdeePossible; b: IdeePossible; points: readonly string[]; personnes: PersonnesIdees }>()
const emit = defineEmits<{ ferme: []; decide: [type: 'pas_la_meme' | 'liees' | 'fusion', gardee?: string] }>()
const { t } = useI18n()
const fusion = ref(false)
const POUCE = '👍'
const gestes = computed<readonly Geste[]>(() => [
  { cle: 'pas_la_meme', symbole: '✕', libelle: t('rapprochement.comparer.pas_la_meme'), aide: t('rapprochement.comparer.pas_la_meme_aide'), ton: 'refus' },
  { cle: 'liees', symbole: '🔗', libelle: t('rapprochement.comparer.lier'), aide: t('rapprochement.comparer.lier_aide'), ton: 'neutre' },
  { cle: 'fusion', symbole: '⊕', libelle: t('rapprochement.comparer.fusionner'), aide: t('rapprochement.comparer.fusionner_aide'), ton: 'accord' },
])
const choisir = (cle: string): void => {
  if (cle === 'fusion') fusion.value = true
  else emit('decide', cle as 'pas_la_meme' | 'liees')
}
</script>

<template>
  <DialogueFusionnerIdees
    v-if="fusion"
    :a="a"
    :b="b"
    @ferme="fusion = false"
    @fusionne="(gardee) => emit('decide', 'fusion', gardee)"
  />
  <Dialogue
    v-else
    :titre="t('rapprochement.comparer.titre')"
    variante="simple"
    largeur="large"
    @ferme="emit('ferme')"
  >
    <div class="paire">
      <article
        v-for="i in [a, b]"
        :key="i.id"
        class="idee"
      >
        <p class="ident">
          {{ i.id }} · {{ t('rapprochement.comparer.deposee_par', { nom: nomPersonne(personnes, i.demandeur) }) }}
        </p>
        <h3>{{ i.titre }}</h3>
        <p class="note">
          {{ POUCE }} {{ t('rapprochement.idee.soutiens', { n: i.votes }) }}
        </p>
      </article>
    </div>
    <p class="simule">
      {{ t('rapprochement.comparer.communs', { points: points.join(' · ') }) }} {{ t('rapprochement.simule') }}
    </p>
    <TroisGestes
      :gestes="gestes"
      @choisir="choisir"
    />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('rapprochement.comparer.fermer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.paire { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; margin-bottom: 0.8rem; }
.idee { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.ident { margin: 0; font-size: 0.8rem; color: var(--texte-secondaire); }
h3 { margin: 0.4rem 0; font-size: 1.05rem; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.simule { margin: 0 0 1rem; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
</style>
