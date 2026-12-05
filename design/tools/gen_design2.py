import json
P='project/'
CSS='''
.dz{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a}
.dz h1{margin:0 0 8px;font-size:32px;font-weight:650}
.dz p{margin:0;font-size:15px;line-height:22px;color:#334155}
.opt{display:flex;flex-direction:column;gap:14px}
.opt h2{margin:0;font-size:24px;font-weight:650}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px 32px}
.m{--bg:#fff;--canvas:#fff;--panel:#fff;--ink:#111;--mute:#5b6676;--line:rgba(0,0,0,.16);--acc:#111;--acc-ink:#fff;--sel:rgba(0,0,0,.06);--warn:#9a3412;--warn-bg:#ffedd5;--r:6px;--ff:system-ui,sans-serif;--fd:var(--ff);--top:var(--panel);--top-ink:var(--ink);--fs:14px;--pad:9px;
background:var(--bg);color:var(--ink);font-family:var(--ff);font-size:var(--fs);border:1px solid var(--line);border-radius:10px;overflow:hidden}
.m *{box-sizing:border-box}
.m .ab{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:var(--pad) 16px;border-bottom:1px solid var(--line);background:var(--panel)}
.m .ab.top{background:var(--top);color:var(--top-ink)}
.m .pn{font-family:var(--fd);font-weight:700;font-size:17px}
.m .sg{display:inline-flex;gap:2px;align-items:center}
.m .sg span{padding:calc(var(--pad) - 3px) 12px;border-radius:var(--r);color:inherit;opacity:.72}
.m .sg span.on{background:var(--acc);color:var(--acc-ink);font-weight:700;opacity:1}
.m .dd{border:1px solid var(--line);border-radius:var(--r);padding:calc(var(--pad) - 3px) 12px;color:var(--mute)}
.m .dd b{color:var(--ink);font-weight:700}
.m .fi{flex:1 1 140px;max-width:240px;border:1px solid currentColor;border-radius:var(--r);padding:calc(var(--pad) - 3px) 12px;opacity:.6}
.m .bt{border-radius:var(--r);padding:calc(var(--pad) - 3px) 14px;border:1.5px solid currentColor;font-weight:700}
.m .bd{display:flex;flex-wrap:wrap;background:var(--canvas)}
.m .cv{flex:2 1 520px;min-width:0;height:340px;overflow:hidden}
.m .cv svg{width:100%;height:100%;display:block}
.m .cv text{font-family:var(--ff);font-size:13px;fill:var(--ink)}
.m .ins{flex:1 1 300px;background:var(--panel);border-left:1px solid var(--line);padding:16px;display:flex;flex-direction:column;gap:8px}
.m .ins h3{margin:0;font-family:var(--fd);font-size:20px;font-weight:700}
.m .ins small{color:var(--mute);font-size:13px}
.m .kv{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--line)}
.m .kv span{color:var(--mute)}.m .kv b{font-weight:700;font-variant-numeric:tabular-nums}
.m .chip{align-self:flex-start;background:var(--warn-bg);color:var(--warn);border-radius:var(--r);padding:3px 10px;font-size:13px;font-weight:700}
.m table{width:100%;border-collapse:collapse;background:var(--panel);border-top:1px solid var(--line)}
.m th{text-align:left;font-size:13px;color:var(--mute);font-weight:600;padding:8px 16px;border-bottom:1px solid var(--line)}
.m td{padding:var(--pad) 16px;border-bottom:1px solid var(--line)}
.m td.n,.m th.n{text-align:right;font-variant-numeric:tabular-nums}
.m tr.on td{background:var(--sel)}
.m td small{color:var(--mute);margin-left:8px}
.mD{--ff:"Overpass",system-ui,sans-serif;--fd:"Overpass",system-ui,sans-serif;--ink:#101820;--mute:#4a5560;--line:rgba(16,24,32,.2);--acc:#101820;--acc-ink:#fff;--sel:#fff3b0;--r:999px;--top:#101820;--top-ink:#fff;--canvas:#fbfbf8;--fs:15px}
.mD .ab.top .sg span.on{background:#ffd400;color:#101820}
.mD .cv text{font-weight:600;font-size:13.5px}
.mD .chip{border-radius:4px}
.mE{--ff:"Source Sans 3",system-ui,sans-serif;--fd:"Source Sans 3",system-ui,sans-serif;--ink:#1c2430;--mute:#55606e;--line:rgba(28,36,48,.22);--acc:#1c2430;--acc-ink:#fff;--sel:#e4f7f7;--r:3px;--canvas:#f6f7f8;--top:#eceef1;--fs:15px;--pad:8px}
.mE .cv text{font-size:13px}
.mF{--ff:"Segoe UI","Selawik","Noto Sans",system-ui,sans-serif;--fd:"Segoe UI Semibold","Segoe UI","Noto Sans",system-ui,sans-serif;--ink:#212121;--mute:#605e5c;--line:#e1dfdd;--acc:#00838a;--acc-ink:#fff;--sel:#e6f4f5;--r:2px;--top:#00838a;--top-ink:#fff;--canvas:#faf9f8;--warn:#8a5a00;--warn-bg:#fff4ce}
.mF .ab.top .sg span.on{background:rgba(255,255,255,.22);color:#fff}
.mF .pn{font-weight:600}.mF .ins h3{font-weight:600;font-size:22px}
.mF .sg span.on{background:none;color:var(--acc);box-shadow:inset 0 -2px 0 var(--acc);border-radius:0}
.mF td b{font-weight:600;color:#00707a}
'''
N=[(130,80,'p','Purchase Requests'),(130,240,'p','Purchase Request Setup'),(390,60,'c','Purchase Request Mgt.'),(390,170,'c','Purchase Order Creation'),(660,110,'t','Purchase Request'),(660,250,'t','Purchase Request Setup'),(390,290,'s','PR - APPROVE')]
E=[(0,2,'T'),(0,4,'A'),(2,4,'A'),(3,4,'A'),(2,3,'T'),(1,5,'A'),(2,5,'A'),(6,4,'S')]
def gD():
    col={'A':'#0a6fb7','T':'#e4572e','S':'#2e9a47'}
    es='';off={}
    for a,b,k in E:
        x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
        o=off.get(b,0); off[b]=o+1; y2o=y2+(o-1)*7
        if x1==x2: d=f'M{x1} {y1}V{y2}'
        else:
            dy=y2o-y1; ady=abs(dy); xe=x2-34; xs=xe-ady
            if xs<x1+20: xs=x1+20
            d=f'M{x1} {y1}H{xs}L{xs+ady if xs+ady<=xe else xe} {y2o}H{x2}'
        es+=f'<path d="{d}" fill="none" stroke="{col[k]}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'
    ns=''
    for i,(x,y,t,l) in enumerate(N):
        sel=i==0
        if sel: ns+=f'<circle cx="{x}" cy="{y}" r="22" fill="#ffd400"/>'
        if t=='t': ns+=f'<rect x="{x-11}" y="{y-11}" width="22" height="22" fill="#fff" stroke="#101820" stroke-width="3.5"/>'
        elif t=='p': ns+=f'<rect x="{x-15}" y="{y-10}" width="30" height="20" rx="10" fill="#fff" stroke="#101820" stroke-width="3.5"/>'
        elif t=='c': ns+=f'<circle cx="{x}" cy="{y}" r="11" fill="#fff" stroke="#101820" stroke-width="3.5"/>'
        else: ns+=f'<polygon points="{x},{y-13} {x+12},{y+9} {x-12},{y+9}" fill="#fff" stroke="#101820" stroke-width="3.5" stroke-linejoin="round"/>'
        ns+=f'<text x="{x}" y="{y-22 if t in "c" and i==2 else y+34}" text-anchor="middle">{l}</text>'
    leg=''.join(f'<path d="M{x} 325h26" stroke="{c}" stroke-width="5" stroke-linecap="round"/><text x="{x+34}" y="329" style="font-weight:400">{t}</text>' for x,c,t in [(470,'#0a6fb7','Access'),(570,'#e4572e','Triggering'),(690,'#2e9a47','Association')])
    return f'<svg role="img" aria-label="Karte als Liniennetz" viewBox="0 0 800 340">{es}{ns}{leg}</svg>'
