<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRapprochement } from '~/api/rapprochement'
import type { CoupleDoublon, SortieFusionInitiatives } from '~/api/rapprochement.types'
import TroisGestes, { type Geste } from '~/components/idees/TroisGestes.vue'
import CarteDoublonInitiative from '~/components/socle/CarteDoublonInitiative.vue'
import ChoixFusionInitiatives from '~/components/socle/ChoixFusionInitiatives.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useCartesInitiatives } from '~/composables/useCartesInitiatives'
import { useEnvoi } from '~/composables/useEnvoi'
import { useRaisonsDoublons } from '~/composables/useRaisonsDoublons'

/**
 * Popin « Examiner » de la liste des initiatives : un couple à la fois (le premier de ceux que le serveur propose), trois choix qui sont de vraies commandes (`separerInitiatives`,
 * `lierInitiatives`, `fusionnerInitiatives`). « C'est la même » demande quelle initiative reste puis quelle valeur garder pour le budget et la date : ils ne sont jamais additionnés.
 * « Plus tard » (fermer) n'écrit rien. Après chaque décision, l'appelant relit les couples (`decide`) ; la fusion montre ce que le serveur n'a pas repris.
 */
const props = defineProps<{ couples: readonly CoupleDoublon[]; libelles: Readonly<Record<string, string>> }>()
const emit = defineEmits<{ ferme: []; decide: [type: 'distinctes' | 'liees' | 'fusionnees'] }>()
const { t } = useI18n()
const api = useApiRapprochement()
const { envoi, erreur, executer } = useEnvoi()
const { cartes, charger } = useCartesInitiatives()
const raisons = useRaisonsDoublons()
const couple = computed(() => props.couples[0])
const ids = computed(() => (couple.value === undefined ? [] : [couple.value.a, couple.value.b]))
/** Couples déjà décidés pendant cette ouverture : « 2 / 3 » reste juste quand la liste se raccourcit. */
const faits = ref(0)
const fusion = ref(false)
const garde = ref('')
const budget = ref('')
const date = ref('')
const compteRendu = ref<SortieFusionInitiatives | null>(null)
watch(couple, (c) => {
  fusion.value = false
  if (c !== undefined) void charger([c.a, c.b])
}, { immediate: true })
const gestes = computed<readonly Geste[]>(() => [
  { cle: 'pas_la_meme', symbole: '✕', libelle: t('rapprochement.initiatives.pas_la_meme'), aide: t('rapprochement.initiatives.pas_la_meme_aide'), ton: 'refus' },
  { cle: 'liees', symbole: '🔗', libelle: t('rapprochement.initiatives.liees'), aide: t('rapprochement.initiatives.liees_aide'), ton: 'neutre' },
  { cle: 'fusion', symbole: '⊕', libelle: t('rapprochement.initiatives.meme'), aide: t('rapprochement.initiatives.meme_aide'), ton: 'accord' },
])
const decide = (type: 'distinctes' | 'liees' | 'fusionnees'): void => {
  faits.value += 1
  emit('decide', type)
}
const choisir = async (cle: string): Promise<void> => {
  const c = couple.value
  if (c === undefined) return
  if (cle === 'fusion') {
    fusion.value = true
    garde.value = budget.value = date.value = c.a
    return
  }
  const separer = cle === 'pas_la_meme'
  const entree = { a: c.a, b: c.b }
  if (await executer(() => (separer ? api.separerInitiatives(entree) : api.lierInitiatives(entree)))) decide(separer ? 'distinctes' : 'liees')
}
const confirmer = async (): Promise<void> => {
  const c = couple.value
  if (c === undefined) return
  const gardee = garde.value
  const absorbee = gardee === c.a ? c.b : c.a
  const origine = (id: string): 'gardee' | 'absorbee' => (id === gardee ? 'gardee' : 'absorbee')
  let sortie: SortieFusionInitiatives | undefined
  if (!(await executer(async () => { sortie = await api.fusionnerInitiatives({ gardee, absorbee, budgetDe: origine(budget.value), datesDe: origine(date.value) }) })) || sortie === undefined) return
  const reste = sortie.lotsNonRepris.length > 0 || sortie.dependancesVersAbsorbee.length > 0
  compteRendu.value = reste ? sortie : null
  decide('fusionnees')
}
</script>

