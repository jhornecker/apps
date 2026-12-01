import Database from 'better-sqlite3'
import { DependanceDeclaree, LotInitiative, Objet as SchemaObjet, type CibleDependance, type IniId, type Lien, type LienEntrant, type LienLot, type LotIniId, type Objet, type ObjetId, type TypeObjet } from '@cadre/domaine'
import type { DependanceEntrante, FiltreListe, FiltreLots, Index, ResumeLotInitiative, ResumeObjet } from '@cadre/application'

const VERSION_SCHEMA = 3

const SCHEMA = `
CREATE TABLE objets (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL, path TEXT NOT NULL, maj TEXT NOT NULL);
CREATE TABLE liens (source TEXT NOT NULL, cible TEXT NOT NULL, type TEXT NOT NULL, data BLOB, PRIMARY KEY (source, cible, type));
CREATE INDEX liens_cible ON liens(cible, type);
ALTER TABLE objets ADD COLUMN statut TEXT GENERATED ALWAYS AS (data ->> '$.statut') VIRTUAL;
CREATE INDEX objets_type_statut ON objets(type, statut);
CREATE VIRTUAL TABLE recherche USING fts5(id, titre, corps);
`

type LigneResume = { id: string; type: string; titre: string; statut: string }
type LigneLien = { type: string; cible: string; attributs: string | null; source?: string; sourceType?: string }

const versResume = (l: LigneResume): ResumeObjet => ({ id: l.id as ObjetId, type: l.type as TypeObjet, titre: l.titre, statut: l.statut })

const versLien = (l: LigneLien): Lien => ({ type: l.type, cible: l.cible, ...(l.attributs === null ? {} : (JSON.parse(l.attributs) as object)) }) as Lien

/** Requête FTS5 sûre : chaque mot est cité (préfixe), l'utilisateur ne peut pas injecter de syntaxe. */
const requeteFts = (texte: string): string | null => {
  const mots = texte.split(/\s+/).filter(Boolean)
  return mots.length === 0 ? null : mots.map((m) => `"${m.replaceAll(/"/g, '""')}"*`).join(' ')
}

export type OptionsIndexSqlite = {
  /** Chemin du fichier SQLite, ou `:memory:`. */
  readonly base: string
  /** Chemin du fichier de l'objet, fourni par la composition. */
  readonly cheminDe?: (objet: Objet) => string
}

export class IndexSqlite implements Index {
  readonly #db: Database.Database
  readonly #cheminDe: (objet: Objet) => string

  constructor({ base, cheminDe }: OptionsIndexSqlite) {
    this.#cheminDe = cheminDe ?? ((o) => `${o.type}/${o.id}.md`)
    this.#db = new Database(base)
    this.#db.pragma('journal_mode = WAL')
    this.#preparer()
  }

  fermer(): void {
    this.#db.close()
  }

  async indexer(objet: Objet): Promise<void> {
    this.#db.transaction(() => this.#inserer(objet))()
  }

  async retirer(id: ObjetId): Promise<void> {
    this.#db.transaction(() => this.#supprimer(id))()
  }