def gE():
    BW,BH=176,50
    defs='<defs><marker id="eT" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1c2430"/></marker><marker id="eA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 1L9 5L0 9" fill="none" stroke="#1c2430" stroke-width="1.6"/></marker></defs>'
    es=''
    for a,b,k in E:
        x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
        if x1==x2: p=f'M{x1} {y1+BH/2}V{y2-BH/2}'
        else:
            xm=(x1+BW/2+x2-BW/2)/2; p=f'M{x1+BW/2} {y1}H{xm}V{y2}H{x2-BW/2}'
        st={'T':'marker-end="url(#eT)"','A':'stroke-dasharray="3 3" marker-end="url(#eA)"','S':''}[k]
        es+=f'<path d="{p}" fill="none" stroke="#1c2430" stroke-width="1.3" {st}/>'
    fill={'p':'#b5ffff','c':'#b5ffff','t':'#b5ffff','s':'#ffffb5'}
    ns=''
    for i,(x,y,t,l) in enumerate(N):
        sel=i==0; X,Y=x-BW/2,y-BH/2
        rx=10 if t=='s' else 0
        ns+=f'<rect x="{X}" y="{Y}" width="{BW}" height="{BH}" rx="{rx}" fill="{fill[t]}" stroke="#1c2430" stroke-width="{2.6 if sel else 1.2}"/>'
        ix,iy=X+BW-22,Y+7
        if t=='c': ns+=f'<rect x="{ix+3}" y="{iy}" width="12" height="13" fill="none" stroke="#1c2430" stroke-width="1.2"/><rect x="{ix}" y="{iy+2.5}" width="6" height="3" fill="{fill[t]}" stroke="#1c2430" stroke-width="1.2"/><rect x="{ix}" y="{iy+7.5}" width="6" height="3" fill="{fill[t]}" stroke="#1c2430" stroke-width="1.2"/>'
        elif t=='p': ns+=f'<circle cx="{ix+11}" cy="{iy+6}" r="4.5" fill="none" stroke="#1c2430" stroke-width="1.2"/><path d="M{ix} {iy+6}H{ix+6.5}" stroke="#1c2430" stroke-width="1.2"/>'
        elif t=='t': ns+=f'<rect x="{ix}" y="{iy}" width="15" height="12" fill="none" stroke="#1c2430" stroke-width="1.2"/><path d="M{ix} {iy+4}H{ix+15}" stroke="#1c2430" stroke-width="1.2"/>'
        else: ns+=f'<ellipse cx="{ix+11}" cy="{iy+6}" rx="3" ry="6" fill="none" stroke="#1c2430" stroke-width="1.2"/><path d="M{ix+11} {iy}H{ix+2}A3 6 0 0 0 {ix+2} {iy+12}H{ix+11}" fill="none" stroke="#1c2430" stroke-width="1.2"/>'
        sub={'p':'Page','c':'Codeunit','t':'Table','s':'Permission Set'}[t]
        ns+=f'<text x="{X+10}" y="{y-2}" style="font-weight:600">{l}</text><text x="{X+10}" y="{y+15}" style="font-size:12px;fill:#55606e">{sub}</text>'
    return f'<svg role="img" aria-label="Karte in ArchiMate-Notation" viewBox="0 0 800 340">{defs}{es}{ns}</svg>'
