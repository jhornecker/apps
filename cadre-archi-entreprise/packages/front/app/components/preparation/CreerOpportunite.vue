<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiParametrage } from '~/api/parametrage'
import { useApiBudget } from '~/api/budget'
import { useApiEnjeux } from '~/api/enjeux'
import { corpsLienEnjeu } from '~/utils/enjeux-servis'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { QUESTIONS_QUALIFICATION } from '~/utils/a-completer'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import { AXES_VALEUR, brouillonValeurDe, type AxeValeur, type InitiativeValeur } from '~/utils/valeur'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * « Créer une opportunité » (UX-E40, maquette `wizards-porteur/maquettes/index.html`) : cinq étapes (quoi, pourquoi, combien et quand, qualification, récapitulatif) qui remplacent
 * le formulaire à deux champs. Rien n'est écrit avant « Créer l'initiative » ; la création enchaîne des commandes qui existent déjà : `creerInitiative`, `noterValeur` (notes, taille,
 * valeur attendue), `repondreQualification` (une par réponse). Objectifs servis : lien direct vers l'enjeu opérationnel (`gererLien`). Applications touchées : lien `touche` (`gererLien`). Pas encore : schéma. Entrées « idée » et « document » : à venir.
 */
/** `fiche` : « Compléter la demande d'opportunité » rouvre le même parcours sur l'initiative existante, prérempli, à la première étape incomplète ; on y écrit
 * ce qui a changé (mêmes commandes, plus `modifierObjet` et le retrait des liens). Sans `fiche`, c'est la création. */
const props = defineProps<{ fiche?: FicheVue | undefined }>()
const emit = defineEmits<{ ferme: []; cree: [id: string]; fait: [] }>()
const { t, te } = useI18n()
const { nombre } = useFormat()
const objets = useApiObjets()
const parametrageApi = useApiParametrage()
const enjeuxApi = useApiEnjeux()
const { erreur, executer, envoi } = useEnvoi({ generique: 'preparation.creation.erreur' })
const { etat: session } = useSession()

/** Ordre voulu par le porteur (18 déc.) : Quoi, Que fait-on ? (ex-Qualification), Pourquoi, Combien et quand, Récapitulatif. */
const ETAPES = ['quoi', 'qualification', 'pourquoi', 'combien', 'recap'] as const
const etape = ref(0)
const titre = ref('')
const description = ref('')
const portefeuille = ref('')
const sponsor = ref('')
const categorie = ref('nouveau_produit')
const notes = ref<Partial<Record<AxeValeur, number>>>({})
const valeurAttendue = ref('')
const taille = ref<number | null>(null)
const demarrage = ref('')
const duree = ref('')
const reponses = ref<Record<string, string>>({})
const nsp = ref<Record<string, boolean>>({})
const portefeuilles = ref<readonly { id: string; libelle?: string; nom?: string }[]>([])
const sponsors = ref<readonly string[]>([])
const cree = ref<{ id: string } | null>(null)
/** Objectifs servis : les enjeux opérationnels actifs de l'arbre (codes O1.1… servis par le serveur), un ou deux choisis ; liés à la création par `gererLien` (lien direct `sert`). */
const objectifs = ref<readonly { id: string; code: string; titre: string }[]>([])
const choisis = ref<string[]>([])
/** Applications touchées (facultatif, maquette index.html) : choisies dans la liste des applications ; liées à la création par `gererLien` (lien `touche`). */
const applications = ref<readonly { id: string; titre: string }[]>([])
const applisChoisies = ref<string[]>([])
/** Recherche libre : on tape, le navigateur filtre la liste ; un nom reconnu (titre ou identifiant) devient une puce, le champ se vide. */
const rechercheAppli = ref('')
const ajouterAppli = (): void => {
  const v = rechercheAppli.value.trim().toLowerCase()
  if (v === '') return
  const a = applications.value.find((x) => x.titre.toLowerCase() === v || x.id.toLowerCase() === v)
  if (a === undefined) return
  if (!applisChoisies.value.includes(a.id)) applisChoisies.value = [...applisChoisies.value, a.id]
  rechercheAppli.value = ''
}
/** Sponsor / direction : liste des directions avec recherche libre. Le Paramétrage n'a pas encore de liste des directions : la liste est simulée
 * (directions du jeu de démonstration et sponsors déjà saisis), signalé à l'écran. Une valeur tapée qui n'y est pas est gardée et ajoutée à la liste. */
