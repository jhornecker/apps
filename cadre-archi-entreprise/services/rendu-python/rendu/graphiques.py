"""Graphiques natifs (modifiables dans PowerPoint) : aire empilée et courbes."""

from pptx.chart.data import CategoryChartData
from pptx.enum.chart import XL_CHART_TYPE, XL_LEGEND_POSITION, XL_TICK_LABEL_POSITION
from pptx.slide import Slide
from pptx.util import Emu, Pt

from .charte import DISCRET, ENCRE, FILET, ton
from .modeles_objets import Courbes


def _graphique(slide: Slide, type_graphique, courbes: Courbes, x: int, y: int, w: int, h: int, lisse: bool = False, legende: bool = True, pt: float = 11):  # type: ignore[no-untyped-def]
    donnees = CategoryChartData()
    donnees.categories = courbes.periodes
    for s in courbes.series:
        donnees.add_series(s.nom, s.valeurs[: len(courbes.periodes)])
    cadre = slide.shapes.add_chart(type_graphique, Emu(int(x)), Emu(int(y)), Emu(int(w)), Emu(int(h)), donnees)
    cadre.name = f"graphique-{courbes.titre[:30]}"
    g = cadre.chart
    g.font.size = Pt(pt)
    g.font.color.rgb = DISCRET
    g.has_title = False
    g.has_legend = legende
    if legende:
        g.legend.position = XL_LEGEND_POSITION.BOTTOM
        g.legend.include_in_layout = False
        g.legend.font.size = Pt(pt)
    axe_v, axe_c = g.value_axis, g.category_axis
    axe_v.has_major_gridlines = True
    axe_v.major_gridlines.format.line.color.rgb = FILET
    axe_v.format.line.fill.background()
    axe_c.format.line.color.rgb = FILET
    axe_c.tick_label_position = XL_TICK_LABEL_POSITION.LOW
    for serie, s in zip(g.plots[0].series, courbes.series):
        if type_graphique == XL_CHART_TYPE.LINE:
            serie.format.line.color.rgb = ton(s.ton)
            serie.format.line.width = Pt(2.5)
            serie.smooth = lisse
        else:
            serie.format.fill.solid()
            serie.format.fill.fore_color.rgb = ton(s.ton)
    return g


def aire_empilee(slide: Slide, courbes: Courbes, x: int, y: int, w: int, h: int):  # type: ignore[no-untyped-def]
    return _graphique(slide, XL_CHART_TYPE.AREA_STACKED, courbes, x, y, w, h)


def courbes(slide: Slide, c: Courbes, x: int, y: int, w: int, h: int, lisse: bool = True):  # type: ignore[no-untyped-def]
    g = _graphique(slide, XL_CHART_TYPE.LINE, c, x, y, w, h, lisse=lisse, pt=10)
    g.value_axis.visible = False
    g.value_axis.has_major_gridlines = False
    return g
