<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { PARAMETRAGE_VIDE, type ParametrageApi, type PortefeuilleApi } from '~/utils/parametrage'

/**
 * Portefeuilles (L4-E01-F01) : liste du paramétrage et création d'un portefeuille (architecte). Le serveur valide (code neutre,
 * code unique) et écrit `parametrage/portefeuilles.yaml` ; cette page ne fait que présenter et envoyer.
 */
const { t, te, n } = useI18n()
const api = useApi()
const { aRole } = useSession()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const parametrage = ref<ParametrageApi>(PARAMETRAGE_VIDE)
const cache = useState<ParametrageApi | null>('parametrage-portefeuilles', () => null)

const code = ref('')
const libelle = ref('')
const proprietaire = ref('')
const instance = ref('')
const plafond = ref('')
const envoi = ref(false)
const erreur = ref('')
const confirmation = ref('')

const charger = async (): Promise<void> => {
  try {
    parametrage.value = await api.lire<ParametrageApi>('portefeuilles')
    cache.value = null
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

const texte = (v: string): string | null => (v.trim() === '' ? null : v.trim())

const creer = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  confirmation.value = ''
  if (code.value.trim() === '' || libelle.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  const borne = texte(plafond.value)
  if (borne !== null && !/^\d{1,6}$/.test(borne)) {
    erreur.value = t('erreur.validation', { champ: 'plafondP1' })
    return
  }
  envoi.value = true
  try {
    const cree = await api.ecrire<PortefeuilleApi>('commandes/creerPortefeuille', 'POST', {
      code: code.value.trim(), libelle: libelle.value.trim(), proprietaire: texte(proprietaire.value), instance: texte(instance.value), plafondP1: borne === null ? null : Number(borne),
    })
    confirmation.value = t('portefeuilles.page.cree', { libelle: cree.libelle })
    code.value = libelle.value = proprietaire.value = instance.value = plafond.value = ''
    await charger()
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}

onMounted(charger)
definirEcran({ titre: t('portefeuilles.page.titre') })
</script>

<template>
  <div class="portefeuilles">
    <Carte :titre="t('portefeuilles.page.titre')">
      <p class="aide">
        {{ t('portefeuilles.page.aide') }}
      </p>
      <Chargement v-if="etat === 'chargement'" />
      <Erreur
        v-else-if="etat === 'erreur'"
        :texte="t('portefeuilles.page.chargement_erreur')"
        @reessayer="charger"
      />
      <template v-else>
        <p
          v-if="parametrage.erreur"
          role="alert"
          class="alerte"
        >
          {{ t('portefeuilles.parametrage_invalide', { erreur: parametrage.erreur }) }}
        </p>
        <p
          v-if="parametrage.origines.length > 0"
          class="aide"
        >
          {{ t('portefeuilles.page.origines', { liste: parametrage.origines.map((o) => (te(`origine.${o}`) ? t(`origine.${o}`) : o)).join(', ') }) }}
        </p>
        <EtatVide
          v-if="parametrage.portefeuilles.length === 0"
          :texte="t('portefeuilles.page.vide')"
        />
        <table
          v-else
          class="liste"
        >
          <thead>
            <tr>
              <th>{{ t('portefeuilles.page.col.code') }}</th>
              <th>{{ t('portefeuilles.page.col.libelle') }}</th>
              <th>{{ t('portefeuilles.page.col.proprietaire') }}</th>
              <th>{{ t('portefeuilles.page.col.instance') }}</th>
              <th>{{ t('portefeuilles.page.col.plafond') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in parametrage.portefeuilles"
              :key="p.code"
            >
              <td><code>{{ p.code }}</code></td>
              <td>{{ p.libelle }}</td>
              <td>{{ p.proprietaire ?? '' }}</td>
              <td>
                <IdLink
                  v-if="p.instanceLien"
                  :id="p.instanceLien.id"
                  :titre="p.instanceLien.titre"
                />
                <template v-else>
                  {{ p.instance ?? '' }}
                </template>
              </td>
              <td>{{ p.plafondP1 === null ? '' : n(p.plafondP1) }}</td>
            </tr>
          </tbody>
        </table>
      </template>
    </Carte>

    <Carte
      v-if="aRole('architecte')"
      :titre="t('portefeuilles.page.nouveau')"
    >
      <form
        class="formulaire"
        :aria-label="t('portefeuilles.page.nouveau')"
        @submit.prevent="creer"
      >
        <label>
          {{ t('portefeuilles.page.champ.code') }}
          <input
            v-model="code"
            type="text"
            maxlength="64"
            autocomplete="off"
            spellcheck="false"
          >
        </label>
        <label>
          {{ t('portefeuilles.page.champ.libelle') }}
          <input
            v-model="libelle"
            type="text"
            maxlength="120"
          >
        </label>
        <label>
          {{ t('portefeuilles.page.champ.proprietaire') }}
          <input
            v-model="proprietaire"
            type="text"
            maxlength="120"
          >
        </label>
        <label>
          {{ t('portefeuilles.page.champ.instance') }}
          <input
            v-model="instance"
            type="text"
            maxlength="40"
          >
        </label>
        <label>
          {{ t('portefeuilles.page.champ.plafond') }}
          <input
            v-model="plafond"
            type="text"
            inputmode="numeric"
          >
        </label>
        <div class="actions">
          <button
            type="submit"
            class="bouton principal"
            :disabled="envoi"
          >
            {{ envoi ? t('portefeuilles.page.en_cours') : t('portefeuilles.page.creer') }}
          </button>
        </div>
        <p
          v-if="confirmation"
          role="status"
        >
          {{ confirmation }}
        </p>
        <p
          v-if="erreur"
          role="alert"
          class="alerte"
        >
          {{ erreur }}
        </p>
      </form>
    </Carte>
    <p
      v-else
      class="aide"
    >
      {{ t('portefeuilles.page.lecture_seule') }}
    </p>
  </div>
</template>

<style scoped>
.portefeuilles { display: grid; gap: 1.25rem; max-width: 56rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.alerte { margin: 0.75rem 0 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.liste { width: 100%; border-collapse: collapse; }
.liste th, .liste td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); }
.formulaire { display: grid; gap: 0.75rem; max-width: 28rem; }
.formulaire label { display: grid; gap: 0.25rem; }
.formulaire input { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.actions { display: flex; gap: 0.75rem; }
.bouton { font: inherit; font-size: 0.9375rem; font-weight: 500; padding: 0.45rem 0.75rem; cursor: pointer; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.bouton:disabled { opacity: 0.55; cursor: default; }
.bouton.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
</style>
