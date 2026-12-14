<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import DialogueFusionnerIdees, { type IdeeComparee } from '~/components/idees/DialogueFusionnerIdees.vue'
import EnjeuxGroupes from '~/components/idees/EnjeuxGroupes.vue'
import TexteSurligne from '~/components/idees/TexteSurligne.vue'
import TroisGestes, { type Geste } from '~/components/idees/TroisGestes.vue'
import { nomPersonne, type FicheIdee, type PersonnesIdees } from '~/utils/ideation'
import type { IdeePossible, Proximite } from '~/utils/rapprochement-simule'

/** Deux idées côte à côte (description, enjeux, soutiens, commentaires) et trois gestes : « pas la même », « lier », « fusionner » (SIMULÉS : seul l'écran change). */
const props = defineProps<{ a: IdeePossible; b: IdeePossible; mots: readonly string[]; enjeuxCommuns: readonly string[]; personnes: PersonnesIdees; proximite: Proximite; position: number; total: number }>()
const emit = defineEmits<{ ferme: []; decide: [type: 'pas_la_meme' | 'liees' | 'fusion', gardee?: string] }>()
const { t } = useI18n()
const api = useApiIdees()
const fiches = ref<FicheIdee[]>([])
onMounted(async () => {
  try {
    fiches.value = await Promise.all([api.lireFicheIdee({ id: props.a.id }), api.lireFicheIdee({ id: props.b.id })])
  } catch {
    fiches.value = []
  }
})
const comparees = computed<IdeeComparee[]>(() => [props.a, props.b].map((base, i) => {
  const f = fiches.value[i]
  return { ...base, corps: f?.idee.corps ?? '', enjeuxIds: f?.idee.enjeux.map((e) => e.id) ?? [], commentaires: f?.idee.commentaires.length ?? 0, portefeuille: f?.idee.portefeuilleLibelle ?? null, demandeurNom: nomPersonne(props.personnes, base.demandeur) }
}))
const portefeuilleCommun = computed(() => {
  const [x, y] = comparees.value
  return x?.portefeuille !== null && x?.portefeuille === y?.portefeuille ? x?.portefeuille ?? null : null
})
const points = computed(() => [
  ...(props.mots.length > 0 ? [t('rapprochement.comparer.points_mots', { mots: props.mots.map((m) => `« ${m} »`).join(', ') })] : []),
  ...(props.enjeuxCommuns.length > 0 ? [t('rapprochement.depot.meme_enjeu')] : []),
  ...(portefeuilleCommun.value === null ? [] : [t('rapprochement.comparer.meme_portefeuille', { portefeuille: portefeuilleCommun.value })]),
].join(' · '))
const fusion = ref(false)
const POUCE = '👍'
const BULLE = '💬'
const ECHANGE = '⇄'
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
    :idees="comparees"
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
    <p class="niveau">
      <Pill
        :libelle="t(`rapprochement.proximite.${proximite}`)"
        :couleur="proximite === 'tres' ? 'accent' : 'brouillon'"
      />
      <span>{{ t('rapprochement.comparer.position', { i: position, n: total }) }}</span>
    </p>
    <div class="paire">
      <article
        v-for="i in comparees"
        :key="i.id"
        class="idee"
      >
        <p class="ident">
          {{ i.id }} · {{ t('rapprochement.comparer.deposee_par', { nom: i.demandeurNom }) }}
        </p>
        <h3>
          <TexteSurligne
            :texte="i.titre"
            :mots="mots"
          />
        </h3>
        <p
          v-if="i.corps"
          class="corps"
        >
          {{ i.corps }}
        </p>
        <EnjeuxGroupes :ids="i.enjeuxIds" />
        <p class="note">
          {{ POUCE }} {{ t('rapprochement.idee.soutiens', { n: i.votes }) }} · {{ BULLE }} {{ t('rapprochement.comparer.commentaires', { n: i.commentaires }, i.commentaires) }}
        </p>
      </article>
      <span
        class="echange"
        aria-hidden="true"
      >{{ ECHANGE }}</span>
    </div>
    <p class="simule">
      {{ t('rapprochement.comparer.communs', { points }) }}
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
.paire { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.4rem; margin-bottom: 0.8rem; }
.echange { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: 1.4rem; background: var(--surface); padding: 0 0.2rem; }
.idee { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.ident { margin: 0; font-size: 0.8rem; color: var(--texte-secondaire); }
h3 { margin: 0.4rem 0; font-size: 1.05rem; }
.corps { margin: 0 0 0.5rem; font-size: 0.88rem; }
.niveau { display: flex; align-items: center; gap: 0.6rem; margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.85rem; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.simule { margin: 0 0 1rem; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
</style>