const DIRECTIONS_SIMULEES: readonly string[] = ['Direction générale', 'Direction commerciale', 'Direction financière', 'Direction du support', 'DSI', 'RSSI']
const ajouterSponsor = (): void => { const v = sponsor.value.trim(); sponsor.value = v; if (v !== '' && !sponsors.value.includes(v)) sponsors.value = [...sponsors.value, v].sort((a, b) => a.localeCompare(b, 'fr')) }
const retirerAppli = (id: string): void => { applisChoisies.value = applisChoisies.value.filter((x) => x !== id) }
const titreAppli = (id: string): string => applications.value.find((x) => x.id === id)?.titre ?? id
const basculerObjectif = (id: string): void => { choisis.value = choisis.value.includes(id) ? choisis.value.filter((x) => x !== id) : [...choisis.value, id] }

onMounted(async () => {
  try {
    const a = await enjeuxApi.lireArbreEnjeux()
    objectifs.value = a.strategiques.flatMap((st) => st.operationnels.filter((o) => o.statut !== 'abandonne').map((o) => ({ id: o.id, code: o.code, titre: o.titre })))
  } catch { objectifs.value = [] }
  try { applications.value = (await objets.listerObjets<{ id: string; titre?: string }>({ type: 'application' })).map((x) => ({ id: x.id, titre: x.titre ?? x.id })) } catch { applications.value = [] }
  // Nuage coût × valeur de la première campagne de l'exercice par défaut (même lecture que l'écran d'arbitrage) ; sans campagne, le projet est placé seul.
  try {
    const budget = useApiBudget()
    const ex = (await budget.listerExercices()).campagneParDefaut
    const camp = ex === null ? undefined : (await budget.lireSynthesesCampagnes({ exercice: ex })).campagnes[0]?.campagne
    if (camp !== undefined) initiatives.value = (await budget.lireCoutValeurCampagne({ campagne: camp, portefeuille: null })).points.map((x) => ({ portefeuille: x.portefeuille ?? '', coutK: x.cout / 1000, valeur: x.valeur }))
  } catch { initiatives.value = [] }
  try { portefeuilles.value = (await parametrageApi.lirePortefeuilles()).portefeuilles as never } catch { portefeuilles.value = [] }
  try {
    const l = await objets.listerObjets<{ id: string; titre?: string; statut?: string; sponsor?: string }>({ type: 'initiative' })
    existantes.value = l.map((x) => ({ id: x.id, titre: x.titre ?? '', statut: x.statut ?? '' }))
    sponsors.value = [...new Set([...DIRECTIONS_SIMULEES, ...l.map((x) => x.sponsor).filter((x): x is string => typeof x === 'string' && x !== '')])].sort((a, b) => a.localeCompare(b, 'fr'))
  } catch { sponsors.value = [...DIRECTIONS_SIMULEES] }
  if (props.fiche !== undefined) preremplir(props.fiche)
})
/** Valeurs de départ de l'initiative reprise : on n'écrit ensuite que ce qui change. */
const depart = ref<{ titre: string; description: string; portefeuille: string; sponsor: string; categorie: string; demarrage: string; duree: string; objectifs: string[]; applis: string[]; reponses: Record<string, string>; valeur: string } | null>(null)
const signatureValeur = (): string => JSON.stringify([notes.value, taille.value, valeurAttendue.value.trim()])
const preremplir = (f: FicheVue): void => {
  const b = f.brut
  const texte = (k: string): string => (typeof b[k] === 'string' ? b[k] as string : '')
  titre.value = f.titre ?? texte('titre')
  description.value = texte('corps')
  portefeuille.value = texte('portefeuille')
  sponsor.value = texte('sponsor')
  if (texte('categorie') !== '') categorie.value = texte('categorie')
  demarrage.value = texte('dateSouhaitee') || texte('demarrage')
  duree.value = typeof b['dureeTrimestres'] === 'number' ? String(b['dureeTrimestres']) : ''
  const liens = (b['liens'] ?? []) as readonly { type?: string; cible?: string }[]
  choisis.value = liens.filter((l) => l.type === 'sert' && typeof l.cible === 'string' && l.cible.startsWith('ENJ-')).map((l) => l.cible as string)
  applisChoisies.value = liens.filter((l) => l.type === 'touche' && typeof l.cible === 'string' && l.cible.startsWith('APP-')).map((l) => l.cible as string)
  const v = brouillonValeurDe(b as InitiativeValeur)
  notes.value = Object.fromEntries(Object.entries(v.notes).filter(([, n]) => n !== null)) as Partial<Record<AxeValeur, number>>
  taille.value = v.taille
  valeurAttendue.value = v.valeurAttendue
  const qualif = (b['qualification'] ?? {}) as Readonly<Record<string, { reponse?: string | null } | undefined>>
  reponses.value = Object.fromEntries(QUESTIONS_QUALIFICATION.map((q) => [q, (qualif[q]?.reponse ?? '').trim()]))
  depart.value = { titre: titre.value, description: description.value, portefeuille: portefeuille.value, sponsor: sponsor.value, categorie: categorie.value, demarrage: demarrage.value, duree: duree.value, objectifs: [...choisis.value], applis: [...applisChoisies.value], reponses: { ...reponses.value }, valeur: signatureValeur() }
  // Première étape incomplète : questions sans réponse, puis objectifs ou notes, puis taille ; sinon le récapitulatif.
  etape.value = titre.value.trim() === '' ? 0 : restantes.value > 0 ? 1 : choisis.value.length === 0 || Object.keys(notes.value).length < 4 ? 2 : taille.value === null ? 3 : 4
}
/** Reprise d'une initiative : une seule modification des champs (l'empreinte change après), puis liens, valeur et réponses qui ont bougé. */
const enregistrerReprise = async (f: FicheVue): Promise<void> => {
  const d = depart.value
  if (d === null) return
  const ok = await executer(async () => {
    const champs: Record<string, unknown> = {}
    if (titre.value.trim() !== d.titre) champs['titre'] = titre.value.trim()
    if (description.value.trim() !== d.description) champs['corps'] = description.value.trim()
    if (portefeuille.value !== d.portefeuille && portefeuille.value !== '') champs['portefeuille'] = portefeuille.value
    if (sponsor.value.trim() !== d.sponsor) champs['sponsor'] = sponsor.value.trim()
    if (categorie.value !== d.categorie) champs['categorie'] = categorie.value
    if (demarrage.value !== d.demarrage && demarrage.value !== '') champs['dateSouhaitee'] = demarrage.value
    if (Object.keys(champs).length > 0) await objets.modifierObjet({ id: f.id, champs, ...(f.empreinte ? { empreinte: f.empreinte } : {}) })
    for (const e of choisis.value.filter((x) => !d.objectifs.includes(x))) await objets.gererLien(corpsLienEnjeu(f.id, e, 'ajouter'))
    for (const e of d.objectifs.filter((x) => !choisis.value.includes(x))) await objets.gererLien(corpsLienEnjeu(f.id, e, 'retirer'))
    for (const a of applisChoisies.value.filter((x) => !d.applis.includes(x))) await objets.gererLien({ id: f.id, action: 'ajouter', lien: { type: 'touche', cible: a, nature: 'modifie' } })
    for (const a of d.applis.filter((x) => !applisChoisies.value.includes(x))) await objets.gererLien({ id: f.id, action: 'retirer', lien: { type: 'touche', cible: a, nature: 'modifie' } })
    if (signatureValeur() !== d.valeur) await objets.noterValeur({ id: f.id, ...notes.value, taille: taille.value, valeurAttendue: valeurAttendue.value.trim() === '' ? null : valeurAttendue.value.trim() })
    for (const q of QUESTIONS_QUALIFICATION) {
      const rep = DEDUITES[q] !== undefined ? reponseDeduite(q) : (reponses.value[q] ?? '').trim()
      if (rep === '' || rep === (d.reponses[q] ?? '')) continue
      await objets.repondreQualification({ id: f.id, question: q, reponse: rep, source: 'saisie', valide: true })
    }
  })
  if (ok) emit('fait')
}

