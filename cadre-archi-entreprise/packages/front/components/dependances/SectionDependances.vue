<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import FormulaireDependance from './FormulaireDependance.vue'
import LigneDependance from './LigneDependance.vue'
import { lireErreurApi } from '~/utils/actions'
import type { DependanceApi, DependancesInitiativeApi } from '~/utils/dependances'

/**
 * « Dépend de » et « requis par » d'une initiative et de chacun de ses lots (fiche et onglet Lots). Tout est calculé par le serveur sur la
 * composition affichée ; un clic ouvre la cible. Rien ne bloque : on déclare, le serveur signale. Les gestes suivent `modifiable`.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const api = useApi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<DependancesInitiativeApi | undefined>(undefined)
const formulaire = ref(false)
const erreur = ref('')
const occupe = ref(false)

const charger = async (): Promise<void> => {
  try {
    donnees.value = await api.lire<DependancesInitiativeApi>(`objets/${encodeURIComponent(props.id)}/dependances`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => { etat.value = 'chargement'; formulaire.value = false; void charger() })

const vide = computed(() => (donnees.value?.noeuds ?? []).every((n) => n.dependDe.length === 0 && n.requisPar.length === 0))
const fait = async (): Promise<void> => {
  formulaire.value = false
  await charger()
}
const retirer = async (d: DependanceApi): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire('commandes/retirerDependance', 'POST', { source: d.source, cible: d.cible })
    await charger()
  } catch (e) {
    const err = lireErreurApi(e)
    erreur.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}

/** « Confirmer » : la dépendance proposée par l'assistant est redéclarée telle quelle, sans la marque « à confirmer ». */
const confirmer = async (d: DependanceApi): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire('commandes/declarerDependance', 'POST', { source: d.source, cible: d.cible, nature: d.nature, criticite: d.criticite, justification: d.justification, livrableAttendu: d.livrableAttendu, aConfirmer: false })
    await charger()
  } catch (e) {
    const err = lireErreurApi(e)
    erreur.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !donnees"
    @reessayer="charger"
  />
  <Carte
    v-else
    :titre="t('dependances.titre')"
  >
    <template #action>
      <BoutonPlus
        v-if="donnees.modifiable"
        :libelle="t('dependances.ajouter')"
        @click="formulaire = true"
      />
    </template>
    <FormulaireDependance
      v-if="formulaire"
      :initiative="id"
      :noeuds="donnees.noeuds"
      @fait="fait"
      @annule="formulaire = false"
    />
    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
    <EtatVide
      v-if="vide"
      :titre="t('dependances.vide')"
      :texte="''"
    />
    <template v-else>
      <section
        v-for="n in donnees.noeuds.filter((x) => x.dependDe.length > 0 || x.requisPar.length > 0)"
        :key="n.noeud"
        class="noeud"
      >
        <h3>
          <code>{{ n.noeud }}</code> {{ n.titre }}
        </h3>
        <h4>{{ t('dependances.depend_de') }}</h4>
        <ul
          v-if="n.dependDe.length > 0"
          class="liste"
        >
          <LigneDependance
            v-for="d in n.dependDe"
            :key="d.id"
            :dependance="d"
            sens="depend_de"
            :modifiable="donnees.modifiable"
            @retirer="retirer"
            @confirmer="confirmer"
          />
        </ul>
        <p
          v-else
          class="aucune"
        >
          {{ t('dependances.aucune_depend_de') }}
        </p>
        <h4>{{ t('dependances.requis_par') }}</h4>
        <ul
          v-if="n.requisPar.length > 0"
          class="liste"
        >
          <LigneDependance
            v-for="d in n.requisPar"
            :key="d.id"
            :dependance="d"
            sens="requis_par"
          />
        </ul>
        <p
          v-else
          class="aucune"
        >
          {{ t('dependances.aucune_requis_par') }}
        </p>
      </section>
    </template>
  </Carte>
</template>

<style scoped>
.noeud { display: grid; gap: 0.25rem; margin-top: 0.75rem; }
h3, h4 { margin: 0; }
h4 { font-size: 0.85rem; color: var(--texte-secondaire); text-transform: uppercase; letter-spacing: 0.03em; }
.liste { list-style: none; margin: 0; padding: 0; }
.aucune { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
