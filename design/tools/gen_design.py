import json
P='project/'
CSS='''
.dz{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a}
.dz h1{margin:4px 0 6px;font-size:32px;font-weight:650}
.dz .lbl{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#475569;margin:0}
.dz p{margin:0;font-size:15px;line-height:22px;color:#334155}
.opt{display:flex;flex-direction:column;gap:14px}
.opt h2{margin:0;font-size:24px;font-weight:650}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px 32px}
.sws{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:13px;color:#475569}
.sws i{width:28px;height:28px;border-radius:6px;border:1px solid rgba(15,23,42,.2);display:inline-block}
.m{--bg:#fff;--canvas:#f4f6f9;--panel:#fff;--ink:#0f172a;--mute:#5b6676;--line:rgba(15,23,42,.14);--acc:#2f6fe0;--acc-ink:#fff;--sel:rgba(47,111,224,.10);--warn:#b45309;--warn-bg:rgba(180,83,9,.12);--r:8px;--ff:system-ui,sans-serif;--fd:var(--ff);--fm:ui-monospace,Menlo,Consolas,monospace;--t:#2563eb;--p:#15803d;--c:#b45309;--s:#64748b;--edge:#64748b;--nodebg:#fff;--fs:14px;--pad:10px;
background:var(--bg);color:var(--ink);font-family:var(--ff);font-size:var(--fs);border:1px solid var(--line);border-radius:12px;overflow:hidden}
.m *{box-sizing:border-box}
.m .ab{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:var(--pad) 16px;border-bottom:1px solid var(--line);background:var(--panel)}
.m .logo{width:26px;height:26px;border-radius:var(--r);background:var(--acc);color:var(--acc-ink);display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-family:var(--fd)}
.m .pn{font-family:var(--fd);font-weight:650;font-size:16px}
.m .sg{display:inline-flex;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;background:var(--canvas)}
.m .sg span{padding:calc(var(--pad) - 2px) 12px;color:var(--mute)}
.m .sg span.on{background:var(--panel);color:var(--ink);font-weight:650;box-shadow:inset 0 -2px 0 var(--acc)}
.m .dd{border:1px solid var(--line);border-radius:var(--r);padding:calc(var(--pad) - 2px) 12px;background:var(--panel);color:var(--mute)}
.m .dd b{color:var(--ink);font-weight:650}
.m .fi{flex:1 1 140px;max-width:240px;border:1px solid var(--line);border-radius:var(--r);padding:calc(var(--pad) - 2px) 12px;color:var(--mute);background:var(--canvas)}
.m .bt{border-radius:var(--r);padding:calc(var(--pad) - 2px) 14px;background:var(--acc);color:var(--acc-ink);font-weight:650}
.m .bd{display:flex;flex-wrap:wrap;gap:0;background:var(--canvas)}
.m .cv{flex:2 1 520px;min-width:0;position:relative;height:330px;overflow:hidden}
.m .cv svg{width:100%;height:100%;display:block}
.m .cv text{font-family:var(--ff);font-size:13px;fill:var(--ink)}
.m .cv text.g{font-family:var(--fd);font-size:12px;fill:var(--mute);letter-spacing:.06em;text-transform:uppercase}
.m .ins{flex:1 1 300px;background:var(--panel);border-left:1px solid var(--line);padding:16px;display:flex;flex-direction:column;gap:8px}
.m .ins h3{margin:0;font-family:var(--fd);font-size:19px;font-weight:650}
.m .ins small{color:var(--mute);font-size:13px}
.m .kv{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid var(--line)}
.m .kv span{color:var(--mute)}.m .kv b{font-family:var(--fm);font-weight:600;font-variant-numeric:tabular-nums}
.m .chip{align-self:flex-start;background:var(--warn-bg);color:var(--warn);border-radius:var(--r);padding:3px 10px;font-size:13px;font-weight:650}
.m table{width:100%;border-collapse:collapse;background:var(--panel);border-top:1px solid var(--line)}
.m th{text-align:left;font-size:12px;color:var(--mute);font-weight:600;padding:8px 16px;border-bottom:1px solid var(--line);font-family:var(--fd);letter-spacing:.04em;text-transform:uppercase}
.m td{padding:var(--pad) 16px;border-bottom:1px solid var(--line)}
.m td.n,.m th.n{text-align:right;font-family:var(--fm);font-variant-numeric:tabular-nums}
.m tr.on td{background:var(--sel)}
.m td small{color:var(--mute);margin-left:8px}
.mA{--r:3px;--pad:7px;--fs:13px;--canvas:#f3f4f6;--line:rgba(17,24,39,.16);--acc:#0b63c5;--sel:rgba(11,99,197,.10);--ff:"IBM Plex Sans",system-ui,sans-serif;--fd:"IBM Plex Sans",system-ui,sans-serif;--fm:"IBM Plex Mono",ui-monospace,Menlo,monospace}
.mA .sg span.on{box-shadow:inset 0 -2px 0 var(--acc)}
.mB{--bg:#f2f5f4;--canvas:#e9efee;--panel:#fbfcfb;--ink:#12283a;--mute:#4f6473;--line:rgba(18,40,58,.20);--acc:#12283a;--acc-ink:#f2f5f4;--sel:rgba(15,118,110,.12);--warn:#a8320a;--warn-bg:rgba(168,50,10,.12);--r:2px;--ff:"Public Sans",system-ui,sans-serif;--fd:"Newsreader",Georgia,serif;--fm:"Public Sans",system-ui,sans-serif;--t:#1b4f8f;--p:#0f766e;--c:#a8320a;--s:#4f6473;--edge:#12283a;--nodebg:#fbfcfb}
.mB .sg span.on{box-shadow:none;background:var(--ink);color:var(--bg)}
.mB .pn{font-size:19px;font-weight:600}.mB .ins h3{font-size:23px;font-weight:600}
.mB th{font-family:var(--ff)}
.mC{--bg:#0f1430;--canvas:#0b0f26;--panel:#161c40;--ink:#eef1ff;--mute:#a3acd6;--line:rgba(163,172,214,.22);--acc:#7cc7ff;--acc-ink:#0b0f26;--sel:rgba(124,199,255,.14);--warn:#ffc46b;--warn-bg:rgba(255,196,107,.16);--r:12px;--pad:10px;--ff:"Manrope",system-ui,sans-serif;--fd:"Manrope",system-ui,sans-serif;--fm:"JetBrains Mono",ui-monospace,Menlo,monospace;--t:#7cc7ff;--p:#7be0b0;--c:#ffc46b;--s:#a3acd6;--edge:#6f7ab8;--nodebg:#161c40}
.mC .sg span.on{box-shadow:none;background:var(--acc);color:var(--acc-ink)}
'''
def graph(kind):
    # nodes: (x,y,type,label)
    N=[(150,90,'p','Purchase Requests'),(150,230,'p','Purchase Request Setup'),(390,70,'c','Purchase Request Mgt.'),(390,180,'c','Purchase Order Creation'),(640,110,'t','Purchase Request'),(640,250,'t','Purchase Request Setup'),(390,285,'s','PR - APPROVE')]
    E=[(0,2),(0,4),(2,4),(3,4),(2,3),(1,5),(2,5),(6,4)]
    bg=''
    if kind=='B':
        bg='<defs><pattern id="gridB" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="rgba(18,40,58,.10)" stroke-width="1"/></pattern></defs><rect width="800" height="330" fill="url(#gridB)"/>'+''.join(f'<ellipse cx="640" cy="180" rx="{r}" ry="{r*0.75}" fill="none" stroke="rgba(18,40,58,.13)" stroke-width="1"/>' for r in (90,130,170))
    if kind=='C':
        bg='<defs><radialGradient id="glowC" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#1c2560"/><stop offset="1" stop-color="#0b0f26"/></radialGradient></defs><rect width="800" height="330" fill="url(#glowC)"/>'
    cols=''.join(f'<text class="g" x="{x}" y="28" text-anchor="middle">{t}</text>' for x,t in [(150,'Application Interface'),(390,'Application Component'),(640,'Data Object')])
    es=''
    for a,b in E:
        x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
        es+=f'<path d="M{x1} {y1}L{x2} {y2}" stroke="var(--edge)" stroke-width="{1.2 if kind=="B" else 1.6}" opacity="{.9 if kind=="B" else .7}" fill="none"/>'
    ns=''
    for i,(x,y,t,l) in enumerate(N):
        col=f'var(--{t})'; sel=i==0
        if t=='t': sh=f'<rect x="{x-13}" y="{y-11}" width="26" height="22" rx="2" fill="var(--nodebg)" stroke="{col}" stroke-width="2.4"/><path d="M{x-13} {y-4}H{x+13}M{x-4} {y-4}V{y+11}" stroke="{col}" stroke-width="1.6"/>'
        elif t=='p': sh=f'<rect x="{x-14}" y="{y-10}" width="28" height="20" rx="4" fill="var(--nodebg)" stroke="{col}" stroke-width="2.4"/><path d="M{x-14} {y-3}H{x+14}" stroke="{col}" stroke-width="1.6"/>'
        elif t=='c': sh=f'<polygon points="{x-14},{y} {x-7},{y-12} {x+7},{y-12} {x+14},{y} {x+7},{y+12} {x-7},{y+12}" fill="var(--nodebg)" stroke="{col}" stroke-width="2.4" stroke-linejoin="round"/>'
        else: sh=f'<path d="M{x} {y-13}L{x+11} {y-8}V{y+2}Q{x+11} {y+10} {x} {y+14}Q{x-11} {y+10} {x-11} {y+2}V{y-8}Z" fill="var(--nodebg)" stroke="{col}" stroke-width="2.4"/>'
        ring=f'<circle cx="{x}" cy="{y}" r="24" fill="var(--sel)" stroke="var(--acc)" stroke-width="1.5"/>' if sel else ''
        if kind=='C': ring+=f'<circle cx="{x}" cy="{y}" r="20" fill="{col}" opacity=".10"/>'
        ns+=ring+sh+f'<text x="{x}" y="{y+34}" text-anchor="middle"{" font-weight=\"700\"" if sel else ""}>{l}</text>'
    return f'<svg role="img" aria-label="Kartenausschnitt mit sieben Elementen des Purchasing-Beispiels" viewBox="0 0 800 330" preserveAspectRatio="xMidYMid meet">{bg}{cols}{es}{ns}</svg>'
