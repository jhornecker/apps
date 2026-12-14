"""Lecture d'une diapositive pptx (python-pptx) : formes, connecteurs et images incrustées. Rien n'est dessiné, rien n'est conservé."""

import base64
import zipfile
from io import BytesIO
from typing import Iterator

from pptx import Presentation
from pptx.enum.dml import MSO_FILL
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


# Tolérance de rattachement d'une extrémité libre : 0,3 pouce. Un libellé de trait : zone de texte à 0,2 pouce du milieu au plus.
TOLERANCE_EMU = 274_320
DISTANCE_LIBELLE_EMU = 182_880

TRAITS = {"line", "straightconnector1"}
FLECHES_PLEINES = {
    "rightarrow": ("avant", 0), "stripedrightarrow": ("avant", 0), "notchedrightarrow": ("avant", 0), "leftarrow": ("avant", 180),
    "uparrow": ("avant", 270), "downarrow": ("avant", 90), "leftrightarrow": ("deux", 0), "updownarrow": ("deux", 90),
}


def _est_connecteur(f) -> bool:  # type: ignore[no-untyped-def]
    return f._element.tag == qn("p:cxnSp")


def _geometrie(f) -> str:  # type: ignore[no-untyped-def]
    """Géométrie prédéfinie (`prst`) en minuscules, vide si absente."""
    sp_pr = f._element.find(qn("p:spPr"))
    geom = sp_pr.find(qn("a:prstGeom")) if sp_pr is not None else None
    return (geom.get("prst") or "").lower() if geom is not None else ""


def _est_trait(geometrie: str) -> bool:
    return geometrie in TRAITS or geometrie.startswith(("bentconnector", "curvedconnector"))


def _forme_de(f) -> str:  # type: ignore[no-untyped-def]
    try:
        return str(f.auto_shape_type).split(".")[-1].split(" ")[0].lower()[:40]
    except (ValueError, AttributeError):
        return "forme"


def _retournements(f) -> tuple[bool, bool]:  # type: ignore[no-untyped-def]
    sp_pr = f._element.find(qn("p:spPr"))
    xfrm = sp_pr.find(qn("a:xfrm")) if sp_pr is not None else None
    if xfrm is None:
        return False, False
    return xfrm.get("flipH") in ("1", "true"), xfrm.get("flipV") in ("1", "true")


def _pointes(f) -> tuple[bool, bool]:  # type: ignore[no-untyped-def]
    """(pointe au début du tracé, pointe à la fin) d'après `a:ln/a:headEnd` et `a:tailEnd` (type absent ou `none` : pas de pointe)."""
    sp_pr = f._element.find(qn("p:spPr"))
    ln = sp_pr.find(qn("a:ln")) if sp_pr is not None else None
    if ln is None:
        return False, False
    return tuple(  # type: ignore[return-value]
        (e := ln.find(qn(t))) is not None and e.get("type", "none") != "none" for t in ("a:headEnd", "a:tailEnd")
    )


def _segment(b: Boite, f, geometrie: str) -> tuple[tuple[int, int], tuple[int, int]]:  # type: ignore[no-untyped-def]
    """(début, fin) du tracé dans le repère de la diapositive, retournements pris en compte. Flèche pleine : de la base vers la pointe."""
    x, y, w, h = b
    flip_h, flip_v = _retournements(f)
    if geometrie in FLECHES_PLEINES:
        _, angle = FLECHES_PLEINES[geometrie]
        cx, cy = x + w // 2, y + h // 2
        debut, fin = {0: ((x, cy), (x + w, cy)), 180: ((x + w, cy), (x, cy)), 90: ((cx, y), (cx, y + h)), 270: ((cx, y + h), (cx, y))}[angle]
        horizontal = angle in (0, 180)
        if flip_h and horizontal:
            debut, fin = (x + w - (debut[0] - x), debut[1]), (x + w - (fin[0] - x), fin[1])
        if flip_v and not horizontal:
            debut, fin = (debut[0], y + h - (debut[1] - y)), (fin[0], y + h - (fin[1] - y))
        return debut, fin
    x0, x1 = (x + w, x) if flip_h else (x, x + w)
    y0, y1 = (y + h, y) if flip_v else (y, y + h)
    return (x0, y0), (x1, y1)


def _sens_des_pointes(f, geometrie: str) -> str:  # type: ignore[no-untyped-def]
    """`avant` : pointe à la fin du tracé ; `arriere` : pointe au début ; `deux` ; `aucun`."""
    if geometrie in FLECHES_PLEINES:
        return FLECHES_PLEINES[geometrie][0]
    debut, fin = _pointes(f)
    return "deux" if debut and fin else "avant" if fin else "arriere" if debut else "aucun"


def _libre(f) -> bool:  # type: ignore[no-untyped-def]
    """Zone de texte libre : zone de texte sans fond ni contour."""
    nv = f._element.find(qn("p:nvSpPr"))
    cnv = nv.find(qn("p:cNvSpPr")) if nv is not None else None
    if cnv is None or cnv.get("txBox") not in ("1", "true"):
        return False
    try:
        return f.fill.type in (None, MSO_FILL.BACKGROUND) and f.line.fill.type in (None, MSO_FILL.BACKGROUND)
    except (AttributeError, TypeError, NotImplementedError):
        return True


