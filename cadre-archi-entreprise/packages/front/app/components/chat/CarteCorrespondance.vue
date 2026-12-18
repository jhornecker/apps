<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixFiltrables, { type OptionChoix } from '~/components/chat/ChoixFiltrables.vue'
import IdLink from '~/components/socle/IdLink.vue'
import type { ChoixCorrespondanceApi, CorrespondanceVueApi } from '~/utils/chat'
import { libelleChampSaisie, libelleExistante, type FormateurSaisie } from '~/utils/saisie'

/**
 * Question de correspondance (UX-E13-L2, F04, maquette scénarios 7 à 9 et 11) : une valeur dite n'existe pas dans Cadre. Le serveur rend tout : objet
 * visé, création offerte ou raison du refus, valeurs existantes (dans son ordre, avec leur nombre d'initiatives), valeur la plus proche, choix retenu.
 * Le front n'applique aucun droit et ne rapproche rien : il affiche et renvoie le choix cliqué (`choisir`, avec le texte à montrer dans le fil).
 * La phrase d'introduction vient d'une clé de traduction (décision D2) : jamais du modèle.
 */
const props = defineProps<{ correspondance: CorrespondanceVueApi; desactive: boolean }>()
const emit = defineEmits<{ choisir: [choix: ChoixCorrespondanceApi, texte: string] }>()
const { t, te, n, d } = useI18n()
const { libelle: libellePortefeuille, charger: chargerParametrage } = useParametrage()

const c = computed(() => props.correspondance)
const f = computed<FormateurSaisie>(() => ({ t: (cle, p) => t(cle, p ?? {}), te, n, d, portefeuille: libellePortefeuille }))
const enAttente = computed(() => c.value.statut === 'en_attente')
const parametrable = computed(() => c.value.famille === 'parametrable')
const champ = computed(() => libelleChampSaisie(c.value.champ, f.value))
const creation = computed(() => c.value.creation)
/** Sans objet identifié, plusieurs lignes : une mise à jour en masse (UX-E13-L4) ; une seule : une création (L2). */
const masse = computed(() => c.value.objet.id === null && c.value.occurrences > 1)
const depuisCreation = computed(() => c.value.objet.id === null && !masse.value)
const typeObjet = computed(() => t(`fiche.type.${c.value.objet.type}`))
const clePremiere = (cles: readonly string[]): string => cles.find((k) => te(k)) ?? cles[cles.length - 1] ?? ''
const intro = computed(() => t(clePremiere([`chat.correspondance.${depuisCreation.value ? 'intro_creation' : 'intro'}.${c.value.champ}`, `chat.correspondance.${depuisCreation.value ? 'intro_creation' : 'intro'}.${c.value.famille}`]), { champ: champ.value }))
const option = (e: { code: string; nombre: number | null }): OptionChoix => ({
  code: e.code,
  libelle: libelleExistante(c.value, e.code, f.value),
  detail: e.nombre === null ? undefined : t('chat.correspondance.initiatives', { n: e.nombre }, e.nombre),
  proche: parametrable.value && e.code === c.value.proche ? true : undefined,
})
const libelleCreer = computed(() => {
  const x = creation.value
  return x?.possible === true && te(`chat.correspondance.creer.${c.value.parametre ?? ''}`)
    ? t(`chat.correspondance.creer.${c.value.parametre ?? ''}`, { libelle: x.libelle ?? c.value.brut })
    : null
})
const aideCreer = computed(() => {
  if (masse.value && c.value.parametre === 'portefeuilles') return t('chat.correspondance.aide_creation_masse')
  const mode = depuisCreation.value ? 'creation' : 'modification'
  const avec = t(clePremiere([`chat.correspondance.avec.${c.value.objet.type}`, 'chat.correspondance.avec.defaut']))
  return t(clePremiere([`chat.correspondance.creer_aide.${c.value.parametre ?? ''}.${mode}`, `chat.correspondance.creer_aide.defaut.${mode}`]), { objet: avec })
})
const listeFixe = computed(() =>
  te(`chat.correspondance.liste.${c.value.champ}`) ? t('chat.correspondance.liste_fixe', { liste: t(`chat.correspondance.liste.${c.value.champ}`) }) : t('chat.correspondance.liste_fixe_generique'))