def mock(k):
    return f'''<div class="m m{k}">
<div class="ab"><span class="logo" aria-hidden="true">A</span><span class="pn">BC Atlas Purchasing Example</span><span class="sg"><span>Start</span><span class="on">Karte</span><span>Einrichten</span></span><span class="fi">Find</span><span style="flex: 1 1 10px"></span><span class="bt">Check</span></div>
<div class="ab"><span class="sg"><span>Apps</span><span>Module</span><span class="on">Objekte</span><span>Prozeduren</span></span><span class="dd">Viewpoint <b>Layered</b> ⌄</span><span class="dd">Status <b>Health</b> ⌄</span><span style="flex: 1 1 10px"></span><span class="sg"><span class="on">2D</span><span>Diagramm</span><span>3D</span><span>Liste</span></span></div>
<div class="bd"><div class="cv">{graph(k)}</div>
<div class="ins"><small>Application Interface · Page 50210</small><h3>Purchase Requests</h3><span class="chip">1 Hinweis · Seite schreibt direkt</span>
<div class="kv"><span>Wird genutzt von</span><b>8</b></div><div class="kv"><span>Nutzt</span><b>5</b></div><div class="kv"><span>Guides</span><b>4</b></div><div class="kv"><span>Sichtbarkeit</span><b>public</b></div></div></div>
<table><thead><tr><th>Element · AL-Typ</th><th class="n">Wird genutzt von</th><th class="n">Nutzt</th><th class="n">Guides</th></tr></thead><tbody>
<tr><td><b>Purchase Request</b><small>Data Object · Table 50200</small></td><td class="n">13</td><td class="n">1</td><td class="n">–</td></tr>
<tr class="on"><td><b>Purchase Requests</b><small>Application Interface · Page 50210</small></td><td class="n">8</td><td class="n">5</td><td class="n">4</td></tr>
<tr><td><b>Purchase Request Mgt.</b><small>Application Component · Codeunit 50220</small></td><td class="n">5</td><td class="n">7</td><td class="n">–</td></tr>
</tbody></table></div>'''
def opt(k,name,claim,ps,sw,fonts):
    s=''.join(f'<i style="background: {c}" title="{c}"></i>' for c in sw)
    return f'''<section class="opt"><div><p class="lbl">Option {k}</p><h2>{name}</h2><p style="margin-top: 4px; max-width: 900px">{claim}</p></div>
{mock(k)}
<div class="meta">{''.join(f'<p>{p}</p>' for p in ps)}<p class="sws">{s}<span>{fonts}</span></p></div></section>'''
body=f'''<div class="dz" style="max-width: 1440px; margin: 0 auto; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 36px">
<div><p class="lbl">BC Atlas · Design</p><h1>Drei Richtungen für das Aussehen</h1><p style="max-width: 900px">Dreimal derselbe Ausschnitt: Kopfzeile, Schalter, Karte, Inspector und Liste, mit den echten Werten aus <code>examples/purchasing-app</code>. Aufbau und Inhalt sind gleich; es ändern sich Schrift, Farbe, Dichte und die Zeichenfläche. Die übrigen Boards bleiben, wie sie sind, bis eine Richtung gewählt ist.</p></div>
{opt('A','Werkbank','Ein Werkzeug neben dem Editor. Dicht, kantig, sachlich; es sieht in VS Code aus, als gehöre es dazu.',['<b>Für wen.</b> Entwickler, die viel auf einmal sehen wollen. Passt am besten zur VS Code Extension und zur Liste.','<b>Merkmale.</b> Kleine Schrift, enge Zeilen, kaum Rundung, Zahlen in Monospace. Die Farbe der Elemente ist die einzige Farbe neben einem Blau.','<b>Risiko.</b> Für Product Owner und in der exportierten HTML-Datei wirkt es trocken und voll.'],['#ffffff','#f3f4f6','#111827','#0b63c5','#b45309'],'IBM Plex Sans, IBM Plex Mono')}
{opt('B','Seekarte','Ein Atlas, der wie eine Karte aussieht. Papierton, Tinte, Raster und Höhenlinien auf der Zeichenfläche; Überschriften in einer Leseschrift.',['<b>Für wen.</b> Alle, die das System verstehen wollen, auch ohne Code. Trägt den Namen des Produkts und macht Export und Guides zu etwas, das man gern weitergibt.','<b>Merkmale.</b> Kühles Papier statt Weiß, Dunkelblau als Tinte, harte Kanten, feine Linien. Befunde in Signalrot, wie Warnungen auf einer Seekarte.','<b>Risiko.</b> Braucht Sorgfalt im Dunkelmodus und in VS Code, wo das Papier nicht zum Editor passt.'],['#f2f5f4','#e9efee','#12283a','#0f766e','#a8320a'],'Newsreader, Public Sans')}
{opt('C','Leitstand','Ein dunkler Raum mit leuchtenden Elementen. Gemacht für den Graphen, besonders in 3D; weiche Formen, viel Abstand.',['<b>Für wen.</b> Vorführung, Review am großen Bildschirm, die MCP App im Chat. Der Graph steht im Mittelpunkt.','<b>Merkmale.</b> Tiefes Blau statt Schwarz, helle Element-Farben mit leichtem Schein, runde Flächen, größere Zeilen.','<b>Risiko.</b> Dunkel als Grundton passt schlecht zu gedruckten Guides und langen Listen; es bräuchte ein gleichwertiges helles Gegenstück.'],['#0f1430','#161c40','#eef1ff','#7cc7ff','#ffc46b'],'Manrope, JetBrains Mono')}
<section style="border: 1px dashed rgba(15,23,42,.3); border-radius: 12px; padding: 18px 20px; display: flex; flex-direction: column; gap: 8px"><p class="lbl">Empfehlung</p><p style="max-width: 900px"><b>B · Seekarte</b> als Grundrichtung, mit der Dichte von A für Liste und Einrichten. Sie ist die einzige, die zum Namen passt und sich von anderen Werkzeugen unterscheidet. Farbe und Symbol je AL-Typ bleiben in allen drei Richtungen; sie werden nur an den Grundton angepasst. Hell und Dunkel bekommt jede Richtung; gezeigt ist jeweils der Grundton.</p></section>
</div>'''
html=f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – Designrichtungen</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600;700&family=JetBrains+Mono:wght@400;600&family=Manrope:wght@400;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600&family=Public+Sans:wght@400;600;700&display=swap">
<style>{CSS}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":2650}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open(P+'Design.dc.html','w').write(html)
c=json.load(open(P+'canvas.json'))
c['boards']['Design.dc.html']={"expand":"fill","x":180,"y":9300,"w":1440,"h":2650,"title":"Design – drei Richtungen"}
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=1)