<template>
  <Dialogue
    :titre="t('rapprochement.initiatives.popin_titre')"
    variante="simple"
    largeur="large"
    @ferme="emit('ferme')"
  >
    <div
      v-if="compteRendu"
      class="compte-rendu"
      role="status"
    >
      <p><strong>{{ t('rapprochement.initiatives.fait', { id: compteRendu.gardee }) }}</strong></p>
      <template v-if="compteRendu.lotsNonRepris.length > 0">
        <p>{{ t('rapprochement.initiatives.lots_non_repris', { id: compteRendu.absorbee }) }}</p>
        <ul>
          <li
            v-for="l in compteRendu.lotsNonRepris"
            :key="l.id"
          >
            {{ l.id }} · {{ l.titre }}
          </li>
        </ul>
      </template>
      <template v-if="compteRendu.dependancesVersAbsorbee.length > 0">
        <p>{{ t('rapprochement.initiatives.dependances') }}</p>
        <ul>
          <li
            v-for="d in compteRendu.dependancesVersAbsorbee"
            :key="`${d.source}-${d.cible}`"
          >
            {{ t('rapprochement.initiatives.dependance', { source: d.source, cible: d.cible }) }}
          </li>
        </ul>
      </template>
    </div>
    <template v-else-if="couple">
      <p class="question">
        {{ t('rapprochement.initiatives.question') }}
        <Pill
          :libelle="t(`rapprochement.proximite.${couple.proximite}`)"
          :couleur="couple.proximite === 'tres' ? 'accent' : 'brouillon'"
        />
        <span class="position">{{ t('rapprochement.initiatives.position', { i: faits + 1, n: faits + couples.length }) }}</span>
      </p>
      <div class="paire">
        <CarteDoublonInitiative
          v-for="id in ids"
          :id="id"
          :key="id"
          :carte="cartes[id]"
          :retenue="fusion && garde === id"
        />
      </div>
      <p class="communs">
        {{ t('rapprochement.initiatives.proches_parce_que', { raisons: raisons(couple, libelles).join(' · ') }) }}
      </p>
      <template v-if="!fusion">
        <TroisGestes
          :gestes="gestes"
          :occupe="envoi"
          @choisir="choisir"
        />
        <p class="regle">
          {{ t('rapprochement.initiatives.regle') }}
        </p>
      </template>
      <ChoixFusionInitiatives
        v-else
        v-model:garde="garde"
        v-model:budget="budget"
        v-model:date="date"
        :ids="ids"
        :cartes="cartes"
      />
    </template>
    <p
      v-else
      role="status"
    >
      {{ t('rapprochement.initiatives.termine') }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <template v-if="compteRendu">
        <button
          type="button"
          class="bouton principal"
          @click="compteRendu = null"
        >
          {{ t('rapprochement.initiatives.continuer') }}
        </button>
      </template>
      <template v-else-if="couple && fusion">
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
          :disabled="envoi"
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
.communs { margin: 0 0 1rem; padding: 0.5rem 0.7rem; border: 1px dashed var(--bordure-controle); border-radius: var(--rayon-petit); font-size: 0.82rem; color: var(--texte-secondaire); }
.regle { margin: 1rem 0 0; padding: 0.7rem 0.9rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon); font-size: 0.85rem; }
.compte-rendu { display: grid; gap: 0.3rem; font-size: 0.9rem; }
@media (max-width: 56.25rem) { .compte-rendu { grid-template-columns: minmax(0, 1fr); } }
.compte-rendu p { margin: 0; }
.plus-tard { margin-right: auto; font-size: 0.8rem; color: var(--texte-secondaire); }
</style>
