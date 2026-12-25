"""Illustrations animées du guide d'auto-palpation (style plat, cadrage en buste).

Produit une image par étape : etape1_miroir.svg, etape2_debout.svg, etape3_allongee.svg, etape4_signes.svg.
Les animations sont en CSS ; elles s'arrêtent si l'appareil demande moins d'animations.
"""
import io, os

SKIN, SKIN_D, SKIN_L, AREOLA, NIP = "#F6C6A8", "#EDB091", "#F9D3BC", "#E8A98E", "#D98E73"
HAIR, HAIR_D = "#8B4F36", "#5E3424"
PINK, PANEL = "#E0657F", "#F9DCE8"
PW = 230  # largeur du panneau de gauche

CSS = """
.circ{animation:circ 1.6s linear infinite}
@keyframes circ{from{transform:rotate(0deg) translateX(12px) rotate(0deg)}to{transform:rotate(360deg) translateX(12px) rotate(-360deg)}}
.spin{animation:spin 6s linear infinite;transform-box:fill-box;transform-origin:center}
@keyframes spin{to{transform:rotate(360deg)}}
.p1,.p2{opacity:0}
.p0,.p1,.p2{animation:pose 9s infinite}
.p1{animation-delay:-6s}.p2{animation-delay:-3s}
@keyframes pose{0%,33.3%{opacity:1}33.4%,100%{opacity:0}}
.look{animation:look 4s ease-in-out infinite}
@keyframes look{0%,15%{transform:translate(0,0)}50%,65%{transform:translate(84px,0)}100%{transform:translate(0,0)}}
.strip{animation:strip 7s linear infinite}
@keyframes strip{0%{transform:translate(0,0)}14%{transform:translate(0,-150px)}20%{transform:translate(32px,-150px)}34%{transform:translate(32px,0)}40%{transform:translate(64px,0)}54%{transform:translate(64px,-150px)}60%{transform:translate(96px,-150px)}74%{transform:translate(96px,0)}100%{transform:translate(0,0)}}
.pulse{animation:pulse 2s ease-in-out infinite}
@keyframes pulse{50%{opacity:.25}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.p0{opacity:1}}
"""

def limb(d, w=52):
    return (f'<path d="{d}" fill="none" stroke="{SKIN_D}" stroke-width="{w+5}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{SKIN}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')

def hand(x, y, a, pads=True):
    """Main vue de dessus : paume + trois doigts tendus dans la direction a (degrés)."""
    f = "".join(f'<rect x="8" y="{o-8}" width="50" height="16" rx="8" fill="{SKIN}" stroke="{SKIN_D}" stroke-width="3"/>' for o in (-17, 0, 17))
    tips = "".join(f'<circle cx="50" cy="{o}" r="6.5" fill="{PINK}"/>' for o in (-17, 0, 17)) if pads else ""
    return (f'<g transform="translate({x} {y}) rotate({a})"><ellipse cx="-4" cy="0" rx="32" ry="29" fill="{SKIN}" stroke="{SKIN_D}" stroke-width="3"/>'
            f'{f}<ellipse cx="-2" cy="0" rx="28" ry="26" fill="{SKIN}"/>{tips}</g>')

def moving_hand(x, y, a):
    return f'<g class="circ">{hand(x, y, a)}</g>'

