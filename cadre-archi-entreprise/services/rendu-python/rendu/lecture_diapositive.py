"""Lecture d'une diapositive pptx (python-pptx) : formes, connecteurs et images incrustées. Rien n'est dessiné, rien n'est conservé."""

import base64
import zipfile
from io import BytesIO
from typing import Iterator

from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.oxml.ns import qn

from .modeles_lecture import (
    ARCHIVE_ENTREES_MAX, ARCHIVE_OCTETS_MAX, CONNECTEURS_MAX, FORMES_MAX, IMAGE_MAX, IMAGES_MAX, ConnecteurLu, DiapositiveLue, FormeLue, ImageLue,
)
from .schemas import propre


class LectureRefusee(Exception):
    """`code` : `pptx_illisible` ou `diapositive_inconnue` (renvoyé tel quel au client)."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


Boite = tuple[int, int, int, int]


def _repere(groupe) -> tuple[float, float, float, float]:  # type: ignore[no-untyped-def]
    """(échelle x, échelle y, décalage x, décalage y) du repère enfant d'un groupe vers son parent ; identité si illisible."""
    xfrm = groupe._element.grpSpPr.find(qn("a:xfrm"))
    if xfrm is None:
        return 1.0, 1.0, 0.0, 0.0
    off, ext, ch_off, ch_ext = (xfrm.find(qn(t)) for t in ("a:off", "a:ext", "a:chOff", "a:chExt"))
    if None in (off, ext, ch_off, ch_ext) or int(ch_ext.get("cx")) == 0 or int(ch_ext.get("cy")) == 0:
        return 1.0, 1.0, 0.0, 0.0
    ex, ey = int(ext.get("cx")) / int(ch_ext.get("cx")), int(ext.get("cy")) / int(ch_ext.get("cy"))
    return ex, ey, int(off.get("x")) - int(ch_off.get("x")) * ex, int(off.get("y")) - int(ch_off.get("y")) * ey


def _parcourir(formes, rep=(1.0, 1.0, 0.0, 0.0)) -> Iterator[tuple[object, Boite]]:  # type: ignore[no-untyped-def]
    """Formes à plat (groupes dépliés), avec leur boîte dans le repère de la diapositive."""
    ex, ey, dx, dy = rep
    for f in formes:
        if f.left is None or f.top is None or f.width is None or f.height is None:
            continue
        boite = (int(f.left * ex + dx), int(f.top * ey + dy), int(f.width * ex), int(f.height * ey))
        if f.shape_type == MSO_SHAPE_TYPE.GROUP:
            ex2, ey2, dx2, dy2 = _repere(f)
            yield from _parcourir(f.shapes, (ex * ex2, ey * ey2, ex * dx2 + dx, ey * dy2 + dy))
        else:
            yield f, boite


def _est_connecteur(f) -> bool:  # type: ignore[no-untyped-def]
    return f._element.tag == qn("p:cxnSp")


def _forme_de(f) -> str:  # type: ignore[no-untyped-def]
    try:
        return str(f.auto_shape_type).split(".")[-1].split(" ")[0].lower()[:40]
    except (ValueError, AttributeError):
        return "forme"


def _extremites(f, b: Boite) -> tuple[int, int, int, int]:  # type: ignore[no-untyped-def]
    """(départ x, départ y, arrivée x, arrivée y) : tient compte des retournements ; la boîte à défaut."""
    try:
        return int(f.begin_x), int(f.begin_y), int(f.end_x), int(f.end_y)
    except (AttributeError, TypeError, ValueError):
        return b[0], b[1], b[0] + b[2], b[1] + b[3]


def _contenant(point: tuple[int, int], formes: list[tuple[int, Boite]]) -> int | None:
    """Plus petite forme qui contient le point (tolérance de 1 % de marge)."""
    candidats = [(b[2] * b[3], i) for i, b in formes if b[0] <= point[0] <= b[0] + b[2] and b[1] <= point[1] <= b[1] + b[3]]
    return min(candidats)[1] if candidats else None


def _verifier_archive(contenu: bytes) -> None:
    """Un pptx est un zip que python-pptx décompresse en entier en mémoire : tailles déclarées et nombre d'entrées bornés avant
    l'ouverture (bombe de décompression). La lecture d'une entrée ne rend jamais plus que sa taille déclarée."""
    try:
        with zipfile.ZipFile(BytesIO(contenu)) as z:
            entrees = z.infolist()
    except (zipfile.BadZipFile, ValueError, OSError) as e:
        raise LectureRefusee("pptx_illisible") from e
    if len(entrees) > ARCHIVE_ENTREES_MAX or sum(i.file_size for i in entrees) > ARCHIVE_OCTETS_MAX:
        raise LectureRefusee("pptx_illisible")


def lire_diapositive(contenu: bytes, numero: int) -> DiapositiveLue:
    _verifier_archive(contenu)
    try:
        prs = Presentation(BytesIO(contenu))
        diapos = list(prs.slides)
    except Exception as e:  # noqa: BLE001 - tout fichier illisible est refusé de la même façon
        raise LectureRefusee("pptx_illisible") from e
    if numero > len(diapos):
        raise LectureRefusee("diapositive_inconnue")
    formes: list[FormeLue] = []
    boites: list[tuple[int, Boite]] = []
    connecteurs: list[ConnecteurLu] = []
    images: list[ImageLue] = []
    liens: list[tuple[int | None, int | None, tuple[int, int, int, int], str]] = []
    try:
        for f, b in _parcourir(diapos[numero - 1].shapes):
            if _est_connecteur(f):
                cnv = f._element.find(qn("p:nvCxnSpPr")).find(qn("p:cNvCxnSpPr"))
                depart, arrivee = (cnv.find(qn(t)) if cnv is not None else None for t in ("a:stCxn", "a:endCxn"))
                liens.append((
                    int(depart.get("id")) if depart is not None else None, int(arrivee.get("id")) if arrivee is not None else None,
                    _extremites(f, b), propre(f.text_frame.text.strip()) if getattr(f, "has_text_frame", False) else "",
                ))
            elif f.shape_type == MSO_SHAPE_TYPE.PICTURE:
                if len(images) < IMAGES_MAX and len(f.image.blob) <= IMAGE_MAX:
                    images.append(ImageLue(type=f.image.content_type, octets_base64=base64.b64encode(f.image.blob).decode(), x=b[0], y=b[1], l=b[2], h=b[3]))
            elif len(formes) < FORMES_MAX:
                texte = propre(f.text_frame.text.strip())[:500] if getattr(f, "has_text_frame", False) else ""
                formes.append(FormeLue(id=f.shape_id, texte=texte, x=b[0], y=b[1], l=b[2], h=b[3], forme=_forme_de(f)))
                boites.append((f.shape_id, b))
    except LectureRefusee:
        raise
    except Exception as e:  # noqa: BLE001
        raise LectureRefusee("pptx_illisible") from e
    connus = {i for i, _ in boites}
    for depart, arrivee, b, texte in liens[:CONNECTEURS_MAX]:
        # Sans accroche déclarée (connecteur simplement posé), chaque extrémité retombe sur la plus petite forme qui la contient.
        d = depart if depart in connus else _contenant((b[0], b[1]), boites)
        a = arrivee if arrivee in connus else _contenant((b[2], b[3]), boites)
        connecteurs.append(ConnecteurLu(depart=d, arrivee=a, texte=texte))
    return DiapositiveLue(
        largeur=int(prs.slide_width), hauteur=int(prs.slide_height), nombre_diapositives=len(diapos),
        formes=formes, connecteurs=connecteurs, images=images,
    )
