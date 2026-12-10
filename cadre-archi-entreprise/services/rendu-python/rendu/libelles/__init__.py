"""Libellés par langue : le service traduit les codes neutres reçus de l'API."""

from . import fr, objets_fr

LANGUES = {"fr": {**fr.LIBELLES, "objet": objets_fr.OBJET}}


def libelles(langue: str) -> dict[str, dict[str, str]]:
    return LANGUES[langue]


def traduire(langue: str, categorie: str, code: str | None) -> str:
    """Libellé d'un code ; un code inconnu est affiché tel quel."""
    if code is None:
        return ""
    return libelles(langue).get(categorie, {}).get(code, code)
