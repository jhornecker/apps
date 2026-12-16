<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { PropositionVueApi } from '~/utils/chat'

/**
 * Carte d'une commande du catalogue proposée par l'assistant (UX-E18-F08) : ce que la commande ferait (objets créés, modifiés ou supprimés, champs touchés)
 * ou, sans aperçu possible, les effets déclarés ; « Oui, exécuter » et « Annuler ». Tout vient du serveur ; aucun droit ni règle ici, seul le clic exécute.
 */
const props = defineProps<{ proposition: PropositionVueApi; occupe: boolean }>()
const emit = defineEmits<{ confirmer: []; annuler: [] }>()
const { t, te } = useI18n()

const c = computed(() => props.proposition.commande)
const enAttente = computed(() => props.proposition.statut === 'en_attente' && props.proposition.jeton !== null)
const libelleChamp = (nom: string): string => (te(`fiche.champ.${nom}`) ? t(`fiche.champ.${nom}`) : nom)
const codeErreur = computed(() => {
  const code = c.value?.bilan?.erreur?.code ?? props.proposition.erreur?.code ?? ''
  return te(`chat.commande.erreur.${code}`) ? t(`chat.commande.erreur.${code}`) : t('chat.commande.erreur.inconnue')
})
</script>

<template>
  <section
    v-if="c !== null"
    class="commande"
    :class="proposition.statut"
    :aria-label="t('chat.commande.titre')"
  >
    <header class="tete">
      <h4>{{ t('chat.commande.titre') }}</h4>
      <span class="etat">{{ t(`chat.commande.etat.${proposition.statut}`) }}</span>
    </header>
    <p class="resume">
      {{ c.resume }}
    </p>
    <p
      v-if="c.sansApercu"
      class="sans-apercu"
    >
      {{ t('chat.commande.sans_apercu') }}
    </p>
    <ul
      v-if="c.differences.length > 0"
      class="differences"
    >
      <li
        v-for="d in c.differences"
        :key="d.id"
      >
        <span class="nature">{{ t(`chat.commande.nature.${d.nature}`) }}</span>
        <IdLink
          :id="d.id"
          :titre="d.titre"
          en-ligne
        />
        <small v-if="d.champs.length > 0">{{ t('chat.commande.champs', { champs: d.champs.map(libelleChamp).join(', ') }) }}</small>
      </li>
    </ul>
    <ul
      v-if="c.effets.length > 0"
      class="effets"
    >
      <li
        v-for="e in c.effets"
        :key="e"
      >
        {{ e }}
      </li>
    </ul>
    <p
      v-if="proposition.fondeeSurDonnees && enAttente"
      class="alerte"
    >
      {{ t('chat.synthese.avertissement.fondee_sur_donnees') }}
    </p>
    <p
      v-if="proposition.statut === 'echec'"
      class="echec-bloc"
      role="alert"
    >
      {{ codeErreur }}
    </p>
    <footer
      v-if="enAttente"
      class="actions"
    >
      <button
        type="button"
        class="principal"
        :disabled="occupe"
        @click="emit('confirmer')"
      >
        {{ occupe ? t('chat.commande.en_cours') : t('chat.commande.confirmer') }}
      </button>
      <button
        type="button"
        :disabled="occupe"
        @click="emit('annuler')"
      >
        {{ t('chat.commande.annuler') }}
      </button>
    </footer>
  </section>
</template>

<style scoped>
.commande { margin-top: 0.6rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
@media (max-width: 56.25rem) { .commande { grid-template-columns: minmax(0, 1fr); } }
.commande.executee { border-color: color-mix(in srgb, var(--statut-conforme) 50%, var(--bordure)); }
.commande.echec { border-color: color-mix(in srgb, var(--statut-ecart) 50%, var(--bordure)); }
.commande.annulee, .commande.remplacee, .commande.expiree { opacity: 0.7; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h4 { margin: 0; font-size: 0.92rem; }
.etat { font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); }
.executee .etat { border-color: var(--statut-conforme); }
.echec .etat { border-color: var(--statut-ecart); }
.resume { margin: 0; font-size: 0.9rem; }
.sans-apercu { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); font-style: italic; }
.differences, .effets { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; font-size: 0.875rem; }
@media (max-width: 56.25rem) { .differences, .effets { grid-template-columns: minmax(0, 1fr); } }
.differences li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem; }
.nature { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.differences small { color: var(--texte-secondaire); }
.effets li { padding: 0.25rem 0.5rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 45%, var(--bordure)); }
.alerte { margin: 0; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit); font-size: 0.8125rem; background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); }
.echec-bloc { margin: 0; padding: 0.5rem 0.7rem; border-radius: var(--rayon-petit); font-size: 0.875rem; background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 45%, var(--bordure)); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-top: 0.4rem; border-top: 1px solid var(--bordure); }
.actions button { font: inherit; padding: 0.45rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.actions button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 600; }
.actions button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