/** Mots significatifs d'un texte (5 lettres et plus, sans accents) : base des rapprochements simulés ci-dessous. */
const mots = (x: string): Set<string> => new Set(x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((m) => m.length >= 5))
const communs = (a: Set<string>, b: Set<string>): number => [...a].filter((m) => b.has(m)).length
/** Titre voisin (maquette) : une initiative existante qui partage un mot significatif avec le titre. Rapprochement simulé côté écran (pas de recherche de doublons au serveur). */
const existantes = ref<readonly { id: string; titre: string; statut: string }[]>([])
const voisine = computed(() => {
  const m = mots(titre.value)
  if (m.size === 0) return null
  return [...existantes.value].map((x) => ({ x, n: communs(m, mots(x.titre)) })).filter((y) => y.n > 0).sort((a, b) => b.n - a.n)[0]?.x ?? null
})
/** Applications que Cadre propose (maquette) : celles dont le nom partage un mot avec le titre ou la description. Simulé côté écran. */
const applisProposees = computed(() => {
  const m = mots(`${titre.value} ${description.value}`)
  if (m.size === 0) return []
  return applications.value.filter((a) => !applisChoisies.value.includes(a.id) && communs(m, mots(a.titre)) > 0).slice(0, 3)
})
const TAILLES: readonly number[] = [1, 2, 3, 5, 8]
/** « Où il se place » (maquette) : petit nuage coût × valeur des initiatives du portefeuille, et le projet au milieu de sa fourchette de taille. Indicatif, rien n'est stocké. */
const initiatives = ref<readonly { portefeuille: string; coutK: number; valeur: number | null }[]>([])
const MILIEU_K: Readonly<Record<number, number>> = { 1: 30, 2: 100, 3: 275, 5: 700, 8: 1300 }
const xCout = (c: number): number => 20 + Math.min(1, Math.max(0, Math.log10(Math.max(c, 20) / 20) / Math.log10(80))) * 210
const yValeur = (v: number): number => 135 - (v - 1) / 4 * 120
const nuage = computed(() => {
  const places = initiatives.value.filter((x) => x.valeur !== null && x.coutK > 0)
  const duPf = places.filter((x) => x.portefeuille === portefeuille.value)
  return (duPf.length > 0 ? duPf : places).map((x) => ({ x: xCout(x.coutK), y: yValeur(x.valeur as number) }))
})
const moi = computed(() => (taille.value === null || niveau.value === null ? null : { x: xCout(MILIEU_K[taille.value] ?? 275), y: yValeur(niveau.value) }))
const quadrant = computed(() => { if (taille.value === null || niveau.value === null) return ''; const c = MILIEU_K[taille.value] ?? 275; return niveau.value >= 3 ? (c < 300 ? 'quick_win' : 'majeur') : (c < 300 ? 'petit_gain' : 'questionner') })
const niveau = computed(() => {
  const v = Object.values(notes.value)
  return v.length === 0 ? null : Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10
})
const trimestres = computed(() => {
  const d = new Date()
  const base = d.getFullYear() * 4 + Math.floor(d.getMonth() / 3)
  return Array.from({ length: 8 }, (_, i) => `${Math.floor((base + i) / 4)}-T${((base + i) % 4) + 1}`)
})
/** Questions qui n'ont pas besoin d'être reposées : sponsor, nature et applications viennent de « Quoi », le problème ou l'objectif de « Pourquoi ». */
const DEDUITES: Readonly<Record<string, { etape: 'quoi' | 'pourquoi'; champ: string }>> = {
  sponsor: { etape: 'quoi', champ: 'sponsor' }, nature: { etape: 'quoi', champ: 'nature' },
  integrations: { etape: 'quoi', champ: 'applis' }, enjeu: { etape: 'pourquoi', champ: 'objectifs' },
}
/** Réponse de qualification tirée d'une autre étape, écrite à la création (le sponsor et la nature sont déjà des champs de l'initiative). */
const reponseDeduite = (q: string): string => {
  if (q === 'integrations') return applisChoisies.value.map(titreAppli).join(', ')
  if (q === 'enjeu') return [valeurAttendue.value.trim(), objectifs.value.filter((o) => choisis.value.includes(o.id)).map((o) => `${o.code} · ${o.titre}`).join(' ; ')].filter((x) => x !== '').join(' — ')
  return ''
}
const nbReponses = computed(() => QUESTIONS_QUALIFICATION.filter((q) => DEDUITES[q] !== undefined || (reponses.value[q] ?? '').trim() !== '').length)
const restantes = computed(() => QUESTIONS_QUALIFICATION.filter((q) => DEDUITES[q] === undefined && (reponses.value[q] ?? '').trim() === '').length)
const manque = computed(() => {
  const m: { libelle: string; plusTard?: boolean }[] = []
  if (choisis.value.length === 0) m.push({ libelle: t('preparation.creation.reste_objectifs') })
  const n = 4 - Object.keys(notes.value).length
  if (n > 0) m.push({ libelle: t('preparation.creation.reste_valeur', { n }) })
  if (taille.value === null) m.push({ libelle: t('preparation.creation.reste_taille') })
  if (restantes.value > 0) m.push({ libelle: t('preparation.creation.reste_qualif', { n: restantes.value }) })
  m.push({ libelle: t('preparation.creation.reste_avis'), plusTard: true }, { libelle: t('preparation.creation.reste_inscription'), plusTard: true })
  return m
})
const nomPortefeuille = (id: string): string => { const p = portefeuilles.value.find((x) => x.id === id); return p === undefined ? '—' : (p.libelle ?? p.nom ?? p.id) }
const peutAvancer = computed(() => etape.value > 0 || titre.value.trim() !== '')
const lignes = computed(() => [
  [t('preparation.creation.ligne_titre'), titre.value || '—'],
  [t('preparation.creation.ligne_portefeuille'), portefeuille.value === '' ? '—' : nomPortefeuille(portefeuille.value)],
  [t('preparation.creation.ligne_sponsor'), sponsor.value || '—'],
  [t('preparation.creation.ligne_porteur'), t('preparation.creation.vous', { nom: session.value.nom ?? '—' })],
  [t('preparation.creation.objectifs'), choisis.value.length === 0 ? '—' : objectifs.value.filter((o) => choisis.value.includes(o.id)).map((o) => `${o.code} · ${o.titre}`).join(' ; ')],
  [t('preparation.creation.ligne_valeur'), niveau.value === null ? '—' : `${nombre(niveau.value)} / 5`],
  [t('preparation.creation.ligne_taille'), taille.value === null ? '—' : `${t(`preparation.chiffrage.tailles.${taille.value}`)} (${t(`preparation.chiffrage.fourchettes.${taille.value}`)})`],
  [t('preparation.creation.ligne_demarrage'), `${demarrage.value === '' ? t('preparation.creation.a_dater') : libelleTrimestre(demarrage.value)} · ${duree.value === '' ? t('preparation.creation.duree_precisee') : t('preparation.creation.trimestre', { n: Number(duree.value) }, Number(duree.value))}`],
  [t('preparation.creation.ligne_qualif'), t('preparation.creation.qualif_compte', { n: nbReponses.value })],
])
const precedent = (): void => { etape.value = Math.max(0, etape.value - 1) }
const suivant = async (): Promise<void> => {
  if (etape.value < ETAPES.length - 1) { etape.value += 1; return }
  await creer()
}
/** Frise cliquable : on va directement à une étape (le titre reste obligatoire pour quitter la première). */
const allerA = (i: number): void => { if (i === 0 || titre.value.trim() !== '') etape.value = i }
/** « Enregistrer et quitter » : crée l'initiative avec ce qui est saisi, à n'importe quelle étape ; le reste se complète dans la fiche. */
const creer = async (): Promise<void> => {
  if (props.fiche !== undefined) { await enregistrerReprise(props.fiche); return }
  const ok = await executer(async () => {
    const r = await objets.executerCommande<{ id: string }>('creerInitiative', {
      titre: titre.value.trim(), categorie: categorie.value,
      ...(sponsor.value === '' ? {} : { sponsor: sponsor.value }), ...(portefeuille.value === '' ? {} : { portefeuille: portefeuille.value }),
      ...(demarrage.value === '' ? {} : { dateSouhaitee: demarrage.value }), ...(duree.value === '' ? {} : { dureeTrimestres: Number(duree.value) }),
      ...(description.value.trim() === '' ? {} : { corps: description.value.trim() }),
    })
    cree.value = { id: r.id }
    for (const e of choisis.value) await objets.gererLien(corpsLienEnjeu(r.id, e, 'ajouter'))
    for (const app of applisChoisies.value) await objets.gererLien({ id: r.id, action: 'ajouter', lien: { type: 'touche', cible: app, nature: 'modifie' } })
    if (Object.keys(notes.value).length > 0 || taille.value !== null || valeurAttendue.value.trim() !== '') {
      await objets.noterValeur({ id: r.id, ...notes.value, taille: taille.value, valeurAttendue: valeurAttendue.value.trim() === '' ? null : valeurAttendue.value.trim() })
    }
    for (const q of QUESTIONS_QUALIFICATION) {
      const rep = DEDUITES[q] !== undefined ? reponseDeduite(q) : (reponses.value[q] ?? '').trim()
      if (rep === '') continue
      await objets.repondreQualification({ id: r.id, question: q, reponse: rep, source: 'saisie', valide: true })
    }
  })
  if (ok && cree.value !== null) emit('cree', cree.value.id)
}
</script>

