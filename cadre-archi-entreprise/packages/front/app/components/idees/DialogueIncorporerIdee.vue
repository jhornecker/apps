<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { FicheIdee } from '~/utils/ideation'

/** Incorporation d'une idée : le serveur propose les portefeuilles permis et les catégories ; il crée l'initiative et contrôle le périmètre. */
const props = defineProps<{ fiche: FicheIdee }>()
const emit = defineEmits<{ ferme: []; incorpore: [initiative: string] }>()
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer } = useEnvoi()
const titre = ref(props.fiche.idee.titre)
const portefeuille = ref(props.fiche.idee.portefeuille ?? props.fiche.portefeuillesProposes[0]?.code ?? '')
const categorie = ref(props.fiche.categories[0] ?? '')
const libellePortefeuille = computed(() => props.fiche.portefeuillesProposes.find((p) => p.code === portefeuille.value)?.libelle ?? portefeuille.value)
/** Ce que l'incorporation reprend de l'idée (LLD § 4.4) : le serveur le fait, l'écran le dit. Les gains vont en commentaire, jamais dans la valeur de l'initiative. */
const repris = computed(() => {
  const { idee } = props.fiche
  return [
    t('ideation.incorporer.repris.titre'),
    ...(idee.corps.trim() === '' ? [] : [t('ideation.incorporer.repris.description')]),
    ...(portefeuille.value === '' ? [] : [t('ideation.incorporer.repris.portefeuille', { libelle: libellePortefeuille.value })]),
    ...(idee.enjeux.length === 0 ? [] : [t('ideation.incorporer.repris.enjeux', { n: idee.enjeux.length })]),
    ...(idee.documents.length === 0 ? [] : [t('ideation.incorporer.repris.documents', { n: idee.documents.length })]),
    ...(idee.gains === null ? [] : [t('ideation.incorporer.repris.gains')]),
    ...(idee.liensDocuments.length === 0 ? [] : [t('ideation.incorporer.repris.liens', { n: idee.liensDocuments.length })]),
    t('ideation.incorporer.repris.lien', { id: idee.id }),
  ]
})
const pret = computed(() => portefeuille.value !== '' && categorie.value !== '' && titre.value.trim() !== '')
const incorporer = async (): Promise<void> => {
  let initiative = ''
  const ok = await executer(async () => {
    const r = await api.incorporerIdee({ id: props.fiche.idee.id, titre: titre.value.trim(), portefeuille: portefeuille.value, categorie: categorie.value })
    initiative = r.initiative
  })
  if (ok) emit('incorpore', initiative)
}
</script>

<template>
  <Dialogue
    :titre="t('ideation.incorporer.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="incorporer"
  >
    <p class="sous">
      {{ t('ideation.incorporer.intro') }}
    </p>
    <div class="champs">
      <label>{{ t('ideation.incorporer.titre_initiative') }}
        <input
          v-model="titre"
          maxlength="200"
          required
        >
      </label>
      <label>{{ t('ideation.incorporer.portefeuille') }}
        <select
          v-model="portefeuille"
          required
        >
          <option
            v-for="p in fiche.portefeuillesProposes"
            :key="p.code"
            :value="p.code"
          >{{ p.libelle }}</option>
        </select>
      </label>
      <label>{{ t('ideation.incorporer.categorie') }}
        <select
          v-model="categorie"
          required
        >
          <option
            v-for="c in fiche.categories"
            :key="c"
            :value="c"
          >{{ t(`ideation.incorporer.categories.${c}`) }}</option>
        </select>
      </label>
    </div>
    <section
      class="repris"
      :aria-label="t('ideation.incorporer.repris_titre')"
    >
      <h3>{{ t('ideation.incorporer.repris_titre') }}</h3>
      <ul>
        <li
          v-for="r in repris"
          :key="r"
        >
          {{ r }}
        </li>
      </ul>
    </section>
    <p class="note-votes">
      {{ t('ideation.incorporer.votes_note', { votes: t('ideation.incorporer.votes_n', { n: fiche.idee.votes }), commentaires: t('ideation.incorporer.commentaires_n', { n: fiche.idee.commentaires.length }) }) }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('ideation.incorporer.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !pret"
      >
        {{ t('ideation.incorporer.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.sous { margin: 0 0 1rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.champs { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select { font: inherit; font-weight: 400; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.repris { margin-top: 1rem; padding: 0.6rem 0.75rem; background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.repris h3 { margin: 0 0 0.4rem; font-size: 0.88rem; }
.repris ul { display: flex; flex-wrap: wrap; gap: 0.35rem; margin: 0; padding: 0; list-style: none; }
.repris li { padding: 0.15rem 0.6rem; font-size: 0.8rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: 999px; }
.note-votes { margin: 0.75rem 0 0; padding: 0.6rem 0.75rem; font-size: 0.85rem; color: var(--texte); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--couleur-accent) 25%, var(--bordure)); border-radius: var(--rayon-petit); }
</style>
