import json,re
P='project/'
src=open('gen_typen.py').read(); ns={}; exec(src.split("R=[('table'")[0],ns)
shape=ns['shape']
N=[(150,95,'page','Purchase Requests'),(150,250,'page','Purchase Request Setup'),(400,70,'codeunit','Purchase Request Mgt.'),(400,185,'codeunit','Purchase Order Creation'),(640,120,'table','Purchase Request'),(640,265,'table','Purchase Request Setup'),(400,300,'permissionset','PR - APPROVE')]
E=[(0,2,'calls'),(0,4,'writes'),(2,4,'writes'),(3,4,'reads'),(2,3,'calls'),(1,5,'source'),(2,5,'reads'),(6,4,'permits')]
EC={'calls':'#5B7A9E','writes':'#C2410C','reads':'#1D6FB8','source':'#2F7D4F','permits':'#7C3AED'}
ECD={'calls':'#9db4d0','writes':'#f59a62','reads':'#6fb3f2','source':'#6fcf97','permits':'#b79bf7'}
def graph(st,dark=False):
    W,H=800,350; s=''
    ec=ECD if dark else EC
    if st>=3:
        s+=f'<defs><pattern id="dg{int(dark)}" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="var(--dot)"/></pattern></defs><rect x="-250" y="-85" width="1450" height="495" fill="url(#dg{int(dark)})"/>'
        s+=f'<rect x="60" y="30" width="680" height="300" rx="18" fill="var(--hull)" stroke="var(--hull-line)"/><text x="78" y="52" style="font-size:12px;font-weight:600;fill:var(--mute)">BCA.Example.Purchasing</text>'
    for a,b,k in E:
        x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
        hot=a==0 or b==0
        op=1 if (st<2 or hot) else .35
        wd=2.4 if (st>=2 and hot) else 1.6
        if st>=2 and x1!=x2: d=f'M{x1} {y1}C{(x1+x2)/2} {y1} {(x1+x2)/2} {y2} {x2} {y2}'
        else: d=f'M{x1} {y1}L{x2} {y2}'
        s+=f'<path d="{d}" fill="none" stroke="{ec[k]}" stroke-width="{wd}" opacity="{op}"{" stroke-dasharray=\"5 4\"" if k=="permits" else ""}/>'
    for i,(x,y,t,l) in enumerate(N):
        sel=i==0; dim=st>=2 and i in (1,5,6,3)
        g=shape(t,x,y,13 if st<2 else (15 if sel else 12))
        if sel: s+=f'<circle cx="{x}" cy="{y}" r="{24 if st<2 else 27}" fill="var(--sel)" stroke="var(--acc)" stroke-width="{1.5 if st<2 else 2}"/>'
        lab=f'<text x="{x}" y="{y+36}" text-anchor="middle" style="font-weight:{650 if sel else 400}"{" stroke=\"var(--canvas)\" stroke-width=\"4\" paint-order=\"stroke\"" if st>=2 else ""}>{l}</text>'
        s+=f'<g opacity="{.55 if dim else 1}">{g}{lab}</g>'
    vb=f"0 0 {W} {H}" if st<2 else "-250 -85 1450 495"
    return f'<svg role="img" aria-label="Kartenausschnitt des Purchasing-Beispiels" viewBox="{vb}" preserveAspectRatio="xMidYMid meet">{s}</svg>'
