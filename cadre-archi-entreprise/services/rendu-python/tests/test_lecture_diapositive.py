import base64
import zipfile
from io import BytesIO

from fastapi.testclient import TestClient
from PIL import Image
from pptx import Presentation
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.oxml.ns import qn
from pptx.oxml import parse_xml
from pptx.util import Cm, Inches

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
    assert d["connecteurs"][0] == {
        "depart": ids[0], "arrivee": ids[1], "texte": "", "sens": "aucun", "liaison_depart": "accroche", "liaison_arrivee": "accroche", "texte_voisin": "",
    }
    assert d["connecteurs"][1]["depart"] == ids[1] and d["connecteurs"][1]["arrivee"] == ids[2]
    assert d["connecteurs"][1]["liaison_depart"] == "proximite" and d["connecteurs"][1]["liaison_arrivee"] == "proximite"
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


def _pointe(trait, debut: str | None = None, fin: str | None = None) -> None:  # type: ignore[no-untyped-def]
    """Pointe de flèche (`a:headEnd` au début du tracé, `a:tailEnd` à la fin)."""
    sp_pr = trait._element.find(qn("p:spPr"))
    ln = sp_pr.find(qn("a:ln"))
    if ln is None:
        ln = parse_xml('<a:ln xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"/>')
        sp_pr.append(ln)
    for nom, type_ in (("headEnd", debut), ("tailEnd", fin)):
        if type_ is not None:
            ln.append(parse_xml(f'<a:{nom} xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" type="{type_}"/>'))


def _deux_boites(s):  # type: ignore[no-untyped-def]
    a = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1), Inches(1), Inches(2), Inches(1))
    a.text_frame.text = "Source"
    b = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(6), Inches(1), Inches(2), Inches(1))
    b.text_frame.text = "Cible"
    return a, b


def _lire_diapo(construire):  # type: ignore[no-untyped-def]
    r = _lire(_pptx(lambda prs: construire(prs.slides.add_slide(prs.slide_layouts[6]))))
    assert r.status_code == 200, r.text
    return r.json()


def test_pointe_a_la_fin_donne_le_sens_avant() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        a, b = _deux_boites(s)
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, 0, 0, 0, 0)
        t.begin_connect(a, 3)
        t.end_connect(b, 1)
        _pointe(t, fin="triangle")

    d = _lire_diapo(construire)
    ids = [f["id"] for f in d["formes"]]
    assert d["connecteurs"][0]["sens"] == "avant"
    assert (d["connecteurs"][0]["depart"], d["connecteurs"][0]["arrivee"]) == (ids[0], ids[1])


def test_pointe_au_debut_retourne_la_fleche() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        a, b = _deux_boites(s)
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, 0, 0, 0, 0)
        t.begin_connect(a, 3)
        t.end_connect(b, 1)
        _pointe(t, debut="triangle")

    c = _lire_diapo(construire)["connecteurs"][0]
    d = _lire_diapo(construire)
    ids = [f["id"] for f in d["formes"]]
    assert c["sens"] == "avant"
    assert (c["depart"], c["arrivee"]) == (ids[1], ids[0])
    assert c["liaison_depart"] == "accroche" and c["liaison_arrivee"] == "accroche"


def test_deux_pointes_sont_signalees() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        a, b = _deux_boites(s)
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, 0, 0, 0, 0)
        t.begin_connect(a, 3)
        t.end_connect(b, 1)
        _pointe(t, debut="triangle", fin="arrow")

    d = _lire_diapo(construire)
    ids = [f["id"] for f in d["formes"]]
    c = d["connecteurs"][0]
    assert c["sens"] == "deux" and (c["depart"], c["arrivee"]) == (ids[0], ids[1])


def test_pointe_de_type_none_n_est_pas_une_pointe() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        a, b = _deux_boites(s)
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(3), Inches(1.5), Inches(6), Inches(1.5))
        _pointe(t, debut="none", fin="none")

    assert _lire_diapo(construire)["connecteurs"][0]["sens"] == "aucun"


def test_extremite_a_un_dixieme_de_pouce_se_rattache_par_proximite() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        _deux_boites(s)
        # Part à 0,1 pouce à droite de « Source » et s'arrête à 0,1 pouce à gauche de « Cible ».
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(3.1), Inches(1.5), Inches(5.9), Inches(1.5))
        _pointe(t, fin="triangle")
        # Trop loin de toute forme (2 pouces).
        s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(4), Inches(4), Inches(5), Inches(4))

    d = _lire_diapo(construire)
    ids = [f["id"] for f in d["formes"]]
    c = d["connecteurs"][0]
    assert (c["depart"], c["arrivee"]) == (ids[0], ids[1])
    assert c["liaison_depart"] == "proximite" and c["liaison_arrivee"] == "proximite"
    libre = d["connecteurs"][1]
    assert libre["depart"] is None and libre["liaison_depart"] == "aucune" and libre["arrivee"] is None


def test_la_proximite_prefere_la_petite_forme_au_grand_cadre_et_ignore_les_zones_de_texte() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        cadre = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.5), Inches(0.5), Inches(9), Inches(3))
        cadre.text_frame.text = "Zone réseau"
        a, b = _deux_boites(s)
        # Zone de texte libre juste à côté de la fin du trait : jamais une cible.
        z = s.shapes.add_textbox(Inches(3.2), Inches(1.6), Inches(1), Inches(0.4))
        z.text_frame.text = "note"
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, Inches(3.15), Inches(1.5), Inches(5.9), Inches(1.5))
        _pointe(t, fin="triangle")

    d = _lire_diapo(construire)
    ids = {f["texte"]: f["id"] for f in d["formes"]}
    c = d["connecteurs"][0]
    assert (c["depart"], c["arrivee"]) == (ids["Source"], ids["Cible"])


