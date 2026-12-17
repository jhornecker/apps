<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiMep } from '~/api/mep'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import LignePoint from '~/components/mep/LignePoint.vue'
import { BLOCS_FICHE, type EtatPointApi, type FicheApi, type RubriqueMepApi } from '~/utils/mep'
import { RUBRIQUES_MEP } from '~/utils/checklist-mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Fiche de passage d'une version (UX-E37) : quatre blocs de rubriques (Contenu, Prêt, Risques et impacts, Retour arrière et exploitation), les lignes et leurs états
 * viennent du serveur. Un geste (marquer un point, ajouter ou retirer une entrée) appelle la commande, puis `change` demande à l'écran de se relire :
 * la fiche n'est jamais recalculée ici. `« + Ajouter une entrée »` n'apparaît que si le serveur annonce `gestes.ajouterEntree`.
 */
const props = defineProps<{ fiche: FicheApi; release: string; seance: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApiMep()
const erreur = ref('')
const envoi = ref(false)
const ajout = ref(false)
const rubrique = ref<RubriqueMepApi>('exploitation')
const libelle = ref('')
// Le bouton et le champ sont dans la boucle des blocs : on les retrouve sous la racine de la fiche.
const racine = ref<HTMLElement | null>(null)
const boutonAjout = (): HTMLElement | null => racine.value?.querySelector<HTMLElement>('[data-testid="ajouter-entree"]') ?? null
const champAjout = (): HTMLElement | null => racine.value?.querySelector<HTMLElement>('.formulaire input') ?? null
/** Focus : dans le champ à l'ouverture du formulaire, sur « + Ajouter une entrée » à sa fermeture ou après le retrait d'une entrée. */
const ouvrirAjout = async (ouvert: boolean): Promise<void> => {
  ajout.value = ouvert
  await nextTick()
  ;(ouvert ? champAjout() : boutonAjout())?.focus()
}

const blocs = computed(() => BLOCS_FICHE.map((b) => ({ cle: b.cle, lignes: props.fiche.lignes.filter((l) => (b.rubriques as readonly string[]).includes(l.rubrique)) })))
const entree = props.release

const agir = async (commande: () => Promise<unknown>): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    await commande()
    emit('change')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  } finally {
    envoi.value = false
  }
}
const marquer = (point: string, etat: EtatPointApi | null, note: string | undefined): Promise<void> =>
  agir(() => api.marquerPointPassage({ release: entree, seance: props.seance, point, etat, ...(note === undefined ? {} : { note }) }))
const retirer = async (id: string): Promise<void> => {
  await agir(() => api.retirerEntreePassage({ release: entree, seance: props.seance, entree: id }))
  if (erreur.value === '') boutonAjout()?.focus()
}
const ajouter = async (): Promise<void> => {
  await agir(() => api.ajouterEntreePassage({ release: entree, seance: props.seance, rubrique: rubrique.value, libelle: libelle.value.trim() }))
  if (erreur.value === '') {
    libelle.value = ''
    await ouvrirAjout(false)
  }
}
</script>

<template>
  <section
    ref="racine"
    class="fiche"
    :data-testid="`fiche-${release}`"
  >
    <p
      v-if="fiche.anterieure"
      class="aide"
    >
      {{ t('mep.fiche.anterieure') }}
    </p>
    <p
      v-else-if="fiche.figee"
      class="aide"
    >
      {{ t('mep.fiche.figee', { version: fiche.versionModele }) }}
    </p>
    <MessageErreur :message="erreur" />
    <p
      v-if="fiche.lignes.length === 0"
      class="aide"
    >
      {{ t('mep.fiche.vide') }}
    </p>
    <div class="blocs">
      <section
        v-for="b in blocs"
        :key="b.cle"
        class="bloc"
      >
        <h4>{{ t(`mep.fiche.rubrique.${b.cle}`) }}</h4>
        <ul>
          <LignePoint
            v-for="l in b.lignes"
            :key="l.cle"
            :ligne="l"
            :envoi="envoi"
            @marquer="(etat, note) => marquer(l.cle, etat, note)"
            @retirer="retirer(l.cle)"
          />
        </ul>
        <div
          v-if="b.cle === 'retour_exploitation' && fiche.gestes.ajouterEntree"
          class="ajout"
        >
          <button
            v-if="!ajout"
            type="button"
            class="bouton"
            :aria-expanded="false"
            data-testid="ajouter-entree"
            @click="ouvrirAjout(true)"
          >
            {{ t('mep.fiche.ajouter') }}
          </button>
          <form
            v-else
            class="formulaire"
            @submit.prevent="ajouter"
          >
            <label>{{ t('mep.fiche.ajout_rubrique') }}
              <select v-model="rubrique">
                <option
                  v-for="r in RUBRIQUES_MEP"
                  :key="r"
                  :value="r"
                >{{ t(`checklist_mep.rubrique.${r}`) }}</option>
              </select>
            </label>
            <label>{{ t('mep.fiche.ajout_libelle') }}
              <input
                v-model="libelle"
                type="text"
                maxlength="120"
                required
              >
            </label>
            <span class="boutons">
              <button
                type="button"
                class="bouton"
                @click="ouvrirAjout(false)"
              >{{ t('mep.fiche.ajout_annuler') }}</button>
              <button
                type="submit"
                class="bouton principal"
                :disabled="envoi || libelle.trim() === ''"
              >{{ t('mep.fiche.ajout_valider') }}</button>
            </span>
          </form>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.fiche { display: grid; gap: 0.75rem; }
.blocs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
@media (max-width: 56.25rem) { .blocs { grid-template-columns: minmax(0, 1fr); } }
.bloc { min-height: 5rem; padding: 0.75rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h4 { margin: 0 0 0.4rem; font-size: 0.95rem; }
ul { margin: 0; padding: 0; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.ajout { margin-block-start: 0.6rem; }
.formulaire { display: grid; gap: 0.5rem; }
.formulaire label { display: grid; gap: 0.25rem; font-size: 0.85rem; font-weight: 600; }
.formulaire input, .formulaire select { min-width: 0; padding: 0.4rem 0.6rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.boutons { display: flex; gap: 0.5rem; justify-content: flex-end; }
</style>