<template>
  <Dialogue
    :titre="fiche === undefined ? t('preparation.creation.titre') : t('preparation.creation.titre_reprise', { id: fiche.id })"
    variante="tiroir"
    largeur="plein"
    voile
    croix
    @ferme="emit('ferme')"
  >
    <div
      class="wz"
      data-testid="creer-opportunite"
    >
      <div
        class="carte"
        style="border: 0"
      >
        <header style="border: 0; padding-left: 0">
          <h2>{{ t('preparation.creation.titre') }}</h2>
          <span class="pill">{{ t('preparation.creation.saisie') }}</span>
          <ol
            class="etapes"
            style="margin-left: auto"
          >
            <li
              v-for="(e, i) in ETAPES"
              :key="e"
              :aria-current="i === etape ? 'step' : undefined"
              :class="{ fait: i < etape }"
            >
              <button
                type="button"
                :disabled="i !== 0 && titre.trim() === ''"
                @click="allerA(i)"
              >
                <b>{{ i < etape ? '✓' : i + 1 }}</b>{{ t(`preparation.creation.etapes.${e}`) }}
              </button>
            </li>
          </ol>
        </header>
        <MessageErreur :message="erreur" />

        <!-- 1 Quoi -->
        <div
          v-if="etape === 0"
          class="corps"
        >
          <div>
            <label
              class="k"
              for="wz-titre"
            >{{ t('preparation.creation.titre_champ') }} *</label>
            <input
              id="wz-titre"
              v-model="titre"
              type="text"
              :placeholder="t('preparation.creation.titre_ex')"
            >
            <span
              v-if="voisine !== null"
              class="aide"
            >{{ t('preparation.creation.voisin', { id: voisine.id, titre: voisine.titre, statut: te(`statut.initiative.${voisine.statut}`) ? t(`statut.initiative.${voisine.statut}`).toLowerCase() : voisine.statut }) }}</span>
          </div>
          <div>
            <label
              class="k"
              for="wz-desc"
            >{{ t('preparation.creation.quoi') }}</label>
            <textarea
              id="wz-desc"
              v-model="description"
              :placeholder="t('preparation.creation.quoi_ex')"
            />
          </div>
          <div class="deux">
            <div>
              <label
                class="k"
                for="wz-pf"
              >{{ t('preparation.creation.portefeuille') }}</label>
              <select
                id="wz-pf"
                v-model="portefeuille"
              >
                <option value="">
                  {{ t('preparation.creation.choisir') }}
                </option>
                <option
                  v-for="p in portefeuilles"
                  :key="p.id"
                  :value="p.id"
                >
                  {{ p.libelle ?? p.nom ?? p.id }}
                </option>
              </select>
              <div class="aide">
                {{ t('preparation.creation.portefeuille_aide') }}
              </div>
            </div>
            <div>
              <label
                class="k"
                for="wz-sp"
              >{{ t('preparation.creation.sponsor') }}</label>
              <input
                id="wz-sp"
                v-model="sponsor"
                type="text"
                list="wz-sp-liste"
                autocomplete="off"
                :placeholder="t('preparation.creation.sponsor_rechercher')"
                @change="ajouterSponsor"
              >
              <datalist id="wz-sp-liste">
                <option
                  v-for="x in sponsors"
                  :key="x"
                  :value="x"
                />
              </datalist>
              <div class="aide">
                {{ t('preparation.creation.sponsor_aide') }} {{ t('preparation.creation.sponsor_simule') }}
              </div>
            </div>
          </div>
          <div class="deux">
            <div>
              <span class="k">{{ t('preparation.creation.porteur') }}</span><span
                class="pill"
                style="font-size: 0.85rem"
              >{{ t('preparation.creation.vous', { nom: session.nom ?? '—' }) }}</span>
            </div>
            <div>
              <span class="k">{{ t('preparation.creation.nature') }}</span>
              <div class="puces">
                <button
                  v-for="c in ['nouveau_produit', 'evolution', 'remplacement', 'tactique']"
                  :key="c"
                  type="button"
                  class="puce"
                  :aria-pressed="categorie === c"
                  @click="categorie = c"
                >
                  {{ t(`preparation.creation.categorie.${c}`) }}
                </button>
              </div>
            </div>
          </div>
          <div>
            <span class="k">{{ t('preparation.creation.applis') }}</span>
            <div class="puces">
              <button
                v-for="a in applisChoisies"
                :key="a"
                type="button"
                class="puce"
                aria-pressed="true"
                @click="retirerAppli(a)"
              >
                {{ titreAppli(a) }}
              </button>
              <input
                v-model="rechercheAppli"
                type="text"
                list="wz-applis-liste"
                autocomplete="off"
                data-testid="creer-recherche-appli"
                :aria-label="t('preparation.creation.applis_rechercher')"
                :placeholder="t('preparation.creation.applis_rechercher')"
                @input="ajouterAppli"
                @keydown.enter.prevent="ajouterAppli"
              >
              <datalist id="wz-applis-liste">
                <option
                  v-for="x in applications.filter((y) => !applisChoisies.includes(y.id))"
                  :key="x.id"
                  :value="x.titre"
                />
              </datalist>
            </div>
            <div
              v-if="applisProposees.length > 0"
              class="puces"
            >
              <span class="aide">{{ t('preparation.creation.applis_proposees') }}</span>
              <button
                v-for="a in applisProposees"
                :key="a.id"
                type="button"
                class="puce"
                @click="applisChoisies = [...applisChoisies, a.id]"
              >
                {{ a.titre }}
              </button>
            </div>
          </div>
        </div>

        <!-- 3 Pourquoi -->
        <div
          v-else-if="etape === 2"
          class="corps"
        >
          <div>
            <span class="k">{{ t('preparation.creation.objectifs') }}</span><div class="aide">
              {{ t('preparation.creation.objectifs_aide') }}
            </div>
            <div class="puces">
              <button
                v-for="o in objectifs"
                :key="o.id"
                type="button"
                class="puce"
                :aria-pressed="choisis.includes(o.id)"
                @click="basculerObjectif(o.id)"
              >
                {{ o.code }} · {{ o.titre }}
              </button>
              <span
                v-if="objectifs.length === 0"
                class="m petit"
              >{{ t('preparation.creation.objectifs_aucun') }}</span>
            </div>
          </div>
          <div>
            <span class="k">{{ t('preparation.creation.valeur') }}</span>
            <div
              v-for="a in AXES_VALEUR"
              :key="a"
              class="axe"
            >
              <b>{{ t(`preparation.valeur.axe.${a}`) }}</b>
              <span
                class="notes"
                role="group"
                :aria-label="t(`preparation.valeur.axe.${a}`)"
              >
                <button
                  v-for="n in [1, 2, 3, 4, 5]"
                  :key="n"
                  type="button"
                  :aria-pressed="notes[a] === n"
                  @click="notes[a] = n"
                >{{ n }}</button>
              </span>
              <small>{{ t(`preparation.valeur.axe.aide_${a}`) }}</small>
            </div>
          </div>
          <div class="encart">
            <span
              class="k"
              style="margin: 0"
            >{{ t('preparation.creation.niveau') }}</span>
            <span class="gros">{{ niveau === null ? '—' : `${nombre(niveau)} / 5` }}</span>
            <span class="petit m">{{ niveau === null ? t('preparation.creation.niveau_vide') : t('preparation.creation.niveau_n', { n: Object.keys(notes).length }) }}</span>
          </div>
          <div>
            <label
              class="k"
              for="wz-va"
            >{{ t('preparation.creation.valeur_phrase') }}</label>
            <textarea
              id="wz-va"
              v-model="valeurAttendue"
              :placeholder="t('preparation.creation.valeur_ex')"
            />
          </div>
        </div>

        <!-- 4 Combien, quand -->
        <div
          v-else-if="etape === 3"
          class="corps"
        >
          <div>
            <span class="k">{{ t('preparation.creation.taille') }}</span>
            <div
              class="aide"
              style="margin: 0 0 0.5rem"
            >
              {{ t('preparation.creation.taille_aide') }}
            </div>
            <div class="tailles">
              <button
                v-for="n in TAILLES"
                :key="n"
                type="button"
                class="taille"
                :aria-pressed="taille === n"
                @click="taille = n"
              >
                <b>{{ t(`preparation.chiffrage.tailles.${n}`) }}</b><span>{{ t(`preparation.chiffrage.fourchettes.${n}`) }}</span>
              </button>
            </div>
          </div>
          <div class="deux">
            <div>
              <label
                class="k"
                for="wz-trim"
              >{{ t('preparation.creation.demarrage') }}</label>
              <select
                id="wz-trim"
                v-model="demarrage"
              >
                <option value="">
                  {{ t('preparation.creation.pas_connu') }}
                </option>
                <option
                  v-for="q in trimestres"
                  :key="q"
                  :value="q"
                >
                  {{ libelleTrimestre(q) }}
                </option>
              </select>
            </div>
            <div>
              <label
                class="k"
                for="wz-dur"
              >{{ t('preparation.creation.duree') }}</label>
              <select
                id="wz-dur"
                v-model="duree"
              >
                <option value="">
                  {{ t('preparation.creation.pas_connue') }}
                </option>
                <option
                  v-for="n in [1, 2, 3, 4]"
                  :key="n"
                  :value="String(n)"
                >
                  {{ t('preparation.creation.trimestre', { n }, n) }}
                </option>
              </select>
            </div>
          </div>
          <div class="encart place">
            <div class="texte-place">
              <span
                class="k"
                style="margin: 0"
              >{{ t('preparation.creation.place.titre') }}</span>
              <span class="petit">{{ taille === null ? t('preparation.creation.place.vide_taille') : niveau === null ? t('preparation.creation.place.vide_valeur') : t('preparation.creation.place.texte', { taille: t(`preparation.chiffrage.tailles.${taille}`), fourchette: t(`preparation.chiffrage.fourchettes.${taille}`), valeur: nombre(niveau), quadrant: t(`preparation.creation.place.${quadrant}`), portefeuille: portefeuille === '' ? t('preparation.creation.place.son_portefeuille') : nomPortefeuille(portefeuille) }) }}</span>
            </div>
            <svg
              viewBox="0 0 245 152"
              role="img"
              :aria-label="t('preparation.creation.place.graphe')"
            >
              <line
                x1="20"
                y1="15"
                x2="20"
                y2="135"
                class="axe"
              />
              <line
                x1="20"
                y1="135"
                x2="235"
                y2="135"
                class="axe"
              />
              <line
                x1="20"
                :y1="yValeur(3)"
                x2="235"
                :y2="yValeur(3)"
                class="seuil"
              />
              <text
                x="232"
                y="148"
                text-anchor="end"
              >{{ t('preparation.creation.place.cout') }}</text>
              <text
                x="24"
                y="12"
              >{{ t('preparation.creation.place.valeur') }}</text>
              <circle
                v-for="(p, i) in nuage"
                :key="i"
                :cx="p.x"
                :cy="p.y"
                r="4"
                class="autre"
              />
              <circle
                v-if="moi !== null"
                :cx="moi.x"
                :cy="moi.y"
                r="7"
                class="moi"
              />
            </svg>
          </div>
        </div>

        <!-- 2 Que fait-on ? (ex-Qualification) -->
        <div
          v-else-if="etape === 1"
          class="corps"
        >
          <p
            class="m petit"
            style="margin: 0"
          >
            {{ t('preparation.creation.qualif') }} <b>{{ t('preparation.creation.qualif_compte', { n: nbReponses }) }}</b>
          </p>
          <div
            v-for="q in QUESTIONS_QUALIFICATION"
            :key="q"
            class="q"
          >
            <label
              class="k"
              :for="`wz-q-${q}`"
              style="margin: 0"
            >{{ t(`preparation.creation.q.${q}`) }}</label>
            <div class="ligne">
              <span
                v-if="DEDUITES[q]"
                class="deduit"
              >{{ t(DEDUITES[q]?.etape === 'pourquoi' ? 'preparation.creation.repondu_plus_loin' : 'preparation.creation.deja_repondu', { etape: t(`preparation.creation.etapes.${DEDUITES[q]?.etape}`), source: t(`preparation.creation.champ_deduit.${DEDUITES[q]?.champ}`) }) }}</span>
              <template v-else>
                <input
                  :id="`wz-q-${q}`"
                  v-model="reponses[q]"
                  type="text"
                  :placeholder="t('preparation.creation.reponse')"
                  :disabled="nsp[q]"
                >
                <label class="case"><input
                  v-model="nsp[q]"
                  type="checkbox"
                  @change="reponses[q] = ''"
                > {{ t('preparation.creation.nsp') }}</label>
              </template>
            </div>
          </div>
        </div>

        <!-- 5 Récapitulatif -->
        <div
          v-else
          class="corps"
        >
          <div
            class="deux"
            style="align-items: start"
          >
            <div>
              <h3 style="margin-bottom: 0.5rem">
                {{ t('preparation.creation.recap_titre') }}
              </h3>
              <table>
                <tbody>
                  <tr
                    v-for="[a, b] in lignes"
                    :key="a"
                  >
                    <td>{{ a }}</td><td>{{ b }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style="display: grid; gap: 0.6rem">
              <h3>{{ t('preparation.creation.reste_titre') }}</h3>
              <ul class="manque">
                <li
                  v-for="m in manque"
                  :key="m.libelle"
                >
                  <span>{{ m.libelle }}</span><span :class="['pill', m.plusTard === true ? '' : 'att']">{{ t(m.plusTard === true ? 'preparation.creation.plus_tard' : 'preparation.creation.a_completer') }}</span>
                </li>
              </ul>
              <p
                class="petit m"
                style="margin: 0"
              >
                {{ t('preparation.creation.reste_note') }}
              </p>
            </div>
          </div>
        </div>

        <div class="pied">
          <button
            type="button"
            class="btn"
            :disabled="etape === 0"
            @click="precedent"
          >
            {{ t('preparation.precedent') }}
          </button>
          <span
            class="m petit"
            style="margin-right: auto"
          >{{ t('preparation.creation.etape', { n: etape + 1 }) }}</span>
          <button
            type="button"
            class="btn l"
            @click="emit('ferme')"
          >
            {{ t('preparation.creation.annuler') }}
          </button>
          <button
            v-if="etape < 4"
            type="button"
            class="btn l"
            :disabled="envoi || titre.trim() === ''"
            data-testid="creer-quitter"
            @click="creer"
          >
            {{ t('preparation.enregistrer_quitter') }}
          </button>
          <button
            type="button"
            class="btn p"
            :disabled="envoi || !peutAvancer"
            data-testid="creer-suivant"
            @click="suivant"
          >
            {{ etape === 4 ? (fiche === undefined ? t('preparation.creation.creer') : t('preparation.creation.enregistrer')) : t('preparation.creation.suivant') }}
          </button>
        </div>
      </div>
    </div>
  </Dialogue>
</template>