def test_fleche_pleine_entre_deux_boites_est_un_connecteur() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        _deux_boites(s)
        s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(3.2), Inches(1.2), Inches(2.6), Inches(0.6))
        g = s.shapes.add_shape(MSO_SHAPE.LEFT_ARROW, Inches(3.2), Inches(2.4), Inches(2.6), Inches(0.4))
        g.text_frame.text = "Retour"

    d = _lire_diapo(construire)
    assert [f["texte"] for f in d["formes"]] == ["Source", "Cible"]
    ids = [f["id"] for f in d["formes"]]
    droite, gauche = d["connecteurs"]
    assert droite["sens"] == "avant" and (droite["depart"], droite["arrivee"]) == (ids[0], ids[1])
    assert gauche["texte"] == "Retour" and gauche["sens"] == "avant"
    # Hors des boîtes en hauteur (1,4 pouce sous elles) : rattachement refusé.
    assert gauche["depart"] is None and gauche["arrivee"] is None


def test_fleche_gauche_et_retournement() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        _deux_boites(s)
        s.shapes.add_shape(MSO_SHAPE.LEFT_ARROW, Inches(3.2), Inches(1.2), Inches(2.6), Inches(0.6))
        h = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(3.2), Inches(1.2), Inches(2.6), Inches(0.6))
        h._element.spPr.find(qn("a:xfrm")).set("flipH", "1")
        s.shapes.add_shape(MSO_SHAPE.LEFT_RIGHT_ARROW, Inches(3.2), Inches(1.2), Inches(2.6), Inches(0.6))

    d = _lire_diapo(construire)
    ids = [f["id"] for f in d["formes"]]
    g, h, deux = d["connecteurs"]
    assert (g["depart"], g["arrivee"]) == (ids[1], ids[0])
    assert (h["depart"], h["arrivee"]) == (ids[1], ids[0])
    assert deux["sens"] == "deux"


def test_fleche_verticale() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        a = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1), Inches(0.5), Inches(2), Inches(1))
        a.text_frame.text = "Haut"
        b = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(1), Inches(4), Inches(2), Inches(1))
        b.text_frame.text = "Bas"
        s.shapes.add_shape(MSO_SHAPE.UP_ARROW, Inches(1.8), Inches(1.6), Inches(0.5), Inches(2.3))

    d = _lire_diapo(construire)
    ids = {f["texte"]: f["id"] for f in d["formes"]}
    c = d["connecteurs"][0]
    assert (c["depart"], c["arrivee"]) == (ids["Bas"], ids["Haut"])


def test_ligne_en_forme_avec_retournement_horizontal() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        _deux_boites(s)
        # Géométrie `line` dans un p:sp, tracée de droite à gauche (flipH), pointe à la fin du tracé : Cible vers Source.
        xml = (
            '<p:sp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
            '<p:nvSpPr><p:cNvPr id="90" name="Trait"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>'
            f'<p:spPr><a:xfrm flipH="1"><a:off x="{Inches(3)}" y="{Inches(1.5)}"/><a:ext cx="{Inches(3)}" cy="0"/></a:xfrm>'
            '<a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln><a:tailEnd type="triangle"/></a:ln></p:spPr></p:sp>'
        )
        s.shapes._spTree.append(parse_xml(xml))

    d = _lire_diapo(construire)
    assert [f["texte"] for f in d["formes"]] == ["Source", "Cible"]
    ids = [f["id"] for f in d["formes"]]
    c = d["connecteurs"][0]
    assert c["sens"] == "avant" and (c["depart"], c["arrivee"]) == (ids[1], ids[0])


def test_zone_de_texte_libre_proche_du_milieu_devient_texte_voisin() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        a, b = _deux_boites(s)
        t = s.shapes.add_connector(MSO_CONNECTOR.STRAIGHT, 0, 0, 0, 0)
        t.begin_connect(a, 3)
        t.end_connect(b, 1)
        _pointe(t, fin="triangle")
        z = s.shapes.add_textbox(Inches(4), Inches(1.1), Inches(1), Inches(0.3))
        z.text_frame.text = "Commandes"
        loin = s.shapes.add_textbox(Inches(4), Inches(5), Inches(1), Inches(0.3))
        loin.text_frame.text = "Légende"

    d = _lire_diapo(construire)
    assert d["connecteurs"][0]["texte_voisin"] == "Commandes"
    assert {f["texte"] for f in d["formes"]} == {"Source", "Cible", "Commandes", "Légende"}


def test_un_trait_avec_texte_garde_son_texte_sans_voisin() -> None:
    def construire(s) -> None:  # type: ignore[no-untyped-def]
        _deux_boites(s)
        t = s.shapes.add_shape(MSO_SHAPE.RIGHT_ARROW, Inches(3.2), Inches(1.2), Inches(2.6), Inches(0.6))
        t.text_frame.text = "REST"
        z = s.shapes.add_textbox(Inches(4), Inches(1.1), Inches(1), Inches(0.3))
        z.text_frame.text = "Autre"

    c = _lire_diapo(construire)["connecteurs"][0]
    assert c["texte"] == "REST" and c["texte_voisin"] == ""