def figure(arm_back="", arm_front="", short_hair=False):
    """La femme, en coordonnées du modèle (tête centrée en x=360), des cheveux jusque sous les seins."""
    hair_back = (f'<path d="M360,148 C255,150 212,235 220,330 C226,410 200,480 214,570 C222,640 232,700 250,745 '
                 f'L470,745 C488,700 498,640 506,570 C520,480 494,410 500,330 C508,235 465,150 360,148 Z" fill="{HAIR}"/>')
    if short_hair:  # allongée : les cheveux s'étalent autour de la tête, pas sous le dos
        hair_back = f'<path d="M360,148 C255,150 200,235 206,330 C210,420 196,500 230,560 L490,560 C524,500 510,420 514,330 C520,235 465,150 360,148 Z" fill="{HAIR}"/>'
    hair_d = f'<path d="M300,420 C300,500 292,560 286,600 L434,600 C428,560 420,500 420,420 Z" fill="{HAIR_D}"/>'
    neck = (f'<path d="M328,430 L328,548 L392,548 L392,430 Z" fill="{SKIN}"/>'
            f'<path d="M328,470 C345,500 375,500 392,470 L392,500 C375,515 345,515 328,500 Z" fill="{SKIN_D}"/>')
    torso = (f'<path d="M328,540 C300,548 272,552 256,566 C240,580 236,612 240,645 C246,700 256,760 262,820 '
             f'L458,820 C464,760 474,700 480,645 C484,612 480,580 464,566 C448,552 420,548 392,540 Z" fill="{SKIN}"/>')
    collar = (f'<path d="M282,572 C310,578 330,582 350,576 M438,572 C410,578 390,582 370,576" stroke="{SKIN_D}" '
              f'stroke-width="5" fill="none" stroke-linecap="round"/>')
    def br(cx, s):
        return (f'<circle cx="{cx}" cy="688" r="60" fill="{SKIN}"/>'
                f'<path d="M{cx-60},688 a60,60 0 0 0 120,0 a60,44 0 0 1 -120,0 Z" fill="{SKIN_D}"/>'
                f'<circle cx="{cx+s*8}" cy="694" r="12" fill="{AREOLA}"/><circle cx="{cx+s*8}" cy="694" r="5" fill="{NIP}"/>')
    breasts = br(298, -1) + br(422, 1) + f'<path d="M360,650 L360,720" stroke="{SKIN_D}" stroke-width="4" stroke-linecap="round"/>'
    head = (f'<path d="M360,232 C300,232 268,282 268,342 C268,412 315,480 360,494 C405,480 452,412 452,342 '
            f'C452,282 420,232 360,232 Z" fill="{SKIN}"/>')
    ears = "".join(f'<ellipse cx="{x}" cy="360" rx="14" ry="24" fill="{SKIN}"/><circle cx="{x}" cy="392" r="7" fill="#fff"/>' for x in (268, 452))
    face = f'<path d="M300,322 q20,-7 40,0 M382,322 q20,-7 40,0" stroke="{HAIR}" stroke-width="9" fill="none" stroke-linecap="round"/>'
    fringe = (f'<path d="M262,340 C252,236 300,186 372,190 C442,196 472,262 458,336 C430,302 378,272 306,238 '
              f'C288,262 272,296 262,340 Z" fill="{HAIR}"/>')
    if short_hair:
        hair_d = ""
    return hair_back + hair_d + arm_back + neck + torso + collar + breasts + head + ears + face + fringe + arm_front

def bust(fig, cls=""):
    """Place la femme debout dans le panneau rose de gauche."""
    return f'<g class="{cls}"><g transform="translate({PW/2} -18) scale(0.42) translate(-360 0)">{fig}</g></g>'

def frame(inner, cx=314, cy=162, r=76):
    """Cercle rose de gros plan à droite. Le contenu est dessiné pour un cercle (292,160) de rayon 104."""
    k = r / 104
    return (f'<g transform="translate({cx} {cy}) scale({k}) translate(-292 -160)">'
            f'<clipPath id="zc"><circle cx="292" cy="160" r="104"/></clipPath>'
            f'<circle cx="292" cy="160" r="104" fill="#fff"/><g clip-path="url(#zc)">{inner}</g>'
            f'<circle cx="292" cy="160" r="104" fill="none" stroke="{PINK}" stroke-width="8"/></g>')

DECOR = (f'<circle cx="378" cy="34" r="7" fill="none" stroke="{PINK}" stroke-width="3"/>'
         f'<path d="M370,284 l10,10 M380,284 l-10,10" stroke="{PINK}" stroke-width="3" stroke-linecap="round"/>'
         f'<path d="M250,30 h14 M272,30 h28" stroke="{PINK}" stroke-width="3" stroke-linecap="round"/>'
         f'<path d="M262,292 h24" stroke="{PINK}" stroke-width="3" stroke-linecap="round"/>')

MARKER = (f'<marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">'
          f'<path d="M0 0 L10 5 L0 10 z" fill="{PINK}"/></marker>')

def svg(body, label, panel=True):
    bg = f'<rect width="400" height="320" fill="#fff"/>' + (f'<rect width="{PW}" height="320" fill="{PANEL}"/>{DECOR}' if panel else "")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320" width="800" height="640" role="img" aria-label="{label}">'
            f'<style>{CSS}</style><defs>{MARKER}<clipPath id="pc"><rect width="{PW}" height="320"/></clipPath></defs>'
            f'{bg}{body}</svg>')

def zoom_breast():
    return (f'<rect x="180" y="40" width="240" height="240" fill="{SKIN}"/>'
            f'<circle cx="280" cy="180" r="70" fill="{SKIN}"/>'
            f'<path d="M210,180 a70,70 0 0 0 140,0 a70,56 0 0 1 -140,0 Z" fill="{SKIN_D}"/>'
            f'<circle cx="268" cy="192" r="15" fill="{AREOLA}"/><circle cx="268" cy="192" r="6" fill="{NIP}"/>')

