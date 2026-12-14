<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiIdees } from '~/api/idees'
import { useApiRapprochement } from '~/api/rapprochement'
import type { IdeeBase, Proximite, SortieFusionIdees } from '~/api/rapprochement.types'
import DialogueFusionnerIdees, { type IdeeComparee } from '~/components/idees/DialogueFusionnerIdees.vue'
import EnjeuxGroupes from '~/components/idees/EnjeuxGroupes.vue'
import TexteSurligne from '~/components/idees/TexteSurligne.vue'
import TroisGestes, { type Geste } from '~/components/idees/TroisGestes.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { nomPersonne, type FicheIdee, type PersonnesIdees } from '~/utils/ideation'

/**
 * Deux idées côte à côte (description, enjeux, soutiens, commentaires) et les gestes que le serveur annonce : « pas la même » et « lier » (commandes `separerIdees`, `lierIdees`),
 * « fusionner » seulement si `peutFusionner`. Une fois la commande réussie, `decide` est annoncé et l'appelant relit le rapprochement.
 */
const props = defineProps<{
  a: IdeeBase; b: IdeeBase; mots: readonly string[]; enjeuxCommuns: readonly string[]; personnes: PersonnesIdees; proximite: Proximite; position: number; total: number; peutFusionner: boolean
}>()
const emit = defineEmits<{ ferme: []; decide: [type: 'distinctes' | 'liees' | 'fusionnees', fusion?: SortieFusionIdees] }>()
const { t } = useI18n()
const api = useApiIdees()
const apiRapprochement = useApiRapprochement()
const { envoi, erreur, executer } = useEnvoi()
const fiches = ref<FicheIdee[]>([])
const chargement = ref(true)
onMounted(async () => {
  try {
    fiches.value = await Promise.all([api.lireFicheIdee({ id: props.a.id }), api.lireFicheIdee({ id: props.b.id })])
  } catch {
    fiches.value = []
  } finally {
    chargement.value = false
  }
})
const comparees = computed<IdeeComparee[]>(() => [props.a, props.b].map((base, i) => {
  const f = fiches.value[i]
  return { ...base, corps: f?.idee.corps ?? '', enjeuxIds: f?.idee.enjeux.map((e) => e.id) ?? [], commentaires: f?.idee.commentaires.length ?? 0, portefeuille: f?.idee.portefeuilleLibelle ?? null, demandeurNom: nomPersonne(props.personnes, base.demandeur) }
}))
/** Portefeuille que les deux fiches affichent : un rappel d'affichage, la proximité vient du serveur. */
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
  ...(props.peutFusionner ? [{ cle: 'fusion', symbole: '⊕', libelle: t('rapprochement.comparer.fusionner'), aide: t('rapprochement.comparer.fusionner_aide'), ton: 'accord' } as const] : []),
])
const choisir = async (cle: string): Promise<void> => {
  if (cle === 'fusion') {
    fusion.value = true
    return
  }
  const separer = cle === 'pas_la_meme'
  const entree = { a: props.a.id, b: props.b.id }
  if (await executer(() => (separer ? apiRapprochement.separerIdees(entree) : apiRapprochement.lierIdees(entree)))) emit('decide', separer ? 'distinctes' : 'liees')
}
</script>

<template>
  <DialogueFusionnerIdees
    v-if="fusion"
    :idees="comparees"
    @ferme="fusion = false"
    @fusionne="(sortie) => emit('decide', 'fusionnees', sortie)"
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
    <p class="communs">
      {{ t('rapprochement.comparer.communs', { points }) }}
    </p>
    <TroisGestes
      :gestes="gestes"
      :occupe="envoi || chargement"
      @choisir="choisir"
    />
    <MessageErreur :message="erreur" />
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
.communs { margin: 0 0 1rem; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
</style>
