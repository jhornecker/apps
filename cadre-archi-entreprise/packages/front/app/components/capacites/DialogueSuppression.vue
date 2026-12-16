<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import Dialogue from '~/components/socle/Dialogue.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { lireErreurApi, type ReferenceBloquante } from '~/utils/actions'
import type { CibleSuppression } from '~/utils/capacites'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Confirmation de la suppression d'une capacité (ADR projet `capacites-orphelines`) : annonce la conséquence (« N enfants directs
 * deviendront orphelins », sans cascade), puis appelle `supprimerCapacite`. Si la commande refuse parce que des objets
 * référencent encore la capacité, le dialogue liste ces objets (liens cliquables) : il faut d'abord retirer ces liens.
 * « Supprimer » (cette commande) reste distinct de « Retirer » (statut `retiree`).
 */
const props = defineProps<{ cible: CibleSuppression }>()
const emit = defineEmits<{ supprimee: [resultat: unknown]; ferme: [] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const nbEnfants = ref<number | undefined>(props.cible.nbEnfants)
const bloquants = ref<readonly ReferenceBloquante[]>([])
const message = ref('')
const envoi = ref(false)

onMounted(async () => {
  // Le nombre d'enfants n'est pas toujours connu de l'écran appelant (une ligne de liste) : on le lit sur la fiche.
  if (nbEnfants.value === undefined) {
    try {
      const fiche = await api.lireFiche({ id: props.cible.id })
      nbEnfants.value = fiche.hierarchie?.enfants?.length
    } catch {
      nbEnfants.value = undefined
    }
  }
})

const supprimer = async (): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  message.value = ''
  try {
    emit('supprimee', await api.supprimerCapacite({ id: props.cible.id }))
  } catch (e) {
    const err = lireErreurApi(e)
    if (err.code === 'capacite_referencee') bloquants.value = err.references ?? []
    else message.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}
const lien = (l: string): string => (te(`capacites.supprimer.lien.${l}`) ? t(`capacites.supprimer.lien.${l}`) : l)
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t('capacites.supprimer.titre', { id: cible.id, titre: cible.titre })"
    variante="simple"
    @ferme="emit('ferme')"
  >
    <template v-if="bloquants.length === 0">
      <p>{{ t('capacites.supprimer.definitive') }}</p>
      <p
        v-if="nbEnfants !== undefined"
        class="consequence"
        :class="{ 'consequence--enfants': nbEnfants > 0 }"
        data-test="consequence"
      >
        {{ nbEnfants === 0 ? t('capacites.supprimer.aucun_enfant') : t('capacites.supprimer.enfants', { n: nbEnfants }, nbEnfants) }}
      </p>
    </template>
    <div
      v-else
      data-test="bloquants"
      role="alert"
    >
      <p class="erreur">
        {{ t('capacites.supprimer.bloque', { n: bloquants.length }, bloquants.length) }}
      </p>
      <p>{{ t('capacites.supprimer.retirer_liens') }}</p>
      <ul class="bloquants">
        <li
          v-for="b in bloquants"
          :key="`${b.id}-${b.lien}`"
        >
          <IdLink :id="b.id" />
          <span class="lien">{{ lien(b.lien) }}</span>
        </li>
      </ul>
    </div>
    <MessageErreur
      :message="message"
    />
    <template #pied>
      <button
        type="button"
        class="secondaire"
        @click="dialogue?.fermer()"
      >
        {{ bloquants.length > 0 ? t('socle.recherche.fermer') : t('action.annuler') }}
      </button>
      <button
        v-if="bloquants.length === 0"
        type="button"
        class="danger"
        :disabled="envoi"
        @click="supprimer"
      >
        {{ t('capacites.supprimer.confirmer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
p { margin: 0 0 0.75rem; }
.consequence { padding: 0.5rem 0.75rem; border-left: 4px solid var(--statut-conforme); background: var(--surface-douce); border-radius: var(--rayon-petit); }
.consequence--enfants { border-left-color: var(--statut-attente); font-weight: 600; }
.erreur { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 600; }
.bloquants { list-style: none; margin: 0 0 0.75rem; padding: 0; display: grid; gap: 0.4rem; max-height: 40vh; overflow-y: auto; }
@media (max-width: 56.25rem) { .bloquants { grid-template-columns: minmax(0, 1fr); } }
.bloquants li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; padding: 0.35rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.lien { color: var(--texte-secondaire); font-size: 0.875rem; }
button { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button.danger { border-color: var(--statut-ecart); background: var(--statut-ecart); color: var(--couleur-sur-statut); }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
