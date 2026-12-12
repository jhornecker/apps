<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import EtatVide from '~/components/socle/EtatVide.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useTextesConnexion } from '~/composables/useTextesConnexion'
import type { LecturePersonnesApi, LignePersonneApi, RoleUtilisateur } from '~/utils/utilisateurs'
import AvatarPersonne from './AvatarPersonne.vue'
import FiltresRole from './FiltresRole.vue'
import PastilleRole from './PastilleRole.vue'

/**
 * Carte « Personnes » : filtres par rôle (compteurs servis), recherche, tableau du socle, pastille de rôle éditable et geste « Retirer l'accès » selon les
 * gestes servis. Le composant ne déduit aucun droit ; il annonce `inviter`, `changer` et `retirer`.
 */
const props = defineProps<{ lecture: LecturePersonnesApi; occupe: boolean }>()
const emit = defineEmits<{ inviter: []; changer: [id: string, role: RoleUtilisateur]; retirer: [ligne: LignePersonneApi] }>()
const { t } = useI18n()
const { derniere } = useTextesConnexion()
const role = ref<RoleUtilisateur | null>(null)
const recherche = ref('')
const ouverte = ref<string | null>(null)

const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'personne', libelle: t('utilisateurs.col.personne'), filtre: false },
  { cle: 'role', libelle: t('utilisateurs.col.role'), filtre: false, texte: (l) => String(l['role'] ?? '') },
  { cle: 'origine', libelle: t('utilisateurs.col.origine'), filtre: false, texte: (l) => String(l['origine']) },
  { cle: 'derniere', libelle: t('utilisateurs.col.derniere_connexion'), filtre: false },
  { cle: 'actions', libelle: t('utilisateurs.col.actions'), tri: false, filtre: false },
])
const visibles = computed(() => {
  const q = recherche.value.trim().toLocaleLowerCase('fr')
  return props.lecture.personnes.filter((p) => (role.value === null || p.role === role.value) && (q === '' || `${p.nom} ${p.adresse}`.toLocaleLowerCase('fr').includes(q)))
})
const lignes = computed(() => visibles.value.map((p) => ({ id: p.id, personne: p.nom, role: p.role, origine: p.origine, derniere: p.derniereConnexion ?? '', actions: '', source: p })))
const source = (ligne: Readonly<Record<string, unknown>>): LignePersonneApi => ligne['source'] as LignePersonneApi
const seule = computed(() => props.lecture.personnes.every((p) => p.moi) && props.lecture.aTraiter.length === 0)
const raison = (l: LignePersonneApi): string => {
  const r = l.gestes.retirer.raison
  if (r === 'dernier_architecte' && !l.moi) return t('utilisateurs.geste.raison_dernier_architecte_autre')
  return t(`utilisateurs.geste.raison.${r ?? 'dernier_architecte'}`)
}
</script>

