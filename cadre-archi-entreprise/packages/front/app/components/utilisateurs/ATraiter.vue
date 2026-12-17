<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useTextesConnexion } from '~/composables/useTextesConnexion'
import type { LignePersonneApi, RoleUtilisateur } from '~/utils/utilisateurs'
import AvatarPersonne from './AvatarPersonne.vue'
import PastilleRole from './PastilleRole.vue'

/** « À traiter » : les comptes arrivés par le SSO de l'entreprise, sans rôle, signalés en tête (liste et ordre servis). */
defineProps<{ lignes: readonly LignePersonneApi[]; roles: readonly RoleUtilisateur[]; maintenant: string; occupe: boolean }>()
const emit = defineEmits<{ donner: [id: string, role: RoleUtilisateur] }>()
const { t } = useI18n()
const { premiere } = useTextesConnexion()
</script>

<template>
  <section
    class="traiter"
    :aria-label="t('utilisateurs.a_traiter.titre')"
  >
    <h2>
      {{ t('utilisateurs.a_traiter.titre') }}
      <span class="compteur">{{ t('utilisateurs.a_traiter.compteur', { n: lignes.length }) }}</span>
    </h2>
    <p class="aide">
      {{ t('utilisateurs.a_traiter.texte') }}
    </p>
    <ul>
      <li
        v-for="l in lignes"
        :key="l.id"
      >
        <span class="pers">
          <AvatarPersonne
            :nom="l.nom"
            attente
          />
          <span>
            <span class="pn">{{ l.nom }}</span>
            <span class="pm">{{ l.adresse }}</span>
          </span>
        </span>
        <span class="quand">{{ premiere(l, maintenant) }}</span>
        <PastilleRole
          :ligne="l"
          :roles="roles"
          :occupe="occupe"
          bouton
          @choisir="(r) => emit('donner', l.id, r)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.traiter { padding: 1.25rem 1.5rem; background: color-mix(in srgb, var(--statut-attente) 6%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 55%, var(--bordure)); border-radius: var(--rayon); box-shadow: inset 4px 0 0 var(--statut-attente), var(--ombre); }
h2 { display: flex; align-items: center; gap: 0.6rem; margin: 0 0 0.5rem; font-size: 1.0625rem; }
.compteur { display: inline-block; padding: 0.1rem 0.6rem; border-radius: 999px; font-size: 0.8125rem; font-weight: 600; line-height: 1.5; color: color-mix(in srgb, var(--statut-attente) 50%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 16%, var(--surface)); }
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.9rem; padding: 0.65rem 0; border-top: 1px solid color-mix(in srgb, var(--statut-attente) 25%, var(--bordure)); }
.pers { flex: 1; display: flex; align-items: center; gap: 0.75rem; }
.pn { display: block; font-weight: 600; line-height: 1.25; }
.pm { display: block; font-size: 0.8125rem; color: var(--texte-secondaire); line-height: 1.25; }
.quand { min-width: 13rem; text-align: right; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
