<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import type { RoleUtilisateur } from '~/utils/utilisateurs'

/**
 * Invitation d'une personne : adresse, nom et rôle (le rôle par défaut est servi : Lecteur). Aucune règle n'est jouée ici : le domaine, l'adresse et le
 * nom sont contrôlés par le serveur, dont le refus (`erreur`, `raison`) s'affiche sous le champ fautif ; « Envoyer » reste éteint tant que l'adresse refusée
 * n'a pas changé.
 */
const props = defineProps<{ roles: readonly RoleUtilisateur[]; roleParDefaut: RoleUtilisateur; domaines: readonly string[]; envoi: boolean; erreur: string; raison: string }>()
const emit = defineEmits<{ ferme: []; envoyer: [saisie: { adresse: string; nom: string; role: RoleUtilisateur }] }>()
const { t } = useI18n()
const adresse = ref('')
const nom = ref('')
const role = ref<RoleUtilisateur>(props.roleParDefaut)
/** Adresse pour laquelle le serveur a refusé : tant qu'elle ne change pas, l'envoi reste éteint. */
const refusee = ref<string | null>(null)
const SUR_ADRESSE = ['domaine_non_autorise', 'adresse_invalide', 'deja_present']
watch(() => props.erreur, (e) => { refusee.value = e !== '' && SUR_ADRESSE.includes(props.raison) ? adresse.value : null })
const erreurAdresse = computed(() => (refusee.value !== null && refusee.value === adresse.value ? props.erreur : ''))
const erreurGenerale = computed(() => (props.erreur !== '' && erreurAdresse.value === '' ? props.erreur : ''))
const pret = computed(() => adresse.value.trim() !== '' && nom.value.trim() !== '' && erreurAdresse.value === '' && !props.envoi)
const soumettre = (): void => {
  if (pret.value) emit('envoyer', { adresse: adresse.value.trim(), nom: nom.value.trim(), role: role.value })
}
</script>

<template>
  <Dialogue
    :titre="t('utilisateurs.invitation.titre')"
    soumettre
    @ferme="emit('ferme')"
    @soumet="soumettre"
  >
    <div class="champ">
      <label for="inv-adresse">{{ t('utilisateurs.invitation.adresse') }}</label>
      <input
        id="inv-adresse"
        v-model="adresse"
        type="email"
        autocomplete="off"
        :class="{ err: erreurAdresse !== '' }"
        :aria-invalid="erreurAdresse !== ''"
        :aria-describedby="erreurAdresse !== '' ? 'inv-adresse-erreur' : undefined"
      >
      <p
        v-if="erreurAdresse !== ''"
        id="inv-adresse-erreur"
        class="msgerr"
        role="alert"
      >
        <span
          class="x"
          aria-hidden="true"
        >!</span>
        <span>{{ erreurAdresse }}</span>
      </p>
      <p
        v-if="domaines.length > 0"
        class="petit"
      >
        {{ t('utilisateurs.invitation.domaines', { domaines: domaines.join(', ') }) }}
      </p>
    </div>
    <div class="champ">
      <label for="inv-nom">{{ t('utilisateurs.invitation.nom') }}</label>
      <input
        id="inv-nom"
        v-model="nom"
        type="text"
        autocomplete="off"
        maxlength="200"
      >
    </div>
    <fieldset class="champ">
      <legend class="lbl">
        {{ t('utilisateurs.invitation.role') }}
      </legend>
      <div class="cartes">
        <label
          v-for="r in roles"
          :key="r"
          class="rc"
          :class="{ on: role === r }"
        >
          <input
            v-model="role"
            type="radio"
            name="role-invitation"
            :value="r"
          >
          <span class="rd" />
          <span>
            <b>{{ t(`socle.role.${r}`) }}</b>
            <span class="t">{{ t(`utilisateurs.role.${r}.description`) }}</span>
          </span>
        </label>
      </div>
    </fieldset>
    <p class="note">
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      ><circle
        cx="12"
        cy="12"
        r="10"
      /><path d="M12 16v-4M12 8h.01" /></svg>
      <span>{{ t('utilisateurs.invitation.note') }}</span>
    </p>
    <p
      v-if="erreurGenerale !== ''"
      class="msgerr"
      role="alert"
    >
      <span
        class="x"
        aria-hidden="true"
      >!</span>
      <span>{{ erreurGenerale }}</span>
    </p>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('utilisateurs.invitation.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="!pret"
      >
        {{ t('utilisateurs.invitation.envoyer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champ { display: grid; gap: 0.3rem; min-width: 0; margin: 0; padding: 0; border: 0; }
.champ label, .champ .lbl { font-weight: 600; font-size: 0.9rem; padding: 0; }
.champ input[type='email'], .champ input[type='text'] { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.champ input.err { border-color: var(--statut-ecart); box-shadow: 0 0 0 2px color-mix(in srgb, var(--statut-ecart) 22%, transparent); }
.msgerr { display: flex; gap: 0.4rem; align-items: flex-start; margin: 0; color: var(--texte-ecart); font-size: 0.8125rem; font-weight: 500; }
.x { flex: none; display: grid; place-items: center; width: 1rem; height: 1rem; margin-top: 1px; border-radius: 50%; background: var(--texte-ecart); color: var(--couleur-sur-statut); font-size: 0.65rem; font-weight: 700; }
.petit { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.cartes { display: grid; gap: 0.5rem; }
.rc { position: relative; display: flex; gap: 0.75rem; align-items: flex-start; padding: 0.6rem 0.85rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon); cursor: pointer; font-weight: 400; }
.rc input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
.rc:has(input:focus-visible) { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.rc.on { border-color: var(--couleur-accent); background: var(--surface-douce); box-shadow: 0 0 0 1px var(--couleur-accent); }
.rd { flex: none; width: 1.05rem; height: 1.05rem; margin-top: 0.2rem; border: 2px solid var(--bordure-controle); border-radius: 50%; background: var(--surface); }
.rc.on .rd { border-color: var(--couleur-accent); background: radial-gradient(var(--couleur-accent) 0 45%, var(--surface) 50%); }
.rc b { display: block; font-size: 0.9375rem; }
.rc .t { font-size: 0.8125rem; color: var(--texte-secondaire); }
.note { display: flex; gap: 0.6rem; align-items: flex-start; margin: 0; padding: 0.65rem 0.85rem; border-radius: var(--rayon); background: var(--surface-douce); color: var(--texte); font-size: 0.875rem; }
.note svg { flex: none; color: var(--texte-secondaire); margin-top: 1px; }
</style>
