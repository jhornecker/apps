<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import { lireErreurApi } from '~/utils/actions'
import type { LigneLienVue, SectionVue } from '~/utils/fiches/types'
import { actionAjoutLien, corpsRetraitLien, LISTES_INVERSES, optionsAttributLien } from '~/utils/liens'
import CelluleLien from './CelluleLien.vue'

/**
 * Une section de liens de la configuration : un tableau (ID, titre, statut, attributs du lien) dans une carte. Quand le serveur
 * annonce la liste gérable (`section.gerable`), on y ajoute un lien par recherche libre et on en retire chaque ligne ; le serveur
 * reste l'autorité (rôle, état, cohérence) et `change` demande à l'écran de relire la fiche.
 */
const props = defineProps<{ section: SectionVue; idObjet?: string }>()
const emit = defineEmits<{ change: [] }>()
const api = useApi()
const ajout = ref(false)
const erreur = ref('')
const retrait = ref<string | undefined>(undefined)
const inverse = computed(() => (props.section.gerable?.inverse ? LISTES_INVERSES[props.section.cle] : undefined))
const action = computed(() => (inverse.value ? inverse.value.ajout : props.section.gerable ? actionAjoutLien(props.section.gerable.lien, props.section.gerable.cibles) : undefined))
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
const ajoute = (): void => {
  ajout.value = false
  emit('change')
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
  ...(gerable.value ? [{ cle: 'retirer', libelle: t('action.lien.colonne_actions') }] : []),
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
  <Carte :titre="titre">
    <template
      v-if="gerable"
      #action
    >
      <BoutonPlus
        :libelle="t('action.lien.ajouter')"
        @click="ajout = true"
      />
    </template>
    <p
      v-if="erreur"
      class="erreur"
      role="alert"
    >
      {{ erreur }}
    </p>
    <FormulaireCommande
      v-if="ajout && action"
      :action="action"
      :id-objet="idObjet"
      @fait="ajoute"
      @ferme="ajout = false"
    />
    <Tableau
      v-if="lignes.length > 0"
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="id"
    >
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
      <template
        v-if="gerable"
        #cell-retirer="{ ligne }"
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
    </Tableau>
    <p
      v-else
      class="aucun"
    >
      {{ t('fiche.section.aucun') }}
    </p>
  </Carte>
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