def seg(items,on): return '<span class="sg">'+''.join(f'<span class="{"on" if a==on else ""}">{a}</span>' for a in items)+'</span>'
def dd(k,v): return f'<span class="dd">{k} <b>{v}</b> ⌄</span>'
INS='''<div class="ins"><span class="sm">Application Interface · Page 50210</span><b class="h">Purchase Requests</b><span class="chip">1 Hinweis · Seite schreibt direkt</span>
<div class="kv"><span>Wird genutzt von</span><b>8</b></div><div class="kv"><span>Nutzt</span><b>5</b></div><div class="kv"><span>Guides</span><b>4</b></div><div class="kv"><span>Sichtbarkeit</span><b>public</b></div><span class="lk">Quelltext öffnen</span></div>'''
LEG=lambda ec: '<div class="leg">'+''.join(f'<span><i style="background: {c}"></i>{n}</span>' for n,c in [('Triggering · calls',ec['calls']),('Access · writes',ec['writes']),('Access · reads',ec['reads']),('Association · permits',ec['permits'])])+'</div>'
def mock(st,dark=False):
    ec=ECD if dark else EC
    cls=f'm s{st}'+(' dk' if dark else '')
    chips='<span class="ch">Bereich: ohne Modul Test ✕</span><span class="ch">Element: ohne Business Role ✕</span>'
    if st==0:
        return f'''<div class="{cls}">
<div class="ab"><span class="logo">A</span><b class="pn">BC Atlas Purchasing Example</b>{seg(['Start','Karte','Einrichten'],'Karte')}<span class="fi">Find</span><span class="sp"></span><span class="tx">Check</span><span class="tx">Story ⌄</span><span class="tx">Export ⌄</span></div>
<div class="ab">{seg(['Landschaft','Apps','Module','Objekte','Prozeduren'],'Objekte')}{dd('Viewpoint','Layered')}{dd('Status','Health')}<span class="grp">{dd('Stand','Arbeitskopie')}{dd('Vergleichen mit','main')}<span class="dd">Änderungen zeigen</span></span><span class="sp"></span>{seg(['2D','Diagramm','3D','Liste'],'2D')}</div>
<div class="ab"><span class="sm">Filter</span>{chips}<span class="sp"></span><span class="sm">10 von 16 Knoten · 20 von 53 Beziehungen</span>{dd('Gespeicherte Filter','')}</div>
<div class="bd"><div class="side"><b>Filter</b><span class="sm">Bereich · 1 von 2 Modulen</span><span class="sm">Umfang · Tiefe alle</span><span class="sm">Elemente · 4 von 5</span><span class="sm">Beziehungen · 6 von 8</span></div><div class="cv">{graph(0)}</div>{INS}</div></div>'''
    if st==1:
        return f'''<div class="{cls}">
<div class="ab"><span class="logo">A</span><b class="pn">Purchasing Example</b>{seg(['Start','Karte','Einrichten'],'Karte')}<span class="sp"></span><span class="fi">Suchen</span><span class="tx">Prüfen</span><span class="tx">Story</span><span class="bt">Exportieren</span></div>
<div class="ab">{seg(['Landschaft','Apps','Module','Objekte','Prozeduren'],'Objekte')}{dd('Viewpoint','Layered')}{dd('Status','Health')}{dd('Vergleich','main')}<span class="sp"></span>{seg(['2D','Diagramm','3D','Liste'],'2D')}</div>
<div class="bd"><div class="side"><b>Filter <span class="cnt">2 aktiv</span></b>{chips}<span class="sm">10 von 16 Elementen</span><span class="lk">Filter bearbeiten</span></div><div class="cv">{graph(1)}{LEG(ec)}</div>{INS}</div></div>'''
    return f'''<div class="{cls}">
<div class="ab"><span class="logo">A</span><b class="pn">Purchasing Example</b>{seg(['Start','Karte','Einrichten'],'Karte')}<span class="sp"></span><span class="fi">Suchen</span><span class="tx">Prüfen</span><span class="tx">Story</span><span class="bt">Exportieren</span></div>
<div class="stage"><div class="cv">{graph(st,dark)}</div>
<div class="fl tl">{seg(['Landschaft','Apps','Module','Objekte','Prozeduren'],'Objekte')}<span class="pill">{dd('Viewpoint','Layered')}{dd('Status','Health')}{dd('Vergleich','main')}</span></div>
<div class="fl tr">{seg(['2D','Diagramm','3D','Liste'],'2D')}</div>
<div class="fl ml"><span class="pill col"><span class="dd"><b>Filter</b> 2 aktiv</span>{chips}</span></div>
<div class="fl bl">{LEG(ec)}</div>
<div class="fl br"><span class="pill"><span class="dd">−</span><span class="dd"><b>100 %</b></span><span class="dd">+</span><span class="dd">Einpassen</span></span></div>
<div class="fl rr">{INS}</div></div></div>'''
CSS='''
.dz{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a}
.dz h1{margin:0 0 8px;font-size:32px;font-weight:650}.dz h2{margin:0;font-size:22px;font-weight:650}
.dz p{margin:0;font-size:15px;line-height:22px;color:#334155}
.opt{display:flex;flex-direction:column;gap:12px}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px 32px}
.m{--bg:#fff;--canvas:#f4f6fb;--panel:#fff;--ink:#0f172a;--mute:#64748b;--line:rgba(15,23,42,.12);--acc:#2f6fe0;--sel:rgba(47,111,224,.12);--seg:#eef1f7;--warn:#92400e;--warn-bg:rgba(180,83,9,.12);--dot:transparent;--hull:transparent;--hull-line:transparent;--ff:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
font-family:var(--ff);font-size:14px;color:var(--ink);background:var(--bg);border:1px solid rgba(15,23,42,.2);border-radius:12px;overflow:hidden}
.m *{box-sizing:border-box}
.m .ab{display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;padding:8px 16px;background:var(--panel);border-bottom:1px solid var(--line)}
.m .logo{width:24px;height:24px;border-radius:6px;background:var(--acc);color:#fff;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.m .pn{font-size:15px;font-weight:650}.m .sp{flex:1 1 10px}
.m .sg{display:inline-flex;background:var(--seg);border-radius:8px;padding:3px;gap:2px}
.m .sg span{padding:7px 13px;border-radius:6px;color:var(--mute)}
.m .sg span.on{background:var(--panel);color:var(--ink);font-weight:600;box-shadow:0 1px 2px rgba(15,23,42,.18)}
.m .dd{border:1px solid var(--line);border-radius:8px;padding:7px 11px;color:var(--mute);white-space:nowrap}.m .dd b{color:var(--ink)}
.m .grp{display:inline-flex;border:1px solid rgba(15,23,42,.22);border-radius:8px;overflow:hidden}.m .grp .dd{border:0;border-radius:0;border-left:1px solid var(--line)}.m .grp .dd:first-child{border-left:0}
.m .fi{flex:0 1 220px;border:1px solid var(--line);border-radius:8px;padding:7px 12px;color:var(--mute)}
.m .tx{padding:7px 8px}.m .bt{padding:7px 14px;border-radius:8px;background:var(--acc);color:#fff;font-weight:600}
.m .sm{font-size:13px;color:var(--mute)}.m .lk{color:var(--acc);font-weight:600;font-size:13px}
.m .ch{background:var(--sel);color:var(--acc);border-radius:999px;padding:5px 11px;font-size:13px;font-weight:600;white-space:nowrap}
.m .bd{display:flex;flex-wrap:wrap;background:var(--canvas);gap:16px;padding:16px}
.m .side{flex:0 1 210px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.m .side .cnt{font-weight:400;color:var(--mute);font-size:13px;margin-left:6px}
.m .cv{flex:2 1 420px;min-width:0;background:var(--panel);border:1px solid var(--line);border-radius:10px;position:relative}
.m .cv svg{display:block;width:100%;height:350px}.m .cv text{font-family:var(--ff);font-size:13px;fill:var(--ink)}
.m .ins{flex:0 1 250px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:7px;align-items:stretch}
.m .ins .h{font-size:18px;font-weight:650}
.m .chip{align-self:flex-start;background:var(--warn-bg);color:var(--warn);border-radius:6px;padding:2px 9px;font-size:13px;font-weight:600}
.m .kv{display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line);color:var(--mute)}.m .kv b{color:var(--ink);font-variant-numeric:tabular-nums}
.m .leg{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--mute)}.m .leg i{display:inline-block;width:18px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle}
.s1 .cv .leg{position:absolute;left:12px;top:10px}
.s1 .ab{border-bottom-color:transparent;padding:10px 16px 4px}.s1 .ab+.ab{padding:4px 16px 10px;border-bottom:1px solid var(--line)}
.s1 .dd{border-color:transparent;background:var(--seg)}
.s1 .side,.s1 .ins{border:0;background:none;padding:6px 2px}.s1 .bd{gap:20px}
.s1 .ch{background:var(--panel);border:1px solid var(--line);color:var(--ink);font-weight:400}
.s2 .stage,.s3 .stage{position:relative;background:var(--canvas)}
.s2 .cv,.s3 .cv{border:0;border-radius:0;background:none}
.s2 .cv svg,.s3 .cv svg{height:470px}
.m .fl{position:absolute;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}
.m .tl{left:14px;top:14px}.m .tr{right:292px;top:68px}.m .ml{left:14px;top:70px}.m .bl{left:14px;bottom:14px}.m .br{right:292px;bottom:14px}.m .rr{right:14px;top:14px;bottom:14px}
.m .fl .sg,.m .fl .pill,.m .fl .leg,.m .fl .ins{background:var(--panel);border:1px solid var(--line);border-radius:12px;box-shadow:0 4px 16px rgba(15,23,42,.10)}
.m .fl .sg{padding:4px}.m .pill{display:inline-flex;padding:4px;gap:2px;align-items:center}.m .pill.col{flex-direction:column;align-items:flex-start;padding:8px;gap:6px}
.m .fl .dd{border:0;padding:7px 10px}.m .fl .leg{padding:8px 12px}
.m .fl .ins{width:264px;height:100%;border-radius:12px}
.s3{--canvas:#edf1f9;--ink:#0b1b3a;--mute:#5a6b8c;--line:rgba(11,27,58,.12);--seg:#e6ebf6;--dot:rgba(11,27,58,.14);--hull:rgba(47,111,224,.05);--hull-line:rgba(47,111,224,.25);--ff:"Hanken Grotesk",system-ui,sans-serif}
.s3 .logo{border-radius:50%;background:var(--ink)}.s3 .bt{background:var(--ink)}
.s3 .pn{font-size:16px;font-weight:700;letter-spacing:-.01em}.s3 .ins .h{font-size:20px;font-weight:700;letter-spacing:-.01em}
.s3 .sg span.on{background:var(--ink);color:#fff;box-shadow:none}
.s3.dk{--bg:#0e1730;--canvas:#0a1226;--panel:#152040;--ink:#eaf0ff;--mute:#9aa9cc;--line:rgba(154,169,204,.22);--acc:#7fb0ff;--sel:rgba(127,176,255,.18);--seg:#0e1730;--warn:#ffc27a;--warn-bg:rgba(255,194,122,.16);--dot:rgba(154,169,204,.18);--hull:rgba(127,176,255,.06);--hull-line:rgba(127,176,255,.3);border-color:#0e1730}
.s3.dk .sg span.on,.s3.dk .bt,.s3.dk .logo{background:var(--acc);color:#0a1226}
.tk{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px 32px}
.tk h3{margin:0 0 8px;font-size:15px;font-weight:650}
.sw{display:flex;flex-wrap:wrap;gap:8px 14px;font-size:13px;color:#475569}.sw span{display:inline-flex;align-items:center;gap:6px}
.sw i{width:22px;height:22px;border-radius:6px;border:1px solid rgba(15,23,42,.18);display:inline-block}
.ty div{display:flex;align-items:baseline;gap:12px;color:#0b1b3a;font-family:"Hanken Grotesk",system-ui,sans-serif}.ty small{font:13px system-ui,sans-serif;color:#64748b;min-width:92px}
'''
def opt(title,claim,m,ps):
    return f'<section class="opt"><div><h2>{title}</h2><p style="margin-top: 4px; max-width: 900px">{claim}</p></div>{m}<div class="meta">{"".join(f"<p>{p}</p>" for p in ps)}</div></section>'
