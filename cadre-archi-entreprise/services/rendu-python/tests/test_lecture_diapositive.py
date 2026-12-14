import base64
import zipfile
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.util import Cm

from rendu.app import app

client = TestClient(app)


def _png() -> bytes:
    tampon = BytesIO()
    Image.new("RGB", (40, 20), (200, 30, 30)).save(tampon, format="PNG")
    return tampon.getvalue()


def _pptx(construire) -> bytes:  # type: ignore[no-untyped-def]
    prs = Presentation()
    construire(prs)
    tampon = BytesIO()
    prs.save(tampon)
    return tampon.getvalue()


def _lire(contenu: bytes, diapositive: int = 1):  # type: ignore[no-untyped-def]
    return client.post("/lecture/diapositive", json={"pptx_base64": base64.b64encode(contenu).decode(), "diapositive": diapositive})


def _diapo_reliee(prs: Presentation) -> None:
    s = prs.slides.add_slide(prs.slide_layouts[6])
    a = s.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Cm(1), Cm(1), Cm(4), Cm(2))
    a.text_frame.text = "Portail web"
    b = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Cm(10), Cm(1), Cm(4), Cm(2))
    b.text_frame.text = "API Commandes"
    c = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Cm(10), Cm(8), Cm(4), Cm(2))
    c.text_frame.text = "Base portail"
    x = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, 0, 0, 0, 0)
    x.begin_connect(a, 3)
    x.end_connect(b, 1)
    # Connecteur simplement posé : les extrémités retombent sur les formes qui les contiennent.
    y = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Cm(12), Cm(2.5), Cm(12), Cm(8.5))


def test_formes_et_connecteurs_sont_lus() -> None:
    r = _lire(_pptx(_diapo_reliee))
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["nombre_diapositives"] == 1
    assert [f["texte"] for f in d["formes"]] == ["Portail web", "API Commandes", "Base portail"]
    assert d["formes"][0]["x"] == Cm(1) and d["formes"][0]["l"] == Cm(4)
    assert d["formes"][0]["forme"] == "rounded_rectangle"
    ids = [f["id"] for f in d["formes"]]
    assert d["connecteurs"][0] == {"depart": ids[0], "arrivee": ids[1], "texte": ""}
    assert d["connecteurs"][1]["depart"] == ids[1] and d["connecteurs"][1]["arrivee"] == ids[2]
    assert d["images"] == []


def test_une_diapositive_avec_seulement_une_image_rend_l_image() -> None:
    def construire(prs: Presentation) -> None:
        s = prs.slides.add_slide(prs.slide_layouts[6])
        s.shapes.add_picture(BytesIO(_png()), Cm(2), Cm(2), Cm(8), Cm(4))

    d = _lire(_pptx(construire)).json()
    assert d["formes"] == [] and d["connecteurs"] == []
    assert d["images"][0]["type"] == "image/png"
    assert base64.b64decode(d["images"][0]["octets_base64"]) == _png()


def test_les_formes_d_un_groupe_sont_replacees_dans_la_diapositive() -> None:
    def construire(prs: Presentation) -> None:
        s = prs.slides.add_slide(prs.slide_layouts[6])
        g = s.shapes.add_group_shape()
        g.shapes.add_shape(MSO_SHAPE.RECTANGLE, Cm(3), Cm(4), Cm(2), Cm(1)).text_frame.text = "Dans le groupe"

    d = _lire(_pptx(construire)).json()
    assert d["formes"][0]["texte"] == "Dans le groupe" and d["formes"][0]["x"] == Cm(3)


def test_numero_de_diapositive_hors_limite_est_refuse() -> None:
    r = _lire(_pptx(_diapo_reliee), 2)
    assert r.status_code == 422 and r.json() == {"erreur": "diapositive_inconnue"}


def test_fichier_illisible_est_refuse() -> None:
    assert _lire(b"pas un pptx").json() == {"erreur": "pptx_illisible"}
    r = client.post("/lecture/diapositive", json={"pptx_base64": "%%%", "diapositive": 1})
    assert r.status_code == 422 and r.json() == {"erreur": "pptx_illisible"}


def test_champ_inconnu_est_refuse() -> None:
    r = client.post("/lecture/diapositive", json={"pptx_base64": "AAAA", "diapositive": 1, "x": 1})
    assert r.status_code == 422


def test_une_archive_qui_se_decompresse_trop_est_refusee() -> None:
    tampon = BytesIO()
    with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("ppt/bombe.xml", b"\0" * (210 * 1024 * 1024))
    contenu = tampon.getvalue()
    assert len(contenu) < 1024 * 1024
    r = _lire(contenu)
    assert r.status_code == 422 and r.json() == {"erreur": "pptx_illisible"}