def zoom_fingers():
    fingers = (f'<path d="M430,40 L352,104" stroke="{SKIN_D}" stroke-width="50" stroke-linecap="round"/>'
               f'<path d="M430,40 L352,104" stroke="{SKIN_L}" stroke-width="45" stroke-linecap="round"/>'
               + "".join(f'<path d="M{350+dx},{100+dy} L{304+dx},{120+dy}" stroke="{SKIN_D}" stroke-width="15" stroke-linecap="round"/>'
                         f'<path d="M{350+dx},{100+dy} L{304+dx},{120+dy}" stroke="{SKIN_L}" stroke-width="11.5" stroke-linecap="round"/>'
                         for dx, dy in ((-2, -14), (2, 0), (6, 14)))
               + "".join(f'<circle cx="{304+dx}" cy="{120+dy}" r="4.5" fill="{PINK}"/>' for dx, dy in ((-2, -14), (2, 0), (6, 14))))
    return (zoom_breast()
            + f'<circle class="spin" cx="296" cy="122" r="36" fill="none" stroke="{PINK}" stroke-width="3" stroke-dasharray="7 6"/>'
            + f'<path d="M262,130 a36,36 0 0 0 30,28" fill="none" stroke="{PINK}" stroke-width="3.5" marker-end="url(#ar)"/>'
            + f'<g class="circ">{fingers}</g>')

out = {}

# ---- Étape 1 : miroir. Trois positions qui s'enchaînent ; à droite, le regard passe d'un sein à l'autre.
arms_down = limb("M254,592 L212,760 L206,900") + limb("M466,592 L508,760 L514,900")
arms_hips = limb("M262,585 L180,720 L250,830") + limb("M458,585 L540,720 L470,830")
arms_up = limb("M262,585 L200,420 L300,300") + limb("M458,585 L520,420 L420,300")
mirror_zoom = (f'<rect x="180" y="40" width="240" height="240" fill="{SKIN}"/>'
               + "".join(f'<circle cx="{cx}" cy="175" r="42" fill="{SKIN}"/>'
                         f'<path d="M{cx-42},175 a42,42 0 0 0 84,0 a42,32 0 0 1 -84,0 Z" fill="{SKIN_D}"/>'
                         f'<circle cx="{cx+s*5}" cy="180" r="9" fill="{AREOLA}"/><circle cx="{cx+s*5}" cy="180" r="3.5" fill="{NIP}"/>'
                         for cx, s in ((250, -1), (334, 1)))
               + f'<path d="M292,140 L292,200" stroke="{SKIN_D}" stroke-width="3"/>'
               + f'<g class="look"><circle cx="250" cy="175" r="50" fill="none" stroke="{PINK}" stroke-width="3.5" stroke-dasharray="8 6"/></g>')
out["etape1_miroir"] = svg(
    f'<g clip-path="url(#pc)">'
    + bust(figure(arm_front=arms_down), "p0") + bust(figure(arm_front=arms_hips), "p1") + bust(figure(arms_up), "p2")
    + "</g>" + frame(mirror_zoom),
    "Devant le miroir : bras le long du corps, mains sur les hanches, puis bras levés")

# ---- Étape 2 : debout. Sein droit, sein gauche, puis aisselle ; la main fait de petits cercles.
right = figure(limb("M262,580 L178,430 L292,318"), limb("M462,585 L486,790 L340,752") + moving_hand(306, 722, 230))
left = figure(limb("M458,580 L542,430 L428,318"), limb("M258,585 L234,790 L380,752") + moving_hand(414, 722, -50))
pit = figure(limb("M262,580 L178,430 L292,318"), limb("M462,585 L486,780 L300,640") + moving_hand(268, 618, 205))
out["etape2_debout"] = svg(
    f'<g clip-path="url(#pc)">' + bust(right, "p0") + bust(left, "p1") + bust(pit, "p2") + "</g>" + frame(zoom_fingers()),
    "Debout : petits cercles avec trois doigts sur le sein droit, le sein gauche, puis l'aisselle")

# ---- Étape 3 : allongée, tête à gauche, coussin sous l'épaule ; la main suit des lignes de haut en bas.
guides = "".join(f'<path d="M{x},600 L{x},780" stroke="{PINK}" stroke-width="5" stroke-dasharray="14 12" stroke-linecap="round"/>'
                 for x in (250, 282, 314, 346))
strip_hand = f'<g class="strip">{limb("M250,770 L470,860")}{hand(250, 770, -100)}</g>'
lying = figure(limb("M262,580 L178,430 L292,318"), guides + strip_hand, short_hair=True)
bed = (f'<rect width="400" height="320" fill="{PANEL}"/>'
       f'<rect x="6" y="46" width="388" height="236" rx="26" fill="#FDF2F8"/>'
       f'<rect x="12" y="66" width="120" height="196" rx="30" fill="#fff"/>')
sheet = (f'<path d="M300,46 C312,120 296,200 306,282 L368,282 Q394,282 394,256 L394,72 Q394,46 368,46 Z" fill="#FBCFE8"/>'
         f'<path d="M336,70 C344,140 330,200 340,262" fill="none" stroke="#F9A8D4" stroke-width="3" stroke-linecap="round"/>')
