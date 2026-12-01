<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import { lireErreurApi } from '~/utils/actions'
import type { LigneLienVue, SectionVue } from '~/utils/fiches/types'
import { construireCorps, creationVisible, type ActionConfig } from '~/utils/actions'
import { actionAjoutLien, avecCible, champCible, corpsRetraitLien, LISTES_INVERSES, optionsAttributLien } from '~/utils/liens'
import CelluleLien from './CelluleLien.vue'

/**
 * Une section de liens de la configuration : un tableau (ID, titre, statut, attributs du lien) dans une carte. Quand le serveur
 * annonce la liste gérable (`section.gerable`), on y ajoute un lien par recherche libre et on en retire chaque ligne ; le serveur
 * reste l'autorité (rôle, état, cohérence) et `change` demande à l'écran de relire la fiche.
 */
const props = defineProps<{ section: SectionVue; idObjet?: string }>()
const emit = defineEmits<{ change: [] }>()
const api = useApi()
const { etat: session } = useSession()
const { actives: extensions } = useExtensions()
const formulaire = ref<ActionConfig | undefined>(undefined)
const erreur = ref('')
const retrait = ref<string | undefined>(undefined)
const inverse = computed(() => (props.section.gerable?.inverse ? LISTES_INVERSES[props.section.cle] : undefined))
const action = computed(() => {
  if (inverse.value) return inverse.value.ajout
  if (props.section.gerable) return actionAjoutLien(props.section.gerable.lien, props.section.gerable.cibles)
  return undefined
})
const gerable = computed(() => props.section.gerable !== undefined && props.idObjet !== undefined)

/** Colonnes d'attributs énumérés ou booléens d'une liste gérable : ce sont des cellules à changer d'un clic (jamais celles d'une liste inverse ou en lecture seule). */
const colonnesEditables = computed(() =>
  gerable.value && !inverse.value ? props.section.colonnes.filter((c) => (c.format === 'code' || c.format === 'oui_non') && optionsAttributLien(props.section.gerable?.lien ?? '', c.cle) !== undefined) : [],
)
const retirer = async (cible: string): Promise<void> => {
  if (!props.section.gerable || props.idObjet === undefined || retrait.value !== undefined) return
  retrait.value = cible
  erreur.value = ''
  try {
    if (inverse.value) await api.ecrire(`commandes/${inverse.value.commandeRetrait}`, 'POST', inverse.value.corpsRetrait(props.idObjet, cible))
    else await api.ecrire('commandes/gererLien', 'POST', corpsRetraitLien(props.idObjet, props.section.gerable.lien, cible))
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: '' }) : t('action.lien.erreur_retrait')
  } finally {
    retrait.value = undefined
  }
}
const termine = (): void => {
  formulaire.value = undefined
  emit('change')
}
/** Le « + » ouvre l'écran de recherche commun, sur les types et statuts de la cible de l'action. */
const ajoutConfig = computed(() => {
  const a = action.value
  const c = a === undefined ? undefined : champCible(a)
  if (!gerable.value || a === undefined || c?.types === undefined) return undefined
  // Créer l'objet à lier s'il n'existe pas : une création par type de cible que l'utilisateur a le droit de créer.
  const creations = c.types.flatMap((type) => {
    const cr = creationVisible(type, session.value.roles, extensions.value)
    return cr === undefined ? [] : [{ libelle: t(`action.titre.${cr.cle}`), action: cr }]
  })
  return { libelle: t('action.lien.ajouter'), recherche: { titre: te(`action.titre.${a.cle}`) ? t(`action.titre.${a.cle}`) : a.cle, types: c.types, statuts: c.statuts, creations } }
})
/** Cible choisie : la commande part directement si le lien n'a pas d'attribut à saisir, sinon le formulaire ne demande que les attributs. */
const apresChoix = async (cible: { id: string }): Promise<void> => {
  const a = action.value
  if (a === undefined || props.idObjet === undefined) return
  erreur.value = ''
  const reduite = avecCible(a, cible.id)
  if (reduite.champs.length > 0) {
    formulaire.value = reduite
    return
  }
  try {
    await api.ecrire(`commandes/${reduite.commande}`, 'POST', construireCorps(reduite, {}, props.idObjet).corps)
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  }
}
const { t, te } = useI18n()
const formater = useFormatChamp()
const { libelleStatut } = useI18nStatut()