<template>
  <section class="liste">
    <header class="entete">
      <h2>{{ t('utilisateurs.personnes.titre') }}</h2>
      <button
        type="button"
        class="bouton principal"
        @click="emit('inviter')"
      >
        {{ t('utilisateurs.personnes.inviter') }}
      </button>
    </header>
    <FiltresRole
      :total="lecture.total"
      :filtres="lecture.filtres"
      :choisi="role"
      @choisir="(r) => (role = r)"
    />
    <label
      v-if="!seule"
      class="recherche"
    >
      <span class="cache">{{ t('utilisateurs.personnes.filtre_etiquette') }}</span>
      <input
        v-model="recherche"
        type="search"
        :placeholder="t('utilisateurs.personnes.filtre')"
      >
    </label>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="id"
      lisible
      :tri-initial="{ cle: 'personne', sens: 'asc' }"
      :classe-ligne="(l) => (ouverte === l['id'] ? 'ouvert' : undefined)"
    >
      <template #cell-personne="{ ligne }">
        <span class="pers">
          <AvatarPersonne
            :nom="source(ligne).nom"
            :moi="source(ligne).moi"
          />
          <span>
            <span class="pn">{{ source(ligne).nom }}<span
              v-if="source(ligne).moi"
              class="vous"
            >{{ t('utilisateurs.personnes.vous') }}</span></span>
            <span class="pm">{{ source(ligne).adresse }}</span>
          </span>
        </span>
      </template>
      <template #cell-role="{ ligne }">
        <PastilleRole
          :ligne="source(ligne)"
          :roles="lecture.roles"
          :occupe="occupe"
          @choisir="(r) => emit('changer', source(ligne).id, r)"
          @ouvert="(o) => (ouverte = o ? source(ligne).id : null)"
        />
      </template>
      <template #cell-origine="{ ligne }">
        {{ t(`utilisateurs.origine.${source(ligne).origine}`) }}
      </template>
      <template #cell-derniere="{ ligne }">
        <span :class="{ sec: source(ligne).derniereConnexion === null }">{{ derniere(source(ligne), lecture.maintenant) }}</span>
      </template>
      <template #cell-actions="{ ligne }">
        <span class="droite">
          <button
            v-if="source(ligne).gestes.retirer.permis"
            type="button"
            class="geste"
            :aria-label="t('utilisateurs.geste.retirer', { nom: source(ligne).nom })"
            :disabled="occupe"
            @click="emit('retirer', source(ligne))"
          >
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            ><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle
              cx="9"
              cy="7"
              r="4"
            /><path d="M17 11h6" /></svg>
          </button>
          <Infobulle
            v-else
            :titre="raison(source(ligne))"
            :focalisable="false"
            alignement="droite"
          >
            <button
              type="button"
              class="geste"
              aria-disabled="true"
              :aria-label="t('utilisateurs.geste.retirer', { nom: source(ligne).nom })"
              :data-raison="source(ligne).gestes.retirer.raison"
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              ><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle
                cx="9"
                cy="7"
                r="4"
              /><path d="M17 11h6" /></svg>
            </button>
          </Infobulle>
        </span>
      </template>
    </Tableau>
    <EtatVide
      v-if="seule"
      :titre="t('utilisateurs.personnes.vide_titre')"
      :texte="t('utilisateurs.personnes.vide_texte')"
    >
      <template #action>
        <button
          type="button"
          class="bouton principal"
          @click="emit('inviter')"
        >
          {{ t('utilisateurs.personnes.inviter_une') }}
        </button>
      </template>
    </EtatVide>
  </section>
</template>

<style scoped>
.liste { padding: 1.25rem 1.5rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); min-width: 0; }
.entete { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; margin-bottom: 0.75rem; }
h2 { margin: 0; font-size: 1.0625rem; }
.recherche { display: block; margin-bottom: 0.9rem; }
.recherche input { width: 20rem; max-width: 100%; padding: 0.4rem 0.7rem; font: inherit; font-size: 0.9375rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.pers { display: flex; align-items: center; gap: 0.75rem; }
.pn { display: block; font-weight: 600; line-height: 1.25; }
.vous { margin-left: 0.35rem; font-weight: 500; font-size: 0.75rem; color: var(--texte-secondaire); }
.pm { display: block; font-size: 0.8125rem; color: var(--texte-secondaire); line-height: 1.25; }
.sec { color: var(--texte-secondaire); }
.droite { display: flex; justify-content: flex-end; }
.geste { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; color: var(--texte-secondaire); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); cursor: pointer; }
.geste:hover:not([aria-disabled='true']):not(:disabled) { color: var(--texte-ecart); border-color: var(--texte-ecart); }
.geste[aria-disabled='true'] { opacity: 0.4; cursor: not-allowed; }
:deep(td), :deep(th) { vertical-align: middle; }
:deep(.ligne.ouvert > *) { background: var(--tableau-survol); }
:deep(.ligne.ouvert > :first-child) { box-shadow: inset 3px 0 0 var(--couleur-accent); }
</style>