def _distance(point: tuple[int, int], b: Boite) -> float:
    """Distance du point au rectangle (0 s'il est dedans)."""
    dx = max(b[0] - point[0], 0, point[0] - (b[0] + b[2]))
    dy = max(b[1] - point[1], 0, point[1] - (b[1] + b[3]))
    return (dx * dx + dy * dy) ** 0.5


def _cadres(formes: list[tuple[int, Boite]]) -> set[int]:
    """Formes qui en contiennent entièrement une autre : cadres de regroupement, jamais cible d'une proximité."""
    return {
        i for i, b in formes
        if any(j != i and b[0] <= c[0] and b[1] <= c[1] and c[0] + c[2] <= b[0] + b[2] and c[1] + c[3] <= b[1] + b[3] and c[2] * c[3] < b[2] * b[3] for j, c in formes)
    }


def _contenant(point: tuple[int, int], formes: list[tuple[int, Boite]], tolerance: int = TOLERANCE_EMU) -> int | None:
    """Forme à laquelle rattacher une extrémité libre : la plus petite forme (hors grand cadre) qui la contient, sinon la plus proche à
    `tolerance` EMU au plus, sinon, à défaut de mieux, le plus petit cadre qui la contient."""
    cadres = _cadres(formes)
    simples = [(i, b) for i, b in formes if i not in cadres]
    proches = sorted((_distance(point, b), b[2] * b[3], i) for i, b in simples if _distance(point, b) <= tolerance)
    if proches:
        return proches[0][2]
    dans = sorted((b[2] * b[3], i) for i, b in formes if i in cadres and _distance(point, b) == 0)
    return dans[0][1] if dans else None


def _libelle_voisin(milieu: tuple[int, int], libres: list[tuple[Boite, str]]) -> str:
    """Texte de la zone de texte libre la plus proche du milieu du trait, à `DISTANCE_LIBELLE_EMU` au plus."""
    proches = sorted((_distance(milieu, b), i) for i, (b, t) in enumerate(libres) if t != "" and _distance(milieu, b) <= DISTANCE_LIBELLE_EMU)
    return libres[proches[0][1]][1][:500] if proches else ""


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
    boites: list[tuple[int, Boite]] = []  # formes auxquelles un trait peut se rattacher (zones de texte libres exclues)
    libres: list[tuple[Boite, str]] = []
    connecteurs: list[ConnecteurLu] = []
    images: list[ImageLue] = []
    traits: list[tuple[int | None, int | None, tuple[int, int], tuple[int, int], str, str]] = []
    try:
        for f, b in _parcourir(diapos[numero - 1].shapes):
            geometrie = _geometrie(f)
            if _est_connecteur(f) or _est_trait(geometrie) or geometrie in FLECHES_PLEINES:
                accroches: list[int | None] = [None, None]
                if _est_connecteur(f):
                    cnv = f._element.find(qn("p:nvCxnSpPr")).find(qn("p:cNvCxnSpPr"))
                    accroches = [int(e.get("id")) if e is not None else None for e in (cnv.find(qn(t)) if cnv is not None else None for t in ("a:stCxn", "a:endCxn"))]
                debut, fin = _segment(b, f, geometrie)
                sens = _sens_des_pointes(f, geometrie)
                if sens == "arriere":  # pointe au début : le flux va de la fin vers le début du tracé
                    debut, fin, accroches, sens = fin, debut, accroches[::-1], "avant"
                texte = propre(f.text_frame.text.strip()) if getattr(f, "has_text_frame", False) else ""
                traits.append((accroches[0], accroches[1], debut, fin, sens, texte))
            elif f.shape_type == MSO_SHAPE_TYPE.PICTURE:
                if len(images) < IMAGES_MAX and len(f.image.blob) <= IMAGE_MAX:
                    images.append(ImageLue(type=f.image.content_type, octets_base64=base64.b64encode(f.image.blob).decode(), x=b[0], y=b[1], l=b[2], h=b[3]))
            elif len(formes) < FORMES_MAX:
                texte = propre(f.text_frame.text.strip())[:500] if getattr(f, "has_text_frame", False) else ""
                formes.append(FormeLue(id=f.shape_id, texte=texte, x=b[0], y=b[1], l=b[2], h=b[3], forme=_forme_de(f)))
                if _libre(f):
                    libres.append((b, texte))
                else:
                    boites.append((f.shape_id, b))
    except LectureRefusee:
        raise
    except Exception as e:  # noqa: BLE001
        raise LectureRefusee("pptx_illisible") from e
    connus = {i for i, _ in boites}
    for depart, arrivee, p0, p1, sens, texte in traits[:CONNECTEURS_MAX]:
        # Sans accroche déclarée (trait simplement posé), chaque extrémité se rattache à la forme la plus proche, à tolérance près.
        d = depart if depart in connus else _contenant(p0, boites)
        a = arrivee if arrivee in connus else _contenant(p1, boites)
        voisin = "" if texte else _libelle_voisin(((p0[0] + p1[0]) // 2, (p0[1] + p1[1]) // 2), libres)
        connecteurs.append(ConnecteurLu(
            depart=d, arrivee=a, texte=texte, sens=sens, texte_voisin=voisin,  # type: ignore[arg-type]
            liaison_depart="accroche" if depart in connus else "proximite" if d is not None else "aucune",
            liaison_arrivee="accroche" if arrivee in connus else "proximite" if a is not None else "aucune",
        ))
    return DiapositiveLue(
        largeur=int(prs.slide_width), hauteur=int(prs.slide_height), nombre_diapositives=len(diapos),
        formes=formes, connecteurs=connecteurs, images=images,
    )