def gF():
    BW,BH=178,42
    es=''
    for a,b,k in E:
        x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
        if x1==x2: p=f'M{x1} {y1+BH/2}V{y2-BH/2}'
        else:
            sx,ex=x1+BW/2,x2-BW/2; p=f'M{sx} {y1}C{sx+60} {y1} {ex-60} {y2} {ex} {y2}'
        es+=f'<path d="{p}" fill="none" stroke="#a19f9d" stroke-width="1.5"/>'
    col={'p':'#107c10','c':'#ca5010','t':'#0078d4','s':'#605e5c'}
    ns=''
    for i,(x,y,t,l) in enumerate(N):
        sel=i==0; X,Y=x-BW/2,y-BH/2
        ns+=f'<rect x="{X}" y="{Y}" width="{BW}" height="{BH}" rx="2" fill="#fff" stroke="{"#00838a" if sel else "#c8c6c4"}" stroke-width="{2 if sel else 1}"/><rect x="{X}" y="{Y}" width="5" height="{BH}" fill="{col[t]}"/>'
        ns+=f'<text x="{X+16}" y="{y+5}" style="font-weight:{600 if sel else 400}">{l}</text>'
    return f'<svg role="img" aria-label="Karte im Stil von Business Central" viewBox="0 0 800 340">{es}{ns}</svg>'