out["etape3_allongee"] = svg(
    bed + f'<g transform="translate(-45 328) scale(0.44) rotate(-90)">{lying}</g>' + sheet,
    "Allongée avec un coussin sous l'épaule : la main suit des lignes de haut en bas sur tout le sein", panel=False)

# ---- Étape 4 : bilan. Les quatre signes d'attention en gros plans.
def sign(cx, cy, extra):
    r = 66
    base = (f'<rect x="{-r}" y="{-r}" width="{2*r}" height="{2*r}" fill="{SKIN}"/>'
            f'<circle cx="0" cy="10" r="50" fill="{SKIN}"/>'
            f'<path d="M-50,10 a50,50 0 0 0 100,0 a50,38 0 0 1 -100,0 Z" fill="{SKIN_D}"/>')
    return (f'<g transform="translate({cx} {cy})"><clipPath id="s{cx}{cy}"><circle r="{r}"/></clipPath>'
            f'<circle r="{r}" fill="#fff"/><g clip-path="url(#s{cx}{cy})">{base}{extra}</g>'
            f'<circle r="{r}" fill="none" stroke="{PINK}" stroke-width="6"/></g>')
nipple = f'<circle cx="0" cy="18" r="11" fill="{AREOLA}"/><circle cx="0" cy="18" r="4.5" fill="{NIP}"/>'
hl = lambda x, y, r: f'<circle class="pulse" cx="{x}" cy="{y}" r="{r}" fill="none" stroke="{PINK}" stroke-width="3" stroke-dasharray="6 5"/>'
lump = nipple + f'<circle cx="24" cy="-8" r="10" fill="{SKIN_D}"/><circle cx="21" cy="-11" r="4" fill="{SKIN_L}"/>' + hl(24, -8, 19)
dots = "".join(f'<circle cx="{x}" cy="{y}" r="1.6" fill="#B5604F"/>' for x in range(4, 44, 7) for y in range(-24, 12, 7) if (x-22)**2 + (y+6)**2 < 20**2)
orange = nipple + f'<ellipse cx="22" cy="-6" rx="23" ry="20" fill="#E8867A" opacity=".45"/>{dots}' + hl(22, -6, 27)
drops = (f'<path d="M0,34 C-5,42 -5,48 0,50 C5,48 5,42 0,34 Z" fill="#D9475B"/>'
         f'<path d="M0,54 C-4,60 -4,65 0,66 C4,65 4,60 0,54 Z" fill="#D9475B"/>')
discharge = nipple + drops + hl(0, 34, 24)
retracted = (f'<circle cx="0" cy="18" r="11" fill="{AREOLA}"/><path d="M-5,18 q5,4 10,0" stroke="{NIP}" stroke-width="3" fill="none" stroke-linecap="round"/>'
             f'<path d="M-30,-14 q8,6 4,14" stroke="{SKIN_D}" stroke-width="4" fill="none" stroke-linecap="round"/>' + hl(0, 18, 18) + hl(-26, -8, 15))
out["etape4_signes"] = svg(
    f'<rect width="400" height="320" fill="#fff"/>{DECOR}'
    + sign(126, 88, lump) + sign(274, 88, orange) + sign(126, 234, discharge) + sign(274, 234, retracted),
    "Signes à surveiller : boule, peau d'orange, écoulement du mamelon, mamelon rentré ou creux dans la peau", panel=False)

here = os.path.dirname(os.path.abspath(__file__))
for old in ("essai_debout_sein_droit.svg",):
    if os.path.exists(os.path.join(here, old)):
        os.remove(os.path.join(here, old))
for name, s in out.items():
    io.open(os.path.join(here, name + ".svg"), "w", encoding="utf-8").write(s)

labels = {"etape1_miroir": "1. Miroir", "etape2_debout": "2. Debout", "etape3_allongee": "3. Allongée", "etape4_signes": "4. Bilan : signes d'attention"}
html = ('<!doctype html><meta charset="utf-8"><title>Illustrations animées</title>'
        '<style>body{font-family:system-ui;margin:24px;color:#333}.g{display:grid;grid-template-columns:repeat(2,420px);gap:24px}'
        'img{width:420px;border-radius:16px;box-shadow:0 1px 6px #0002}h3{color:#B0154F;margin:0 0 8px}</style>'
        '<h1>RoseCheck · illustrations animées du guide</h1><div class="g">'
        + "".join(f'<div><h3>{labels[n]}</h3><img src="{n}.svg"></div>' for n in out) + "</div>")
io.open(os.path.join(here, "apercu.html"), "w", encoding="utf-8").write(html)
print(len(out), "images")
