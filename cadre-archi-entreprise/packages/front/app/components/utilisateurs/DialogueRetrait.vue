<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { LignePersonneApi } from '~/utils/utilisateurs'
import AvatarPersonne from './AvatarPersonne.vue'

/** Confirmation du retrait d'accès : le compte n'est pas supprimé, la personne perd son rôle. L'avertissement SSO ne vaut que pour un compte venu du SSO. */
const props = defineProps<{ ligne: LignePersonneApi; client: string; envoi: boolean; erreur: string }>()
const emit = defineEmits<{ ferme: []; confirmer: [] }>()
const { t } = useI18n()
const role = props.ligne.role === null ? '' : t(`socle.role.${props.ligne.role}`)
</script>

<template>
  <Dialogue
    :titre="t('utilisateurs.retrait.titre', { nom: ligne.nom })"
    @ferme="emit('ferme')"
  >
    <div class="pers">
      <AvatarPersonne :nom="ligne.nom" />
      <div>
        <div class="pn">
          {{ ligne.nom }}
        </div>
        <div class="pm">
          {{ ligne.adresse }}
        </div>
      </div>
    </div>
    <i18n-t
      keypath="utilisateurs.retrait.perd"
      tag="p"
      class="perd"
    >
      <template #nom>
        {{ ligne.nom }}
      </template>
      <template #role>
        <b>{{ role }}</b>
      </template>
      <template #client>
        {{ client }}
      </template>
    </i18n-t>
    <p class="conserve">
      {{ t('utilisateurs.retrait.compte_conserve', { client }) }}
    </p>
    <p
      v-if="ligne.origine === 'sso'"
      class="avert"
    >
      {{ t('utilisateurs.retrait.sso') }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('utilisateurs.retrait.annuler') }}
      </button>
      <button
        type="button"
        class="bouton danger"
        :disabled="envoi"
        @click="emit('confirmer')"
      >
        {{ t('utilisateurs.retrait.confirmer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.pers { display: flex; align-items: center; gap: 0.75rem; }
.pn { font-weight: 600; line-height: 1.25; }
.pm { font-size: 0.8125rem; color: var(--texte-secondaire); line-height: 1.25; }
.perd { margin: 0; }
.conserve { margin: 0; color: var(--texte-secondaire); font-size: 0.9375rem; }
.avert { margin: 0; padding: 0.7rem 0.85rem; border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 40%, var(--bordure)); font-size: 0.875rem; }
.bouton.danger { background: var(--statut-ecart); color: var(--couleur-sur-statut); border-color: var(--statut-ecart); }
.bouton.danger:hover:not(:disabled) { background: var(--statut-ecart); filter: brightness(1.1); }
</style>
