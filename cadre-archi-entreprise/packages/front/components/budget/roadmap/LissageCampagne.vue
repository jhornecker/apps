<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { ResultatProposerLissageApi, SerieChargeApi } from '~/utils/roadmap-campagne'
import type { RefusArbitrageApi, ResultatArbitrageApi } from '~/utils/grille'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Lissage de la campagne (F09, V9-6 et V9-7) : le bouton demande au serveur une proposition limitée à la campagne (`proposerLissageCampagne` : calculée par le code, jamais écrite), la montre en
 * surimpression (décalages, pic avant et après par portefeuille, ce qui reste en dépassement, commentaire de l'assistant en texte brut) ; « Appliquer » envoie les décalages
 * (`appliquerLissageCampagne`), que le serveur revalide un à un, périmètre de la campagne compris (F18 Q3) : les refus sont listés. « Abandonner » ne change rien. Aucune règle ici.
 */
const props = defineProps<{ exercice: string; campagne: string | null; libelle: (code: string) => string }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApi()
const f = useFormatBudget()
const { envoi, erreur, executer, traduire } = useEnvoi()
const proposition = ref<ResultatProposerLissageApi | undefined>(undefined)
const refusees = ref<readonly RefusArbitrageApi[]>([])
const applique = ref<number | null>(null)
const ouvert = computed(() => proposition.value !== undefined || applique.value !== null)

const proposer = async (): Promise<void> => {
  refusees.value = []
  applique.value = null
  await executer(async () => {
    proposition.value = await api.ecrire<ResultatProposerLissageApi>('commandes/proposerLissageCampagne', 'POST', { exercice: props.exercice, ...(props.campagne === null ? {} : { campagne: props.campagne }) })
  })
}
const abandonner = (): void => {
  proposition.value = undefined
  applique.value = null
  refusees.value = []
  erreur.value = ''
}
const appliquer = async (): Promise<void> => {
  const p = proposition.value
  if (p === undefined) return
  await executer(async () => {
    const r = await api.ecrire<ResultatArbitrageApi>('commandes/appliquerLissageCampagne', 'POST', {
      exercice: props.exercice, ...(props.campagne === null ? {} : { campagne: props.campagne }), decalages: p.proposition.decalages.map((d) => ({ ...d, empreinte: p.empreintes[d.initiative] ?? '' })),
    })
    refusees.value = r.refusees
    applique.value = r.appliquees.length
    proposition.value = undefined
    emit('modifie')
  })
}
const lib = (q: string): string => t('budget.grille.trimestre', { n: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const nom = (s: SerieChargeApi): string => (s.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(s.portefeuille))
const pic = (s: SerieChargeApi | undefined): string => (s === undefined ? '—' : f.formaterNombre(s.stats.pic, 2))
const motif = (r: RefusArbitrageApi): string => traduire({ data: { erreur: { code: r.code, chemin: r.champ } } }, { generique: 'budget.roadmap.lissage.refus_generique' })
</script>

<template>
  <div class="lissage">
    <button
      type="button"
      class="bouton"
      :disabled="envoi"
      data-testid="proposer-lissage"
      @click="proposer"
    >
      {{ t('budget.roadmap.lissage.proposer') }}
    </button>
    <MessageErreur
      v-if="!ouvert"
      :message="erreur"
    />
    <Dialogue
      v-if="ouvert"
      :titre="t('budget.roadmap.lissage.titre')"
      variante="simple"
      largeur="large"
      @ferme="abandonner"
    >
      <template v-if="proposition">
        <p class="note">
          {{ t('budget.roadmap.lissage.note') }}
        </p>
        <p
          v-if="proposition.proposition.decalages.length === 0"
          data-testid="lissage-rien"
        >
          {{ t('budget.roadmap.lissage.aucun_decalage') }}
        </p>
        <ul
          v-else
          class="decalages"
          data-testid="lissage-decalages"
        >
          <li
            v-for="d in proposition.proposition.decalages"
            :key="d.initiative"
          >
            <IdLink :id="d.initiative" /> {{ t('budget.roadmap.lissage.decalage', { de: lib(d.de), a: lib(d.a) }) }}
          </li>
        </ul>
        <h4>{{ t('budget.roadmap.lissage.pic') }}</h4>
        <ul class="pics">
          <li
            v-for="(s, i) in proposition.proposition.avant"
            :key="s.portefeuille ?? '_'"
          >
            {{ t('budget.roadmap.lissage.ligne_pic', { nom: nom(s), avant: pic(s), apres: pic(proposition.proposition.apres[i]), capacite: t('budget.roadmap.etp', { valeur: f.formaterNombre(s.capaciteEtp ?? 0, 2) }) }) }}
          </li>
        </ul>
        <template v-if="proposition.proposition.restants.length > 0">
          <h4>{{ t('budget.roadmap.lissage.restants') }}</h4>
          <ul data-testid="lissage-restants">
            <li
              v-for="r in proposition.proposition.restants"
              :key="r.portefeuille"
            >
              {{ t('budget.roadmap.lissage.ligne_restant', { nom: libelle(r.portefeuille), trimestres: r.trimestres.map(lib).join(', '), raison: t(`budget.roadmap.lissage.raison.${r.raison}`) }) }}
            </li>
          </ul>
        </template>
        <figure
          v-if="proposition.commentaire !== null"
          class="commentaire"
          data-testid="lissage-commentaire"
        >
          <figcaption>{{ t('budget.roadmap.lissage.assistant') }}</figcaption>
          <p>{{ proposition.commentaire }}</p>
        </figure>
      </template>
      <template v-else>
        <p
          role="status"
          data-testid="lissage-resultat"
        >
          {{ t('budget.roadmap.lissage.appliquees', { n: applique ?? 0 }, applique ?? 0) }}
        </p>
        <ul
          v-if="refusees.length > 0"
          class="refus"
          data-testid="lissage-refus"
        >
          <li
            v-for="r in refusees"
            :key="r.initiative"
          >
            <IdLink :id="r.initiative" /> {{ t('budget.roadmap.lissage.ligne_refus', { motif: motif(r) }) }}
          </li>
        </ul>
      </template>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="abandonner"
        >
          {{ proposition ? t('budget.roadmap.lissage.abandonner') : t('socle.recherche.fermer') }}
        </button>
        <button
          v-if="proposition && proposition.proposition.decalages.length > 0"
          type="button"
          class="bouton principal"
          :disabled="envoi"
          data-testid="appliquer-lissage"
          @click="appliquer"
        >
          {{ t('budget.roadmap.lissage.appliquer') }}
        </button>
      </template>
    </Dialogue>
  </div>
</template>

<style scoped>
.note { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
h4 { margin: 0.75rem 0 0.25rem; font-size: 0.95rem; }
ul { margin: 0; padding-left: 1.1rem; }
.commentaire { margin: 0.9rem 0 0; padding: 0.6rem 0.8rem; border-left: 3px solid var(--couleur-accent); background: var(--surface-douce); }
.commentaire figcaption { font-size: 0.75rem; color: var(--texte-secondaire); }
.commentaire p { margin: 0.2rem 0 0; white-space: pre-wrap; }
.refus { color: var(--statut-ecart); }
</style>
