<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixFiltrables, { type OptionChoix } from '~/components/chat/ChoixFiltrables.vue'
import type { ChoixCorrespondanceApi, CorrespondanceVueApi } from '~/utils/chat'
import { libelleChampSaisie, libelleExistante, type FormateurSaisie } from '~/utils/saisie'

/**
 * Question de correspondance (UX-E13-L2, F04, maquette scénarios 7 à 9) : une valeur dite n'existe pas dans Cadre. Le serveur rend tout : création
 * offerte ou raison du refus, valeurs existantes (dans son ordre), valeur la plus proche d'une liste fixe, choix retenu. Le front n'applique aucun
 * droit et ne rapproche rien : il affiche et renvoie le choix cliqué (`choisir`, avec le texte à montrer dans le fil).
 */
const props = defineProps<{ correspondance: CorrespondanceVueApi; desactive: boolean }>()
const emit = defineEmits<{ choisir: [choix: ChoixCorrespondanceApi, texte: string] }>()
const { t, te, n, d } = useI18n()
const { libelle: libellePortefeuille, charger: chargerParametrage } = useParametrage()

const c = computed(() => props.correspondance)
const f = computed<FormateurSaisie>(() => ({ t: (cle, p) => t(cle, p ?? {}), te, n, d, portefeuille: libellePortefeuille }))
const enAttente = computed(() => c.value.statut === 'en_attente')
const champ = computed(() => libelleChampSaisie(c.value.champ, f.value))
const option = (code: string): OptionChoix => ({ code, libelle: libelleExistante(c.value, code, f.value) })
const creation = computed(() => c.value.creation)
const libelleCreer = computed(() => {
  const x = creation.value
  return x?.possible === true && te(`chat.correspondance.creer.${c.value.parametre ?? ''}`)
    ? t(`chat.correspondance.creer.${c.value.parametre ?? ''}`, { libelle: x.libelle ?? c.value.brut })
    : null
})
const proche = computed(() => (c.value.famille === 'fixe' && c.value.proche !== null ? option(c.value.proche) : null))
const autres = computed(() => c.value.existantes.filter((e) => e.code !== proche.value?.code).map((e) => option(e.code)))
const choisirExistante = (o: OptionChoix): void => emit('choisir', { genre: 'existante', code: o.code }, o.libelle)
const retenu = computed(() => {
  const x = c.value
  if (x.statut === 'remplacee') return t('chat.correspondance.remplacee')
  if (x.statut === 'refusee' || x.choix?.genre === 'aucune') return t('chat.correspondance.refusee')
  if (x.choix?.genre === 'creer') return t('chat.correspondance.retenue_creer', { libelle: x.creation?.libelle ?? x.brut })
  if (x.choix?.genre === 'existante') return t('chat.correspondance.retenue', { choix: libelleExistante(x, x.choix.code, f.value) })
  return ''
})
onMounted(() => {
  if (c.value.champ === 'portefeuille') void chargerParametrage()
})
</script>

<template>
  <section
    class="correspondance"
    :class="correspondance.statut"
    :aria-label="t('chat.correspondance.titre')"
  >
    <div class="tete">
      <h4>{{ t('chat.correspondance.titre') }}</h4>
      <span class="etat">{{ enAttente ? t('chat.correspondance.etat_attente') : retenu }}</span>
    </div>
    <p class="nom">
      <span class="type">{{ t(`fiche.type.${correspondance.type}`) }}</span>
    </p>
    <i18n-t
      keypath="chat.correspondance.inconnue"
      tag="p"
      scope="global"
      class="enonce"
    >
      <template #champ>
        {{ champ }}
      </template>
      <template #brut>
        <strong>{{ correspondance.brut }}</strong>
      </template>
    </i18n-t>

    <template v-if="enAttente">
      <template v-if="correspondance.famille === 'parametrable'">
        <template v-if="creation?.possible === true && libelleCreer !== null">
          <button
            type="button"
            class="principal"
            :disabled="desactive"
            @click="emit('choisir', { genre: 'creer' }, libelleCreer)"
          >
            {{ libelleCreer }}
          </button>
          <p class="aide">
            {{ t('chat.correspondance.creer_aide') }}
          </p>
        </template>
        <p
          v-else-if="creation?.raison != null"
          class="raison"
        >
          {{ t(`chat.correspondance.raison.${creation.raison}`) }}
        </p>
        <p
          v-if="autres.length > 0"
          class="sous"
        >
          {{ t('chat.correspondance.choisir') }}
        </p>
      </template>
      <template v-else>
        <template v-if="proche !== null">
          <p class="question">
            {{ t('chat.correspondance.proche', { valeur: proche.libelle }) }}
          </p>
          <button
            type="button"
            class="principal"
            :disabled="desactive"
            @click="choisirExistante(proche)"
          >
            {{ t('chat.correspondance.oui_proche', { valeur: proche.libelle }) }}
          </button>
        </template>
        <p
          v-if="autres.length > 0"
          class="sous"
        >
          {{ t(proche !== null ? 'chat.correspondance.autres' : 'chat.correspondance.choisir') }}
        </p>
      </template>
      <ChoixFiltrables
        v-if="autres.length > 0"
        :identifiant="`cor-${correspondance.id}`"
        :options="autres"
        :desactive="desactive"
        @choisir="choisirExistante"
      />
      <p
        v-if="correspondance.famille === 'fixe'"
        class="aide"
      >
        {{ t('chat.correspondance.liste_fixe') }}
      </p>
      <div class="actions">
        <button
          type="button"
          :disabled="desactive"
          @click="emit('choisir', { genre: 'aucune' }, t('chat.correspondance.aucune'))"
        >
          {{ t('chat.correspondance.aucune') }}
        </button>
      </div>
    </template>
  </section>
</template>

<style scoped>
.correspondance { margin-top: 0.55rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
.correspondance.retenue { border-color: color-mix(in srgb, var(--statut-conforme) 55%, var(--bordure)); }
.correspondance.refusee, .correspondance.remplacee { opacity: 0.75; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h4 { margin: 0; font-size: 0.92rem; }
.etat { font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); }
.nom { margin: 0; }
.type { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.enonce, .question { margin: 0; font-size: 0.9rem; overflow-wrap: anywhere; }
.question { font-weight: 600; }
.sous, .aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.raison { margin: 0; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit); font-size: 0.85rem; background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 45%, var(--bordure)); }
button { font: inherit; font-size: 0.9rem; padding: 0.5rem 0.9rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
button.principal { width: 100%; text-align: left; background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 600; overflow-wrap: anywhere; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.actions { padding-top: 0.45rem; border-top: 1px solid var(--bordure); }
</style>