G={'D':gD,'E':gE,'F':gF}
def mock(k):
    return f'''<div class="m m{k}">
<div class="ab top"><span class="pn">BC Atlas</span><span>Purchasing Example</span><span class="sg"><span>Start</span><span class="on">Karte</span><span>Einrichten</span></span><span class="fi">Find</span><span style="flex: 1 1 10px"></span><span class="bt">Check</span></div>
<div class="ab"><span class="sg"><span>Apps</span><span>Module</span><span class="on">Objekte</span><span>Prozeduren</span></span><span class="dd">Viewpoint <b>Layered</b></span><span class="dd">Status <b>Health</b></span><span style="flex: 1 1 10px"></span><span class="sg"><span class="on">2D</span><span>Diagramm</span><span>3D</span><span>Liste</span></span></div>
<div class="bd"><div class="cv">{G[k]()}</div>
<div class="ins"><small>Application Interface, Page 50210</small><h3>Purchase Requests</h3><span class="chip">1 Hinweis: Seite schreibt direkt</span>
<div class="kv"><span>Wird genutzt von</span><b>8</b></div><div class="kv"><span>Nutzt</span><b>5</b></div><div class="kv"><span>Guides</span><b>4</b></div><div class="kv"><span>Sichtbarkeit</span><b>public</b></div></div></div>
<table><thead><tr><th>Element</th><th class="n">Wird genutzt von</th><th class="n">Nutzt</th><th class="n">Guides</th></tr></thead><tbody>
<tr><td><b>Purchase Request</b><small>Data Object, Table 50200</small></td><td class="n">13</td><td class="n">1</td><td class="n">–</td></tr>
<tr class="on"><td><b>Purchase Requests</b><small>Application Interface, Page 50210</small></td><td class="n">8</td><td class="n">5</td><td class="n">4</td></tr>
<tr><td><b>Purchase Request Mgt.</b><small>Application Component, Codeunit 50220</small></td><td class="n">5</td><td class="n">7</td><td class="n">–</td></tr>
</tbody></table></div>'''
def opt(k,name,claim,ps):
    return f'''<section class="opt"><div><h2>{k} · {name}</h2><p style="margin-top: 4px; max-width: 900px">{claim}</p></div>
{mock(k)}
<div class="meta">{''.join(f'<p>{p}</p>' for p in ps)}</div></section>'''
body=f'''<div class="dz" style="max-width: 1440px; margin: 0 auto; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 36px">
<div><h1>Drei weitere Richtungen, aus dem Gegenstand abgeleitet</h1><p style="max-width: 900px">Die erste Runde waren drei Stimmungen. Diese drei kommen aus dem, was BC Atlas ist: ein Netz aus Beziehungen, ein ArchiMate-Modell, ein Werkzeug für Business Central. Der Unterschied liegt deshalb vor allem darin, wie die Karte selbst gezeichnet wird.</p></div>
{opt('D','Liniennetz','Die Karte als Netzplan. Beziehungen sind farbige Linien, die in 45-Grad-Winkeln laufen; Elemente sind Stationen. Die Farbe gehört der Beziehung, die Form dem Element.',['<b>Warum.</b> Ein Netzplan ist die Darstellung, die Menschen für „was hängt mit was zusammen“ am besten lesen. Eine Linie verfolgt man mit dem Auge, auch wenn es viele sind.','<b>Merkmale.</b> Kräftige Linien, weiße Stationen mit schwarzem Rand, Schrift aus der Beschilderung, Gelb nur für die Auswahl. Sonst Schwarz und Weiß.','<b>Folge.</b> Die Farbe je AL-Typ entfällt auf der Karte; der Typ ist die Form der Station. Bei sehr vielen Kanten braucht es Bündelung.'])}
{opt('E','ArchiMate-Notation','Die Karte sieht aus wie ein ArchiMate-Diagramm: Kästen in den Farben der Layer, das Symbol des Elements in der Ecke, Beziehungen mit den Pfeilen der Notation.',['<b>Warum.</b> Wenn BC Atlas ArchiMate spricht, kann es auch so aussehen. Architekten erkennen es sofort, und der Export sieht aus wie das Werkzeug.','<b>Merkmale.</b> Application-Layer hellblau, Business-Layer gelb, schwarze dünne Linien, rechtwinklige Führung. Die Bedienung drumherum bleibt grau und still.','<b>Folge.</b> Farbe zeigt den Layer, nicht den AL-Typ; der steht als zweite Zeile im Kasten. Die Layer-Farben sind die übliche Konvention und nicht gegen die Spezifikation geprüft.'])}
{opt('F','Wie Business Central','BC Atlas sieht aus wie eine Seite in Business Central: Kopfband, Aktionsleiste, Liste und rechts eine FactBox.',['<b>Warum.</b> Wer AL schreibt oder ein BC-Projekt verantwortet, kennt diese Oberfläche. Nichts muss gelernt werden; Guides und Export passen zu dem, was der Kunde täglich sieht.','<b>Merkmale.</b> Schrift und Abstände wie in Business Central, das Blaugrün als einzige Farbe der Bedienung, kaum Rundung, Elemente als Karten mit farbigem Streifen je AL-Typ.','<b>Folge.</b> Am wenigsten eigenes Gesicht. In VS Code wirkt es fremd; dort müsste es dem Editor-Thema folgen.'])}
<section style="border: 1px dashed rgba(15,23,42,.3); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 8px"><p style="max-width: 900px"><b>Empfehlung: D für die Karte, mit den Pfeilspitzen aus E.</b> D gibt BC Atlas ein eigenes Bild, das man wiedererkennt, und löst das eigentliche Problem der Karte: viele Linien lesbar zu machen. Die ArchiMate-Notation aus E bleibt als Form „Diagramm“ erhalten, wo sie hingehört.</p></section>
</div>'''
html=f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – Designrichtungen 2</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Overpass:wght@400;600;700&family=Source+Sans+3:wght@400;600;700&family=Noto+Sans:wght@400;600&display=swap">
<style>{CSS}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":2600}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open(P+'Design2.dc.html','w').write(html)
c=json.load(open(P+'canvas.json'))
c['boards']['Design.dc.html']['title']='Design – Runde 1, verworfen'
c['boards']['Design2.dc.html']={"expand":"fill","x":1700,"y":9300,"w":1440,"h":2600,"title":"Design – Runde 2"}
if 'Design2.dc.html' not in c['order']: c['order'].append('Design2.dc.html')
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
