<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { EquipeApi } from '~/utils/equipes'

/**
 * Fenêtre de création ou de modification d'une équipe (architecte). Sans `equipe`, elle crée (le code est dérivé du nom par le serveur) ; avec, elle
 * modifie le nom, le portefeuille, le nombre de personnes et l'état actif. Le serveur valide (nom unique, portefeuille connu, entier positif) : la
 * fenêtre ne fait que présenter et envoyer. Elle annonce `fait` (avec le libellé et le mode) puis `ferme`.
 */
const props = defineProps<{ equipe?: EquipeApi | undefined; portefeuilles: readonly { code: string; libelle: string }[] }>()
const emit = defineEmits<{ fait: [resultat: { libelle: string; modifie: boolean }]; ferme: [] }>()
const { t } = useI18n()
const api = useApi()
const modification = props.equipe !== undefined
const libelle = ref(props.equipe?.libelle ?? '')
const portefeuille = ref(props.equipe?.portefeuille ?? '')
const personnes = ref(props.equipe === undefined ? '0' : String(props.equipe.personnes))
const active = ref(props.equipe?.active ?? true)
const { envoi, erreur, executer } = useEnvoi()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)

const valider = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  if (libelle.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  if (!/^\d{1,4}$/.test(personnes.value.trim())) {
    erreur.value = t('erreur.validation', { champ: t('equipes.fenetre.personnes') })
    return
  }
  const fait = await executer(async () => {
    const commun = { libelle: libelle.value.trim(), portefeuille: portefeuille.value === '' ? null : portefeuille.value, personnes: Number(personnes.value.trim()) }
    if (props.equipe === undefined) await api.ecrire('commandes/creerEquipe', 'POST', commun)
    else await api.ecrire('commandes/modifierEquipe', 'POST', { code: props.equipe.code, ...commun, active: active.value })
    emit('fait', { libelle: commun.libelle, modifie: modification })
  })
  if (fait) dialogue.value?.fermer()
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="modification ? t('equipes.fenetre.titre_modification') : t('equipes.fenetre.titre_creation')"
    variante="simple"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <div class="champ">
      <label for="eq-libelle">{{ t('equipes.fenetre.libelle') }}</label>
      <input
        id="eq-libelle"
        v-model="libelle"
        type="text"
        maxlength="120"
        autofocus
      >
    </div>
    <div class="champ">
      <label for="eq-portefeuille">{{ t('equipes.fenetre.portefeuille') }}</label>
      <select
        id="eq-portefeuille"
        v-model="portefeuille"
      >
        <option value="">
          {{ t('equipes.fenetre.transverse') }}
        </option>
        <option
          v-for="p in portefeuilles"
          :key="p.code"
          :value="p.code"
        >
          {{ p.libelle }}
        </option>
      </select>
    </div>
    <div class="champ">
      <label for="eq-personnes">{{ t('equipes.fenetre.personnes') }}</label>
      <input
        id="eq-personnes"
        v-model="personnes"
        type="text"
        inputmode="numeric"
      >
    </div>
    <div
      v-if="modification"
      class="champ case"
    >
      <label for="eq-active">
        <input
          id="eq-active"
          v-model="active"
          type="checkbox"
        >
        {{ t('equipes.fenetre.active') }}
      </label>
      <span class="aide">{{ t('equipes.fenetre.active_aide') }}</span>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer()"
      >
        {{ t('action.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ envoi ? t('equipes.fenetre.en_cours') : (modification ? t('equipes.fenetre.enregistrer') : t('equipes.fenetre.creer')) }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champ { display: grid; gap: 0.3rem; margin-bottom: 0.9rem; }
label { font-weight: 600; font-size: 0.9rem; }
input, select { font: inherit; min-width: 0; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.case label { display: flex; gap: 0.5rem; align-items: center; }
.case input { padding: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
</style>