const titre = computed(() => {
  const cle = `fiche.section.${props.section.cle}`
  return te(cle) ? t(cle) : t('fiche.section.inconnue', { type: props.section.cle })
})
const colonnes = computed<Colonne[]>(() => [
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'titre', libelle: t('fiche.champ.titre') },
  { cle: 'statut', libelle: t('fiche.champ.statut'), texte: (l) => String(l['statutTexte'] ?? '') },
  ...props.section.colonnes.map((c) => ({ cle: `c_${c.cle}`, libelle: t(`fiche.champ.${c.cle}`) })),
])
const lignes = computed(() =>
  props.section.lignes.map((l: LigneLienVue) => ({
    id: l.id,
    titre: l.titre ?? t('fiche.section.introuvable'),
    statut: l.statut,
    atteignables: l.atteignables,
    lien: l.lien,
    type: l.type,
    statutTexte: l.statut && l.type ? libelleStatut(l.type, l.statut) : '',
    ...Object.fromEntries(l.champs.map((c) => [`c_${c.cle}`, formater(c)])),
  })),
)
</script>

<template>
  <ListeGeree
    :titre="titre"
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="id"
    :ajout="ajoutConfig"
    :vide="{ titre: t('fiche.section.aucun') }"
    :deja-pris="lignes.map((l) => l.id)"
    @choisi="apresChoix"
  >
    <template #avant>
      <p
        v-if="erreur"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
      <FormulaireCommande
        v-if="formulaire"
        :action="formulaire"
        :id-objet="idObjet"
        @fait="termine"
        @ferme="formulaire = undefined"
      />
    </template>
    <template #cell-id="{ valeur }">
      <IdLink :id="String(valeur)" />
    </template>
    <template
      v-for="c in section.colonnes.filter((x) => x.format === 'texte')"
      :key="c.cle"
      #[`cell-c_${c.cle}`]="{ valeur }"
    >
      <TexteAvecIds :texte="String(valeur ?? '')" />
    </template>
    <template
      v-for="c in colonnesEditables"
      :key="`ed-${c.cle}`"
      #[`cell-c_${c.cle}`]="{ ligne, valeur }"
    >
      <CelluleLien
        :id-objet="String(idObjet)"
        :lien="ligne['lien'] as never"
        :attribut="c.cle"
        :libelle="String(valeur ?? '')"
        :code="c.code ?? c.cle"
        @change="emit('change')"
      />
    </template>
    <template #cell-statut="{ ligne }">
      <MenuStatut
        v-if="ligne['statut'] && ligne['type']"
        :id="String(ligne['id'])"
        :type="ligne['type'] as never"
        :statut="String(ligne['statut'])"
        :atteignables="ligne['atteignables'] as readonly string[]"
        @change="emit('change')"
      />
    </template>
    <template
      v-if="gerable"
      #gestes="{ ligne }"
    >
      <button
        v-if="!ligne['c_issue']"
        type="button"
        class="btn-lien btn-retirer"
        :aria-label="t('action.lien.retirer_libelle', { id: String(ligne['id']) })"
        :disabled="retrait !== undefined"
        @click="retirer(String(ligne['id']))"
      >
        {{ t('action.lien.retirer') }}
      </button>
    </template>
  </ListeGeree>
</template>

<style scoped>
.aucun { margin: 0; color: var(--texte-secondaire); }
.erreur { margin: 0 0 0.5rem; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
.btn-lien {
  background: none;
  border: 1px solid var(--bordure);
  border-radius: var(--rayon-petit);
  color: var(--couleur-accent);
  cursor: pointer;
  font: inherit;
  padding: 0.125rem 0.625rem;
}
.btn-lien:hover:not(:disabled) { background: var(--surface-douce); }
.btn-lien:disabled { cursor: default; opacity: 0.6; }
</style>
