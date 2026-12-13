<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ApercuJeuDonneesApi as Apercu, ResultatChargementJeuApi as Resultat } from '~/api/parametrage.types'
import { useApiParametrage } from '~/api/parametrage'
import { lireErreurApi } from '~/utils/actions'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Chargement d'un jeu de données (UX-E18) : l'architecte choisit un zip, voit l'aperçu (actuel / après), confirme ; le serveur remplace TOUT le référentiel,
 * sans fusion, après avoir exporté l'existant (case cochée par défaut, le zip revient dans la réponse). Le rôle est contrôlé par le serveur.
 */
const { t, te, n } = useI18n()
const api = useApiParametrage()
const ouvert = ref(false)
const apercu = ref<Apercu | undefined>(undefined)
const contenu = ref('')
const sauvegarde = ref(true)
const envoi = ref(false)
const erreur = ref('')
const resultat = ref<Resultat | undefined>(undefined)

const ko = (o: number): number => Math.max(1, Math.round(o / 1024))
const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  erreur.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`) : t('erreur.generique')
}
const base64 = (o: Uint8Array): string => btoa(Array.from(o, (b) => String.fromCodePoint(b)).join(''))

const survol = ref(false)
const nomFichier = ref('')
const deposer = (ev: DragEvent): void => {
  survol.value = false
  const f = ev.dataTransfer?.files[0]
  if (f !== undefined) void lire(f)
}
const choisir = (ev: Event): void => {
  const f = (ev.target as HTMLInputElement).files?.[0]
  if (f !== undefined) void lire(f)
}
const lire = async (f: File): Promise<void> => {
  nomFichier.value = f.name
  erreur.value = ''
  apercu.value = undefined
  try {
    contenu.value = base64(new Uint8Array(await f.arrayBuffer()))
    apercu.value = await api.analyserJeuDonnees({ nom: f.name, contenuBase64: contenu.value })
    if (!apercu.value.valide) erreur.value = t('chargement.invalide')
  } catch (e) { dire(e) }
}
const fermer = (): void => { ouvert.value = false; apercu.value = undefined; erreur.value = ''; nomFichier.value = '' }
const remplacer = async (): Promise<void> => {
  if (envoi.value || apercu.value === undefined || !apercu.value.valide) return
  envoi.value = true
  erreur.value = ''
  try {
    const r = await api.chargerJeuDonnees({ nom: apercu.value.nom, contenuBase64: contenu.value, sauvegarde: sauvegarde.value })
    if (r.sauvegarde) declencherTelechargement(r.sauvegarde.nom, r.sauvegarde.type, octetsDepuisBase64(r.sauvegarde.contenuBase64))
    resultat.value = r
    fermer()
  } catch (e) { dire(e) } finally { envoi.value = false }
}
</script>

<template>
  <Carte :titre="t('chargement.titre')">
    <p class="aide">
      {{ t('chargement.aide') }}
    </p>
    <button
      type="button"
      class="bouton"
      @click="ouvert = true"
    >
      {{ t('chargement.ouvrir') }}
    </button>
    <p
      v-if="resultat"
      role="status"
      class="resultat"
    >
      {{ t('chargement.fait', { charges: n(resultat.charges), supprimes: n(resultat.supprimes) }) }}
      <span v-if="resultat.sauvegarde">{{ t('chargement.fait_sauvegarde', { nom: resultat.sauvegarde.nom }) }}</span>
    </p>
    <Dialogue
      v-if="ouvert"
      :titre="t('chargement.titre')"
      variante="simple"
      largeur="large"
      @ferme="fermer"
    >
      <p class="aide">
        {{ t('chargement.fenetre_aide') }}
      </p>
      <label
        class="fichier"
        :class="{ survol }"
        @dragover.prevent="survol = true"
        @dragleave="survol = false"
        @drop.prevent="deposer"
      >
        <input
          class="champ-fichier"
          type="file"
          accept=".zip,application/zip"
          @change="choisir"
        >
        <span
          class="icone"
          aria-hidden="true"
        />
        <span class="texte">
          <strong>{{ nomFichier || t('chargement.choisir') }}</strong>
          <span class="aide">{{ nomFichier ? t('chargement.changer') : t('chargement.deposer') }}</span>
        </span>
      </label>
      <template v-if="apercu && apercu.valide">
        <p>{{ t('chargement.fichier', { nom: apercu.nom, objets: n(apercu.totalApres), taille: n(ko(apercu.taille)) }) }}</p>
        <table class="tableau">
          <thead>
            <tr>
              <th /><th>{{ t('chargement.actuel') }}</th><th>{{ t('chargement.apres') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in apercu.lignes"
              :key="l.type"
            >
              <td>{{ t(`chargement.type.${l.type}`) }}</td><td>{{ n(l.avant) }}</td><td>{{ n(l.apres) }}</td>
            </tr>
            <tr>
              <th>{{ t('chargement.total') }}</th><td>{{ n(apercu.totalAvant) }}</td><td><strong>{{ n(apercu.totalApres) }}</strong></td>
            </tr>
          </tbody>
        </table>
        <p
          role="alert"
          class="avertissement"
        >
          {{ t('chargement.avertissement', { n: n(apercu.totalAvant), rejetes: apercu.rejetes }) }}
        </p>
        <label><input
          v-model="sauvegarde"
          type="checkbox"
        > {{ t('chargement.sauvegarde') }}</label>
      </template>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="fermer"
        >
          {{ t('action.annuler') }}
        </button>
        <button
          type="button"
          class="bouton danger"
          :disabled="envoi || !apercu || !apercu.valide"
          @click="remplacer"
        >
          {{ envoi ? t('chargement.en_cours') : t('chargement.remplacer') }}
        </button>
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.tableau { width: 100%; border-collapse: collapse; margin: 0.5rem 0; }
.tableau th, .tableau td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); }
.tableau thead th { background: var(--tableau-entete); }
.resultat { margin: 0.75rem 0 0; }
.fichier { position: relative; display: flex; align-items: center; gap: 0.9rem; border: 1.5px dashed var(--bordure-controle); border-radius: var(--rayon); padding: 0.9rem 1rem; margin: 0.5rem 0 0.75rem; cursor: pointer; background: var(--surface-douce); transition: border-color var(--duree-effet), background var(--duree-effet); }
.fichier:hover, .fichier.survol, .fichier:focus-within { border-color: var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); }
.champ-fichier { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
.icone { display: grid; place-items: center; width: 2.4rem; height: 2.4rem; border-radius: 50%; background: var(--couleur-accent); color: var(--couleur-sur-accent); font-size: 1.1rem; flex: none; }
.icone::before { content: '\2191'; }
.texte { display: grid; gap: 0.1rem; }
.texte .aide { margin: 0; font-size: 0.85rem; }
.avertissement { padding: 0.5rem 0.8rem; border-radius: var(--rayon-petit); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.danger { background: var(--statut-ecart); color: var(--couleur-sur-statut); }
</style>