const proche = computed(() => {
  const x = c.value
  if (x.famille !== 'fixe' || x.proche === null) return null
  return option(x.existantes.find((e) => e.code === x.proche) ?? { code: x.proche, nombre: null })
})
const autres = computed(() => c.value.existantes.filter((e) => e.code !== proche.value?.code).map(option))
const aucuneProche = computed(() => parametrable.value && c.value.proche === null && autres.value.length > 0)
const choisirExistante = (o: OptionChoix): void => emit('choisir', { genre: 'existante', code: o.code }, o.libelle)
const retenu = computed(() => {
  const x = c.value
  if (x.statut === 'refusee' || x.choix?.genre === 'aucune') return t('chat.correspondance.refusee')
  if (x.choix?.genre === 'creer') return t('chat.correspondance.retenue_creer', { libelle: x.creation?.libelle ?? x.brut })
  if (x.choix?.genre === 'existante') return t('chat.correspondance.retenue', { choix: libelleExistante(x, x.choix.code, f.value) })
  return ''
})
const etat = computed(() => (enAttente.value ? t('chat.correspondance.etat_attente') : c.value.statut === 'remplacee' ? t('chat.correspondance.remplacee') : t('chat.correspondance.etat_reglee')))
onMounted(() => {
  if (c.value.champ === 'portefeuille') void chargerParametrage()
})
</script>

<template>
  <div class="bloc">
    <p class="intro">
      {{ intro }}
    </p>
    <section
      class="correspondance"
      :class="correspondance.statut"
      :aria-label="t('chat.correspondance.titre')"
    >
      <div class="tete">
        <h4>{{ t('chat.correspondance.titre') }}</h4>
        <span class="etat">{{ etat }}</span>
      </div>
      <p class="nom">
        <template v-if="correspondance.objet.id !== null">
          <span class="type">{{ typeObjet }}</span>
          <IdLink
            :id="correspondance.objet.id"
            :titre="correspondance.objet.titre ?? undefined"
            en-ligne
          />
        </template>
        <span v-else-if="masse">{{ t('chat.correspondance.lignes', { brut: correspondance.brut, n: c.occurrences }, c.occurrences) }}</span>
        <template v-else>
          <span class="type">{{ t('chat.correspondance.a_creer', { type: typeObjet }) }}</span>
          <span v-if="correspondance.objet.titre !== null">{{ t('chat.correspondance.titre_objet', { titre: correspondance.objet.titre }) }}</span>
        </template>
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
        <template v-if="parametrable">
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
              {{ aideCreer }}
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
          v-if="aucuneProche"
          class="aide"
        >
          {{ t('chat.correspondance.aucune_proche') }}
        </p>
        <p
          v-if="!parametrable"
          class="aide"
        >
          {{ listeFixe }}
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
      <p
        v-else-if="retenu !== ''"
        class="retenu"
      >
        {{ retenu }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.correspondance { margin-top: 0.55rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
@media (max-width: 56.25rem) { .correspondance { grid-template-columns: minmax(0, 1fr); } }
.correspondance.retenue { border-color: color-mix(in srgb, var(--statut-conforme) 55%, var(--bordure)); }
.correspondance.refusee, .correspondance.remplacee { opacity: 0.75; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h4 { margin: 0; font-size: 0.92rem; }
.etat { font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); }
.bloc { display: grid; gap: 0; min-width: 0; }
@media (max-width: 56.25rem) { .bloc { grid-template-columns: minmax(0, 1fr); } }
.intro { margin: 0; font-size: 0.9rem; }
.nom { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.35rem; font-size: 0.9rem; }
.retenu { margin: 0; font-size: 0.86rem; }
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