  async reconstruire(objets: Iterable<Objet>): Promise<void> {
    this.#db.transaction(() => {
      this.#db.exec('DELETE FROM liens; DELETE FROM objets; DELETE FROM recherche;')
      for (const o of objets) this.#inserer(o)
    })()
  }

  async lire(id: ObjetId): Promise<Objet | undefined> {
    const ligne = this.#db.prepare('SELECT json(data) AS entete FROM objets WHERE id = ?').get(id) as { entete: string } | undefined
    if (ligne === undefined) return undefined
    const corps = this.#db.prepare('SELECT corps FROM recherche WHERE rowid = (SELECT rowid FROM objets WHERE id = ?)').get(id) as { corps: string } | undefined
    const liens = await this.liensSortants(id)
    // Un index abîmé ne produit pas un objet invalide : il est traité comme absent (la commande Reindexer le reconstruit).
    const lu = SchemaObjet.safeParse({ ...(JSON.parse(ligne.entete) as object), liens, corps: corps?.corps ?? '' })
    return lu.success ? lu.data : undefined
  }

  async liensSortants(id: ObjetId): Promise<readonly Lien[]> {
    const lignes = this.#db
      .prepare('SELECT type, cible, json(data) AS attributs FROM liens WHERE source = ? ORDER BY rowid')
      .all(id) as LigneLien[]
    return lignes.map(versLien)
  }

  async liensEntrants(id: ObjetId): Promise<readonly LienEntrant[]> {
    const lignes = this.#db
      .prepare(
        `SELECT l.source AS source, o.type AS sourceType, l.type AS type, l.cible AS cible, json(l.data) AS attributs
         FROM liens l JOIN objets o ON o.id = l.source WHERE l.cible = ? AND o.type <> 'lot' ORDER BY l.source, l.type`,
      )
      .all(id) as LigneLien[]
    return lignes.map((l) => ({ source: l.source as ObjetId, sourceType: l.sourceType as TypeObjet, lien: versLien(l) }))
  }

  async lister(type: TypeObjet, filtre: FiltreListe = {}): Promise<readonly ResumeObjet[]> {
    const lignes =
      filtre.statut === undefined
        ? this.#db.prepare("SELECT id, type, data ->> '$.titre' AS titre, statut FROM objets WHERE type = ? ORDER BY id").all(type)
        : this.#db
            .prepare("SELECT id, type, data ->> '$.titre' AS titre, statut FROM objets WHERE type = ? AND statut = ? ORDER BY id")
            .all(type, filtre.statut)
    return (lignes as LigneResume[]).map(versResume)
  }

  async rechercher(texte: string): Promise<readonly ResumeObjet[]> {
    const requete = requeteFts(texte)
    if (requete === null) return []
    const lignes = this.#db
      .prepare(
        `SELECT o.id AS id, o.type AS type, o.data ->> '$.titre' AS titre, o.statut AS statut
         FROM recherche r JOIN objets o ON o.id = r.id WHERE recherche MATCH ? ORDER BY rank, o.id`,
      )
      .all(requete) as LigneResume[]
    return lignes.map(versResume)
  }

  async lots(filtre: FiltreLots = {}): Promise<readonly ResumeLotInitiative[]> {
    const conditions = ["type = 'lot'"]
    const valeurs: string[] = []
    if (filtre.initiative !== undefined) {
      conditions.push("data ->> '$.parent' = ?")
      valeurs.push(filtre.initiative)
    }
    if (filtre.statut !== undefined) {
      conditions.push('statut = ?')
      valeurs.push(filtre.statut)
    }
    const lignes = this.#db
      .prepare(`SELECT id, data ->> '$.parent' AS parent, data ->> '$.titre' AS titre, statut FROM objets WHERE ${conditions.join(' AND ')}`)
      .all(...valeurs) as { id: string; parent: string; titre: string; statut: string }[]
    return lignes
      .map((l) => ({ id: l.id as LotIniId, parent: l.parent as IniId, titre: l.titre, statut: l.statut as ResumeLotInitiative['statut'] }))
      .sort((a, b) => a.id.localeCompare(b.id, 'fr', { numeric: true }))
  }

  async lireLot(id: LotIniId): Promise<LotInitiative | undefined> {
    const ligne = this.#db.prepare("SELECT json(data) AS entete FROM objets WHERE id = ? AND type = 'lot'").get(id) as { entete: string } | undefined
    if (ligne === undefined) return undefined
    const entete = JSON.parse(ligne.entete) as { titre: string; statut: string; livrables: string | null }
    const liens = await this.liensSortantsLot(id)
    // Comme pour les objets : un index abîmé donne « absent », la commande Reindexer le reconstruit.
    const lu = LotInitiative.safeParse({ id, titre: entete.titre, statut: entete.statut, livrables: entete.livrables, liens })
    return lu.success ? lu.data : undefined
  }

  async liensSortantsLot(id: LotIniId): Promise<readonly LienLot[]> {
    const lignes = this.#db.prepare('SELECT type, cible, json(data) AS attributs FROM liens WHERE source = ? ORDER BY rowid').all(id) as LigneLien[]
    return lignes.map((l) => ({ type: l.type, cible: l.cible, ...(l.attributs === null ? {} : (JSON.parse(l.attributs) as object)) }) as LienLot)
  }

  async dependancesEntrantes(cible: CibleDependance): Promise<readonly DependanceEntrante[]> {
    const lignes = this.#db
      .prepare(
        `SELECT l.source AS source, o.type AS sourceType, o.data ->> '$.parent' AS parent, l.type AS type, l.cible AS cible, json(l.data) AS attributs
         FROM liens l JOIN objets o ON o.id = l.source WHERE l.cible = ? AND l.type = 'depend_de'`,
      )
      .all(cible) as (LigneLien & { source: string; sourceType: string; parent: string | null })[]
    return lignes
      .flatMap((l): DependanceEntrante[] => {
        // Un index abîmé n'expose pas un lien invalide : la ligne est ignorée (la commande Reindexer le reconstruit).
        const lien = DependanceDeclaree.safeParse({ type: l.type, cible: l.cible, ...(l.attributs === null ? {} : (JSON.parse(l.attributs) as object)) })
        const initiative = l.sourceType === 'lot' ? l.parent : l.source
        return lien.success && initiative !== null ? [{ source: l.source, initiative: initiative as IniId, lien: lien.data }] : []
      })
      .sort((a, b) => a.source.localeCompare(b.source, 'fr', { numeric: true }))
  }

  #preparer(): void {
    const version = this.#db.pragma('user_version', { simple: true }) as number
    if (version === VERSION_SCHEMA) return
    // Index jetable : un schéma différent est supprimé puis reconstruit depuis les fichiers.
    this.#db.exec('DROP TABLE IF EXISTS recherche; DROP TABLE IF EXISTS liens; DROP TABLE IF EXISTS objets;')
    this.#db.exec(SCHEMA)
    this.#db.pragma(`user_version = ${VERSION_SCHEMA}`)
  }

  #supprimer(id: string): void {
    // Les lots sont dérivés de leur initiative : ils partent avec elle.
    this.#db.prepare("DELETE FROM liens WHERE source IN (SELECT id FROM objets WHERE type = 'lot' AND data ->> '$.parent' = ?)").run(id)
    this.#db.prepare("DELETE FROM objets WHERE type = 'lot' AND data ->> '$.parent' = ?").run(id)
    this.#db.prepare('DELETE FROM liens WHERE source = ?').run(id)
    this.#db.prepare('DELETE FROM recherche WHERE rowid = (SELECT rowid FROM objets WHERE id = ?)').run(id)
    this.#db.prepare('DELETE FROM objets WHERE id = ?').run(id)
  }

  #inserer(objet: Objet): void {
    const { liens, corps, ...entete } = objet
    this.#supprimer(objet.id)
    const { lastInsertRowid } = this.#db
      .prepare('INSERT INTO objets (id, type, data, path, maj) VALUES (?, ?, jsonb(?), ?, ?)')
      .run(objet.id, objet.type, JSON.stringify(entete), this.#cheminDe(objet), objet.modifieLe)
    const lien = this.#db.prepare('INSERT OR REPLACE INTO liens (source, cible, type, data) VALUES (?, ?, ?, jsonb(?))')
    for (const { type, cible, ...attributs } of liens) {
      lien.run(objet.id, cible, type, Object.keys(attributs).length === 0 ? null : JSON.stringify(attributs))
    }
    // Même rowid que la ligne de `objets` : relire le corps d'un objet n'est plus un balayage de la table de recherche.
    this.#db.prepare('INSERT INTO recherche (rowid, id, titre, corps) VALUES (?, ?, ?, ?)').run(lastInsertRowid, objet.id, objet.titre, corps)
    if (objet.type === 'initiative') this.#insererLots(objet)
  }

  /** Un lot = une ligne de type `lot` (parent = initiative) et ses liens ; ni recherche, ni liens entrants. */
  #insererLots(initiative: Extract<Objet, { type: 'initiative' }>): void {
    const ligne = this.#db.prepare("INSERT INTO objets (id, type, data, path, maj) VALUES (?, 'lot', jsonb(?), ?, ?)")
    const lien = this.#db.prepare('INSERT OR REPLACE INTO liens (source, cible, type, data) VALUES (?, ?, ?, jsonb(?))')
    for (const lot of initiative.lots) {
      ligne.run(
        lot.id, JSON.stringify({ titre: lot.titre, statut: lot.statut, parent: initiative.id, livrables: lot.livrables }),
        this.#cheminDe(initiative), initiative.modifieLe,
      )
      for (const { type, cible, ...attributs } of lot.liens) {
        lien.run(lot.id, cible, type, Object.keys(attributs).length === 0 ? null : JSON.stringify(attributs))
      }
    }
  }
}