def sw(items): return '<div class="sw">'+''.join(f'<span><i style="background: {c}"></i>{n}</span>' for n,c in items)+'</div>'
tokens=f'''<section style="background: #fff; border: 1px solid rgba(15,23,42,.12); border-radius: 12px; padding: 20px"><h2 style="margin-bottom: 14px">Stufe 3 im Detail</h2><div class="tk">
<div><h3>Flächen und Text</h3>{sw([('Zeichenfläche','#edf1f9'),('Fläche','#ffffff'),('Text','#0b1b3a'),('Nebentext','#5a6b8c'),('Auswahl','#2f6fe0')])}<p style="margin-top: 8px">Die Grautöne sind leicht ins Blau gezogen. Das Blau von heute bleibt, steht aber nur noch für Auswahl und Links; Knöpfe sind dunkel.</p></div>
<div><h3>Elemente, wie heute</h3>{sw([('Table','#2563eb'),('Page','#15803d'),('Codeunit','#b45309'),('Report','#7e22ce'),('Permission Set','#475569')])}<p style="margin-top: 8px">Farbe und Symbol je AL-Typ ändern sich nicht. Neu ist nur: was nicht zur Auswahl gehört, tritt zurück.</p></div>
<div><h3>Befunde</h3>{sw([('Fehler','#991b1b'),('Warnung','#92400e'),('Hinweis','#1d4fb0'),('in Ordnung','#166534')])}<p style="margin-top: 8px">Getrennt von der Auswahlfarbe und immer mit Wort, nie nur als Farbe.</p></div>
<div class="ty"><h3 style="font-family: system-ui, sans-serif">Schrift</h3><div><small>28 · Seitentitel</small><b style="font-size: 28px; letter-spacing: -.01em; white-space: nowrap">Purchasing Example</b></div><div><small>20 · Auswahl</small><b style="font-size: 20px">Purchase Requests</b></div><div><small>14 · Bedienung</small><span style="font-size: 14px">Viewpoint Layered</span></div><div><small>13 · Karte, Tabelle</small><span style="font-size: 13px">Wird genutzt von 8</span></div></div>
<div><h3>Maße</h3><p>Abstände 4, 8, 12, 16, 24. Rundung 6 für Marken, 8 für Felder, 12 für schwebende Flächen. Ein Schatten, nur für das, was über der Karte liegt. Klickflächen mindestens 44 hoch wie bisher.</p></div>
<div><h3>Was gleich bleibt</h3><p>Aufbau, Namen, Schalter und alle Inhalte der bisherigen Boards. Die Stufen ändern Anordnung und Gewicht, nicht die Funktion.</p></div>
</div></section>'''
body=f'''<div class="dz" style="max-width: 1440px; margin: 0 auto; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 36px">
<div><h1>Vom jetzigen Design aus weiter</h1><p style="max-width: 900px">Ausgangspunkt ist das Aussehen der bisherigen Boards: hell, Systemschrift, ein Blau, weiße Karten. Darunter drei Stufen, die aufeinander aufbauen. Jede zeigt denselben Bildschirm, die Karte des Purchasing-Beispiels mit ausgewählter Page. Man kann nach jeder Stufe aufhören.</p></div>
{opt('Heute','So sehen die Boards jetzt aus.',mock(0),['<b>Was gut ist.</b> Ruhig, lesbar, nichts lenkt ab. Symbol und Farbe je AL-Typ tragen.','<b>Was stört.</b> Drei Leisten übereinander nehmen ein Fünftel der Höhe. Alles ist ein weißer Kasten mit Rand; nichts ist wichtiger als das andere.','<b>Die Karte.</b> Sie ist ein Kasten unter vielen, obwohl sie die Hauptsache ist.'])}
{opt('Stufe 1 · Aufräumen','Gleiches Aussehen, weniger davon. Zwei Leisten statt drei, Ränder nur noch um die Karte, aktive Filter als Zusammenfassung.',mock(1),['<b>Leisten.</b> Stand, Vergleich und „Änderungen zeigen“ werden ein Schalter „Vergleich“. Die Filterzeile wandert in die Spalte links.','<b>Ränder.</b> Filter und Inspector stehen frei auf dem Grund. Nur die Karte ist eine Fläche, dadurch wird sie zur Hauptsache.','<b>Wörter.</b> Bedienung auf Deutsch und als Tätigkeit: Suchen, Prüfen, Exportieren. Eine Hauptaktion ist gefüllt, der Rest ist Text.','<b>Legende.</b> Die Beziehungen stehen in der Karte, wo man sie braucht.'])}
{opt('Stufe 2 · Karte zuerst','Die Karte füllt den Bildschirm. Schalter, Filter, Legende und Inspector liegen als schwebende Flächen darüber.',mock(2),['<b>Platz.</b> Die Karte bekommt die ganze Breite und Höhe. Das zählt bei BCApps, wo jeder Pixel Knoten zeigt.','<b>Auswahl führt.</b> Was mit der Auswahl verbunden ist, bleibt kräftig; der Rest tritt zurück. Linien laufen in Bögen und kreuzen Namen seltener.','<b>Ecken haben Aufgaben.</b> Oben links wohin man schaut, oben rechts wie es gezeichnet ist, rechts was gewählt ist, unten Legende und Zoom.','<b>Überall gleich.</b> Liste und Diagramm nutzen dieselben Ecken; nur die Mitte wechselt.'])}
{opt('Stufe 3 · Eigenes Gesicht','Stufe 2 mit eigener Schrift, getönten Flächen, Punktraster und sichtbaren Modulgrenzen. Darunter dasselbe in Dunkel.',mock(3)+mock(3,True),['<b>Schrift.</b> Eine eigene Groteske statt der Systemschrift; Titel enger und kräftiger. In VS Code kann sie der Editor-Schrift weichen.','<b>Farbe.</b> Dunkelblau als Tinte, Blau nur für Auswahl. Die Element-Farben sind damit die einzigen bunten Dinge auf der Karte.','<b>Zeichenfläche.</b> Feines Punktraster und das Modul als getönte Fläche geben der Karte Halt, ohne Kästen.','<b>Dunkel.</b> Gleiche Regeln, eigene Werte; die Farben der Elemente und Linien sind dafür aufgehellt.'])}
{tokens}
</div>'''
html=f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – Designentwicklung</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700&display=swap">
<style>{CSS}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":4300}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open(P+'Design4.dc.html','w').write(html)
c=json.load(open(P+'canvas.json'))
c['boards']['Design3.dc.html']['title']='Design – Runde 3, verworfen'
c['boards']['Design4.dc.html']={"expand":"fill","x":4740,"y":9300,"w":1440,"h":4300,"title":"Design – Entwicklung aus dem jetzigen Stand"}
if 'Design4.dc.html' not in c['order']: c['order'].append('Design4.dc.html')
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
