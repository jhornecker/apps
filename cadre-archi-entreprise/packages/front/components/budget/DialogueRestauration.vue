<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { useFormatSnapshot } from '~/composables/useFormatSnapshot'
import type { PrevisualisationRestaurationApi, ResultatRestaurationApi, ResumeSnapshotApi } from '~/utils/budget'
import { lireErreurApi } from '~/utils/actions'
import { messageErreur } from '~/utils/erreurs'

/**
 * Restaurer un snapshot (maquette 32) : ce qui est remis en place, ce qui reste inchangé, les initiatives créées depuis (laissées en
 * l'état), les alertes (jamais bloquantes : photo ancienne, montants modifiés depuis par d'autres) et la note du snapshot automatique
 * pris juste avant. L'aperçu vient de `GET /budget/snapshots/:id/restauration`, la restauration de `POST restaurerSnapshot`.
 */
const props = defineProps<{ snapshot: ResumeSnapshotApi }>()
const emit = defineEmits<{ fait: [resultat: ResultatRestaurationApi]; partielle: [auto: string, echec: string]; ferme: [] }>()
const { t, te, d } = useI18n()
const api = useApi()
const { nom, quand } = useFormatSnapshot()

const apercu = ref<PrevisualisationRestaurationApi | undefined>(undefined)
const chargement = ref(true)
const message = ref('')
const envoi = ref(false)

onMounted(async () => {
  try {
    apercu.value = await api.lire<PrevisualisationRestaurationApi>(`budget/snapshots/${encodeURIComponent(props.snapshot.id)}/restauration`)
  } catch (e) {
    message.value = messageErreur(e, t, te)
  } finally {
    chargement.value = false
  }
})

const confirmer = async (): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  message.value = ''
  try {
    emit('fait', await api.ecrire<ResultatRestaurationApi>('commandes/restaurerSnapshot', 'POST', { id: props.snapshot.id }))
  } catch (e) {
    const err = lireErreurApi(e)
    // Restauration interrompue : une partie est écrite. On rend la main à l'écran, qui relit la page et dit où ça s'est arrêté.
    if (err.code === 'restauration_partielle' && err.auto !== undefined && err.echec !== undefined) emit('partielle', err.auto, err.echec)
    else message.value = messageErreur(e, t, te)
  } finally {
    envoi.value = false
  }
}
/** Nom du snapshot automatique qui sera pris juste avant : composé par l'écran avec la date du jour (V4-8). */
const nomAuto = computed(() => t('budget.snapshot.nom_auto', { nom: props.snapshot.nom, date: d(new Date(), 'jourMois') }))
const auteurs = (liste: readonly string[]): string => liste.join(', ')
</script>

<template>
  <Dialogue
    :titre="t('budget.restauration.titre', { nom: nom(snapshot) })"
    @ferme="emit('ferme')"
  >
    <Chargement v-if="chargement" />
    <template v-else-if="apercu">
      <dl class="lignes">
        <dt>{{ t('budget.restauration.remis') }}</dt>
        <dd data-testid="remis">
          {{ t('budget.restauration.remis_valeur') }}
          <span class="aide">{{ t('budget.restauration.remis_compte', { enveloppes: apercu.enveloppes, initiatives: apercu.initiatives }) }}</span>
        </dd>
        <dt>{{ t('budget.restauration.inchange') }}</dt>
        <dd>{{ t('budget.restauration.inchange_valeur') }}</dd>
        <template v-if="apercu.apresLaPhoto.length > 0">
          <dt>{{ t('budget.restauration.creees_depuis') }}</dt>
          <dd data-testid="creees-depuis">
            <span
              v-for="c in apercu.apresLaPhoto"
              :key="c.id"
              class="citee"
            ><IdLink
              :id="c.id"
              :titre="c.titre"
            /> {{ t('budget.restauration.laissee') }}</span>
          </dd>
        </template>
        <template v-if="apercu.prioritesConservees.length > 0">
          <dt>{{ t('budget.restauration.priorites_conservees') }}</dt>
          <dd data-testid="priorites-conservees">
            <IdLink
              v-for="id in apercu.prioritesConservees"
              :id="id"
              :key="id"
            />
          </dd>
        </template>
        <template v-if="apercu.ignorees.length > 0">
          <dt>{{ t('budget.restauration.ignorees') }}</dt>
          <dd data-testid="ignorees">
            <span
              v-for="i in apercu.ignorees"
              :key="i.id"
              class="citee"
            ><IdLink :id="i.id" /> {{ t(`budget.restauration.raison.${i.raison}`) }}</span>
          </dd>
        </template>
      </dl>
      <p
        v-for="a in apercu.alertes"
        :key="a.code"
        class="alerte"
        role="status"
        :data-alerte="a.code"
      >
        <span aria-hidden="true">{{ t('budget.symbole.alerte') }}</span>
        <template v-if="a.code === 'photo_ancienne'">
          {{ t('budget.restauration.alerte.photo_ancienne', { date: quand(snapshot), jours: a.jours }, a.jours) }}
        </template>
        <template v-else>
          {{ t('budget.restauration.alerte.modifie_par_d_autres', { nombre: a.nombre, auteurs: auteurs(a.auteurs), objets: a.objets.join(', ') }, a.nombre) }}
        </template>
      </p>
      <p
        class="note"
        data-testid="note-auto"
      >
        {{ t('budget.restauration.auto', { nom: nomAuto }) }}
      </p>
    </template>
    <p
      v-if="message !== ''"
      class="erreur"
      role="alert"
    >
      {{ message }}
    </p>
    <template #pied>
      <button
        type="button"
        class="btn"
        @click="emit('ferme')"
      >
        {{ t('action.annuler') }}
      </button>
      <button
        type="button"
        class="btn primaire"
        :disabled="envoi || apercu === undefined"
        data-testid="confirmer-restauration"
        @click="confirmer"
      >
        {{ envoi ? t('action.envoi') : t('budget.restauration.confirmer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: minmax(8rem, 1fr) 2fr; gap: 0.55rem 1rem; margin: 0; align-items: baseline; }
.lignes dt { margin: 0; }
.lignes dd { margin: 0; display: grid; gap: 0.25rem; }
.aide { color: var(--texte-secondaire); font-size: 0.82rem; }
.alerte { margin: 0; display: flex; gap: 0.6rem; padding: 0.6rem 0.8rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); font-size: 0.86rem; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 600; }
.btn { font: inherit; font-weight: 600; font-size: 0.85rem; padding: 0.4rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; white-space: nowrap; }
.btn.primaire { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
