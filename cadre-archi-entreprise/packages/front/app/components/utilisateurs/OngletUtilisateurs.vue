<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useUtilisateurs } from '~/composables/useUtilisateurs'
import type { LignePersonneApi, RoleUtilisateur } from '~/utils/utilisateurs'
import ATraiter from './ATraiter.vue'
import BandeauDomaines from './BandeauDomaines.vue'
import DialogueInvitation from './DialogueInvitation.vue'
import DialogueRetrait from './DialogueRetrait.vue'
import ListePersonnes from './ListePersonnes.vue'

/**
 * Paramétrage > Utilisateurs (UX-E15-F07). Cadre ne garde aucune personne : l'écran lit et écrit l'annuaire du prestataire d'identité par le serveur,
 * qui sert les compteurs, les gestes et les refus. Réservé à l'architecte ; l'onglet n'existe que si le serveur l'annonce.
 */
const { t } = useI18n()
const { etat, lecture, envoi, erreur, raison, charger, inviter, changerRole, retirer } = useUtilisateurs()
const invitation = ref(false)
const aRetirer = ref<LignePersonneApi | null>(null)
const client = computed(() => lecture.value?.client ?? t('utilisateurs.client_defaut'))
/** Erreur d'un changement de rôle (hors dialogues) : affichée au-dessus des cartes. */
const erreurPage = computed(() => (invitation.value || aRetirer.value !== null ? '' : erreur.value))

onMounted(charger)
const envoyer = async (saisie: { adresse: string; nom: string; role: RoleUtilisateur }): Promise<void> => {
  if (await inviter(saisie)) invitation.value = false
}
const confirmer = async (): Promise<void> => {
  const cible = aRetirer.value
  if (cible !== null && (await retirer(cible.id))) aRetirer.value = null
}
const ouvrirInvitation = (): void => {
  erreur.value = ''
  raison.value = ''
  invitation.value = true
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || lecture === undefined"
    :texte="t('utilisateurs.erreur.lecture')"
    @reessayer="charger"
  />
  <div
    v-else
    class="utilisateurs"
  >
    <p class="intro">
      {{ t('utilisateurs.intro') }}
    </p>
    <MessageErreur :message="erreurPage" />
    <ATraiter
      v-if="lecture.aTraiter.length > 0"
      :lignes="lecture.aTraiter"
      :roles="lecture.roles"
      :maintenant="lecture.maintenant"
      :occupe="envoi"
      @donner="(id, role) => changerRole(id, role)"
    />
    <BandeauDomaines :domaines="lecture.domaines" />
    <ListePersonnes
      :lecture="lecture"
      :occupe="envoi"
      @inviter="ouvrirInvitation"
      @changer="(id, role) => changerRole(id, role)"
      @retirer="(l) => { erreur = ''; aRetirer = l }"
    />
    <DialogueInvitation
      v-if="invitation"
      :roles="lecture.roles"
      :role-par-defaut="lecture.roleParDefaut"
      :domaines="lecture.domaines"
      :envoi="envoi"
      :erreur="erreur"
      :raison="raison"
      @ferme="invitation = false"
      @envoyer="envoyer"
    />
    <DialogueRetrait
      v-if="aRetirer !== null"
      :ligne="aRetirer"
      :client="client"
      :envoi="envoi"
      :erreur="erreur"
      @ferme="aRetirer = null"
      @confirmer="confirmer"
    />
  </div>
</template>

<style scoped>
.utilisateurs { display: grid; gap: 1rem; padding-top: 0.25rem; }
@media (max-width: 56.25rem) { .utilisateurs { grid-template-columns: minmax(0, 1fr); } }
.intro { margin: 0; color: var(--texte-secondaire); }
</style>
