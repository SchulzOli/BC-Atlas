import re,json,math,glob
P='project/'
src=open('gen_typen.py').read(); ns={}; exec(src.split("R=[('table'")[0],ns)
shape,TS,extra=ns['shape'],ns['TS'],ns['extra']
def ico(t): 
    g=shape(t,0,0,9) if t in TS else extra(t)
    return f'<svg aria-hidden="true" width="26" height="24" viewBox="-17 -15 34 30" style="flex: none">{g}</svg>'
Dsrc=open(P+'Dokumentieren.dc.html').read()
css=re.search(r'<style>(.*?)</style>',Dsrc,re.S).group(1)
EX='''
.lt{width:100%;border-collapse:collapse;font-size:14px}
.lt th{text-align:left;font-size:12px;font-weight:600;color:#475569;padding:8px 10px;border-bottom:1px solid rgba(15,23,42,.2);white-space:nowrap}
.lt th button{font:inherit;color:inherit;background:none;border:0;padding:6px 0;min-height:32px;cursor:pointer}
.lt th[aria-sort] button{color:#1d4fb0}
.lt td{padding:8px 10px;border-bottom:1px solid rgba(15,23,42,.08);vertical-align:middle;line-height:20px}
.lt td.n{text-align:right;font-variant-numeric:tabular-nums}.lt th.n{text-align:right}
.lt tr.gr td{background:#eef1f7;font-weight:650;color:#0f172a;padding:8px 10px}
.lt tr.gr td span{font-weight:400;color:#475569;margin-left:8px}
.lt tr.sel td{background:rgba(47,111,224,.08)}
.el{display:flex;align-items:center;gap:8px}.el small{display:block;color:#64748b;font-size:12px;line-height:15px}
'''
def page(fn,title,body,w,h):
    open(P+fn,'w').write(f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – {title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>{css}{EX}</style>
</helmet>
<div style="max-width: 1440px; margin: 0 auto; box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #0f172a">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
''')
FORMS=['2D','Diagramm','3D','Liste']
def seg(items,on,label): return f'<div class="seg" role="group" aria-label="{label}">'+''.join(f'<button aria-pressed="{"true" if a==on else "false"}">{a}</button>' for a in items)+'</div>'
def tb(k,v): return f'<button class="tb" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px"><span style="color: #64748b">{k}</span> <b>{v}</b> ⌄</button>'
CMP='<div class="cmpg" role="group" aria-label="Vergleich mit Git"><button class="tb"><span style="color: #64748b">Stand</span> <b>Arbeitskopie</b> ⌄</button><button class="tb"><span style="color: #64748b">Vergleichen mit</span> <b>main</b> ⌄</button><button class="tb" aria-pressed="false">Änderungen zeigen</button></div>'
def appbar(project):
    return f'''<header style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px 16px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,.12)">
<span aria-hidden="true" style="width: 24px; height: 24px; border-radius: 6px; background: #2f6fe0; color: #ffffff; font-weight: 700; display: inline-flex; align-items: center; justify-content: center">A</span>
<h1 style="margin: 0; font-size: 15px; font-weight: 650">{project}</h1>
{seg(['Start','Karte','Einrichten'],'Karte','Bereich')}
<label style="flex: 1 1 160px; max-width: 260px"><span style="position: absolute; left: -9999px">Suchen</span><input type="search" placeholder="Find" style="width: 100%; box-sizing: border-box; min-height: 44px; border: 1px solid rgba(15,23,42,.12); border-radius: 8px; padding: 8px 12px; font: inherit; font-size: 14px"></label>
<span style="flex: 1 1 20px"></span>
<button class="tb">Check</button><button class="tb">Story ⌄</button><button class="tb">Export ⌄</button>
</header>'''
def bar(level,vp,form):
    return f'''<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 8px 16px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,.12)">
{seg(['Landschaft','Apps','Module','Objekte','Prozeduren'],level,'Ebene')}
{tb('Viewpoint',vp)}{tb('Status','Health')}
{CMP}
<span style="flex: 1 1 20px"></span>
{seg(FORMS,form,'Form')}
</div>'''
def listbar(group,sort,count,groups):
    return f'''<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin-bottom: 10px">
{tb('Gruppieren nach',group)}{tb('Sortieren',sort)}{tb('Spalten','7 von 12')}
<span style="flex: 1 1 20px"></span><span style="font-size: 14px; color: #475569">{count}</span>
</div>'''
def th(name,num=False,sort=None):
    a=f' aria-sort="{sort}"' if sort else ''
    arrow=' ↓' if sort=='descending' else (' ↑' if sort=='ascending' else '')
    return f'<th scope="col"{" class=\"n\"" if num else ""}{a}><button>{name}{arrow}</button></th>'
def el(t,name,sub): return f'<span class="el">{ico(t)}<span><b>{name}</b><small>{sub}</small></span></span>'
EN={'codeunit':'Application Component · Codeunit','table':'Data Object · Table','enum':'Data Object · Enum','page':'Application Interface · Page','permissionset':'Business Role · Permission Set','guide':'Business Process · Guide'}
OBJ=[('table','Purchase Request',50200,13,1,'public',0),('table','Purchase Request Setup',50201,10,0,'public',0),('table','Request Approval Entry',50202,8,0,'public',0),('page','Purchase Requests',50210,8,5,'public',4),('codeunit','Purchase Request Mgt.',50220,5,7,'public',0),('codeunit','Purchase Order Creation',50221,3,2,'public',0),('page','Purchase Request Setup',50212,3,3,'public',1),('enum','Purchase Request Status',50200,2,0,'public',0),('permissionset','PR - REQUEST',50230,1,4,'public',0),('permissionset','PR - APPROVE',50231,1,6,'public',0),('permissionset','PR - ORDER',50232,1,3,'public',0),('permissionset','PR - SETUP',50233,1,2,'public',0),('codeunit','Request Notifications',50222,1,2,'public',0),('page','Request Approval Entries',50213,1,1,'public',0),('permissionset','PR - ADMIN',50234,0,7,'public',0)]
def orow(o,sel=False):
    t,n,i,a,b,v,g=o
    return f'<tr{" class=\"sel\"" if sel else ""}><td>{el(t,n,EN[t]+" "+str(i))}</td><td class="n">{a}</td><td class="n">{b}</td><td>{v}</td><td class="n">{g if g else "–"}</td><td class="n">–</td><td><code>src/…</code></td></tr>'
rows='<tr class="gr"><td colspan="7">BCA.Example.Purchasing<span>15 Elemente · wird genutzt von 1 Modul</span></td></tr>'+''.join(orow(o,o[1]=='Purchase Requests') for o in OBJ)
rows+='<tr class="gr"><td colspan="7">BCA.Example.Purchasing.Test<span>1 Element · nutzt 1 Modul</span></td></tr>'+f'<tr><td>{el("codeunit","Purchase Request UI Tests","Application Component · Codeunit 50240")}</td><td class="n">0</td><td class="n">10</td><td>internal</td><td class="n">–</td><td class="n">–</td><td><code>processes/…</code></td></tr>'
tbl=f'<div style="overflow-x: auto"><table class="lt" style="min-width: 900px"><thead><tr>{th("Element · AL-Typ")}{th("Wird genutzt von",True,"descending")}{th("Nutzt",True)}{th("Sichtbarkeit")}{th("Guides",True)}{th("Befunde",True)}{th("Datei")}</tr></thead><tbody>{rows}</tbody></table></div>'
def note(ps): return '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 12px 32px; margin-top: 10px">'+''.join(f'<p>{p}</p>' for p in ps)+'</div>'
B=appbar('BC Atlas Purchasing Example')+bar('Objekte','Layered','Liste')
B+=f'''<div style="padding: 20px 24px; display: flex; flex-direction: column; gap: 20px">
<section class="card">{listbar('Modul','Wird genutzt von ↓','16 von 16 Elementen · 2 Gruppen',2)}{tbl}
<p class="srcl">Echte Werte aus <code>examples/purchasing-app</code>. Die markierte Zeile ist die Auswahl; sie bleibt beim Wechsel der Form erhalten.</p></section>
<section class="card" style="border-style: dashed"><p class="lbl">Liste · vierte Form, überall · neu</p>
{note(['<b>Eine Form wie die anderen.</b> 2D, Diagramm, 3D und Liste zeigen dieselben Elemente. Die Liste gibt es auf jeder Ebene, in jedem Viewpoint und in der Innenansicht.',
'<b>Filtern.</b> Filterleiste, Bereichsfenster, Find und gespeicherte Filter gelten unverändert. Was der Graph ausblendet, fehlt auch in der Liste.',
'<b>Sortieren.</b> Ein Klick auf eine Spalte sortiert, ein zweiter dreht die Richtung. Sortiert wird innerhalb der Gruppen; die Gruppen ordnen sich nach derselben Spalte.',
'<b>Gruppieren.</b> Dieselbe Auswahl wie auf der Karte: Modul, App, Aspect, Element, Zyklus, berechnet, keine. Jede Gruppe hat eine Kopfzeile mit Anzahl und lässt sich einklappen.',
'<b>Spalten.</b> Kennzahlen aus dem Glossar als Spalten: Wird genutzt von, Nutzt, Instabilität, Guides, Befunde, Geändert. Auf der Ebene Beziehungen zeigt die Liste Von, Beziehung, Nach.',
'<b>Auswahl bleibt.</b> Eine Zeile wählen öffnet den Inspector; der Wechsel zu 2D zeigt denselben Knoten im Fokus.',
'<b>Zugänglich.</b> Die Liste ist eine echte Tabelle: mit Tastatur und Screenreader bedienbar. Sie ist damit auch der Weg für alle, denen ein Graph nichts nützt.',
'<b>In <code>.bca.json</code>.</b> <code>map.form</code> nimmt <code>list</code>; Gruppierung, Sortierung und Spalten stehen im gespeicherten Filter. In der CLI entspricht die Liste der Textausgabe von <code>bca view</code>.'])}
</section></div>'''
page('KarteListe.dc.html','Karte – Liste',B,1440,1500)

# ---- Dokumentieren: alle Guides
GD=[('purchase-request-create','Create a new Purchase Request','PR - REQUEST','Purchase Requests','–','purchase-request-release','CreateRequest_SavesRequest'),
('purchase-request-release','Release a purchase request so that it can be approved','PR - REQUEST','Purchase Requests','purchase-request-create','purchase-request-approve','ReleaseRequest_HandsOverToApprover'),
('purchase-request-approve','Approve a released purchase request','PR - APPROVE','Purchase Requests','purchase-request-release','purchase-request-order','ApproveRequest_LogsApproval'),
('purchase-request-order','Order what an approved purchase request asks for','PR - ORDER','Purchase Requests','purchase-request-approve','–','CreateOrder_MarksRequestOrdered')]
GS=[('purchase-request-setup','Set the highest amount that can be approved','PR - SETUP','Purchase Request Setup','–','–','SetApprovalLimit_SavesLimit')]
def grow(g): 
    i,t,r,p,rq,nx,ts=g
    c=lambda x: '–' if x=='–' else f'<code>{x}</code>'
    return f'<tr><td>{el("guide",t,"Business Process · "+i)}</td><td>{r}</td><td>{p}</td><td>{c(rq)}</td><td>{c(nx)}</td><td class="n">4</td><td><code>{ts}</code></td></tr>'
gt='<tr class="gr"><td colspan="7">purchase-requests<span>4 Guides · 1 Page · 3 Rollen</span></td></tr>'+''.join(grow(g) for g in GD)+'<tr class="gr"><td colspan="7">purchase-setup<span>1 Guide · 1 Page · 1 Rolle</span></td></tr>'+''.join(grow(g) for g in GS)
gt=gt.replace('<td class="n">4</td><td><code>SetApprovalLimit','<td class="n">2</td><td><code>SetApprovalLimit')
gtbl=f'<div style="overflow-x: auto"><table class="lt" style="min-width: 1100px"><thead><tr>{th("Guide",False,"ascending")}{th("Business Role")}{th("Application Interface")}{th("Voraussetzung")}{th("Weiter")}{th("Reichweite",True)}{th("Test")}</tr></thead><tbody>{gt}</tbody></table></div>'
def arrow(x1,y1,x2,y2,col,W,H,dash=False):
    a=math.atan2(y2-y1,x2-x1); hx,hy=x2-9*math.cos(a),y2-9*math.sin(a); px,py=4.5*math.sin(a),-4.5*math.cos(a)
    d=' stroke-dasharray="5 4"' if dash else ''
    return f'<svg aria-hidden="true" viewBox="0 0 {W} {H}" style="position: absolute; left: 0; top: 0; width: {W}px; height: {H}px; pointer-events: none"><path d="M{x1} {y1}L{hx:.1f} {hy:.1f}" stroke="{col}" stroke-width="2" fill="none"{d}/><polygon points="{x2},{y2} {hx+px:.1f},{hy+py:.1f} {hx-px:.1f},{hy-py:.1f}" fill="{col}"/></svg>'
def nd(x,y,w,h,name,sub,border='#64748b',bg='#fff'):
    return f'<div class="nd" style="left: {x}px; top: {y}px; width: {w}px; height: {h}px; border-color: {border}; background: {bg}"><b>{name}</b><small>{sub}</small></div>'
def grp(x,y,w,h,name): return f'<div style="position: absolute; left: {x}px; top: {y}px; width: {w}px; height: {h}px; box-sizing: border-box; border: 1.5px solid #93c5fd; background: rgba(47,111,224,.06); border-radius: 12px; padding: 6px 10px; font-size: 13px; font-weight: 650">{name}</div>'
PU,GR,RO='#6D28D9','#15803d','#475569'
W,H=620,470
short=['Create','Release','Approve','Order']
g2=grp(10,10,300,330,'purchase-requests')+grp(10,356,300,104,'purchase-setup')
for k,s in enumerate(short):
    g2+=nd(30,44+k*72,260,52,s,GD[k][0],PU,'#f5f3ff')
    if k<3: g2+=arrow(160,96+k*72,160,116+k*72,PU,W,H)
    g2+=arrow(400,150,292,70+k*72,GR,W,H,True)
g2+=nd(30,392,260,52,'Set approval limit','purchase-request-setup',PU,'#f5f3ff')
g2+=nd(400,124,200,52,'Purchase Requests','Page 50210',GR,'#f0fdf4')+nd(400,392,200,52,'Purchase Request Setup','Page 50212',GR,'#f0fdf4')+arrow(400,418,292,418,GR,W,H,True)
graph=f'<div style="overflow-x: auto"><div role="img" aria-label="2D-Graph: fünf Guides in zwei Gruppen, vier davon in einer Kette, und die zwei Pages, die ihnen dienen" style="position: relative; width: {W}px; height: {H}px">{g2}</div></div>'
W2,H2=640,470
d2=''.join(f'<span style="position: absolute; top: 0; left: {x}px; font-size: 12px; font-weight: 600; color: #475569">{t}</span>' for x,t in [(0,'Business Role'),(220,'Business Process'),(450,'Application Interface')])
roles=[('PR - REQUEST',60),('PR - APPROVE',190),('PR - ORDER',270),('PR - SETUP',400)]
gy=[30,110,190,270,400]
for n,y in roles: d2+=nd(0,y,170,48,n,'Permission Set',RO,'#f8fafc')
for k,(s,y) in enumerate(zip(short+['Set approval limit'],gy)): d2+=nd(220,y,180,48,s,'Guide',PU,'#f5f3ff')
d2+=nd(450,150,190,48,'Purchase Requests','Page',GR,'#f0fdf4')+nd(450,400,190,48,'Purchase Request Setup','Page',GR,'#f0fdf4')
for (ry,gyy) in [(84,54),(84,134),(214,214),(294,294),(424,424)]: d2+=arrow(170,ry,220,gyy,RO,W2,H2)
for gyy in gy[:4]: d2+=arrow(450,174,400,gyy+24,GR,W2,H2,True)
d2+=arrow(450,424,400,424,GR,W2,H2,True)
diag=f'<div style="overflow-x: auto"><div role="img" aria-label="Diagramm in drei Spalten: vier Business Roles, fünf Guides, zwei Pages" style="position: relative; width: {W2}px; height: {H2}px">{d2}</div></div>'
leg=f'<p class="srcl"><span style="color: {PU}">━</span> Triggering · <code>[NEXT]</code> &nbsp; <span style="color: {GR}">┅</span> Serving · documents &nbsp; <span style="color: {RO}">━</span> Assignment · <code>[PERMISSIONS]</code></p>'
toolbar=f'''<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; margin: 10px 0">{tb('Viewpoint','Business Process Cooperation')}{tb('Gruppieren nach','Feature')}{tb('Sortieren','Ablauf ↑')}<span style="flex: 1 1 20px"></span><span style="font-size: 14px; color: #475569">5 Guides · 2 Gruppen · 5 von 5 UI-Tests dokumentiert</span>{seg(FORMS,'Liste','Form')}</div>'''
ALL=f'''<section class="card">
<p class="lbl">Alle Guides · die Karte im Viewpoint Business Process Cooperation</p>
<p style="margin-top: 4px">Kein eigener Bereich: Guides sind Elemente der Karte. Der Viewpoint zeigt alle auf einmal, gruppiert, in jeder der vier Formen. Hier das echte Beispiel <code>examples/purchasing-app</code> mit fünf UI-Tests.</p>
{toolbar}{gtbl}
<p class="srcl">Form <b>Liste</b>. Reichweite: Objekte, die der Guide über seine Page direkt oder indirekt berührt (Beispielwerte). Eine Zeile öffnet den Guide; „Test“ springt in den Quelltext.</p>
</section>
<div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: stretch">
<section class="card" style="flex: 1 1 560px"><p class="lbl">Dieselben Guides · Form 2D, gruppiert nach Feature</p><div style="margin-top: 10px">{graph}</div>{leg}</section>
<section class="card" style="flex: 1 1 560px"><p class="lbl">Dieselben Guides · Form Diagramm</p><div style="margin-top: 10px">{diag}</div><p class="srcl">Spalten von links nach rechts: wer es tut, was getan wird, womit. Dahinter folgen Application Components und Data Objects, wenn die Tiefe erhöht wird.</p></section>
</div>
<section class="card" style="border-style: dashed"><p class="lbl">Guides auf der Karte · Regeln · neu</p>
{note(['<b>Alle statt einer.</b> Der Viewpoint zeigt jeden UI-Test mit <code>[SCENARIO]</code> als Business Process. Tests ohne Dokumentation erscheinen gestrichelt, wenn der Zustandsfilter „ohne Guide“ aus ist.',
'<b>Gruppieren.</b> Nach Feature (<code>[FEATURE]</code>), Journey (<code>[JOURNEY]</code>), Business Role, Page, Modul oder Testdatei. Eine Gruppe ist ein ArchiMate-Grouping.',
'<b>Vier Formen.</b> 2D und 3D zeigen das Netz aus Guides, Rollen und Pages. Das Diagramm ordnet sie in Spalten. Die Liste sortiert und zählt. 3D ist hier nicht gezeichnet; es ist derselbe Graph im Raum.',
'<b>Filtern und sortieren.</b> Alle Filter der Karte gelten. Zusätzlich sortierbar nach Ablauf (<code>[REQUIRES]</code>, <code>[NEXT]</code>), Reichweite, Rolle und Stand der Prüfsumme.',
'<b>Übergreifend.</b> Dasselbe gilt für jeden Viewpoint: Motivation listet Befunde und Regeln, Organization die Rollen, Information Structure die Data Objects.',
'<b>Vom Überblick zum Guide.</b> Ein Guide in jeder Form öffnet im Inspector den Text; unten steht, wie er aus dem Test entsteht.'])}
</section>'''
s=Dsrc
h_old=re.search(r'<h1[^>]*>.*?</h1>\s*<p[^>]*>.*?</p>\s*</div>',s,re.S)
assert h_old and 'Alle Guides ·' not in s
new_head=h_old.group(0).replace('Dokumentieren: aus einem UI-Test wird ein Guide','Dokumentieren: alle Guides auf der Karte, jeder aus einem UI-Test')
s=s.replace(h_old.group(0),new_head+'\n'+ALL+'\n<h2 style="margin: 12px 0 0; font-size: 22px; font-weight: 650">Ein Guide im Detail: aus einem UI-Test wird ein Guide</h2>',1)
s=s.replace('</style>',EX+'</style>',1).replace('"height":1650','"height":3150')
assert '"height":3150' in s
open(P+'Dokumentieren.dc.html','w').write(s)

# ---- Form-Schalter überall
n=0
for f in glob.glob(P+'*.dc.html'):
    t=open(f).read(); o=t
    t=t.replace('<button aria-pressed="false">3D</button></div>','<button aria-pressed="false">3D</button><button aria-pressed="false">Liste</button></div>')
    t=t.replace('<button aria-pressed="true">3D</button></div>','<button aria-pressed="true">3D</button><button aria-pressed="false">Liste</button></div>')
    if t!=o: open(f,'w').write(t); n+=1
print('form switch',n)
def ed(f,pairs):
    t=open(P+f).read()
    for a,b in pairs:
        if a not in t: print('MISSING',f,a[:50]); continue
        t=t.replace(a,b)
    open(P+f,'w').write(t)
ed('Gesamtbild.dc.html',[('Graph in 2D und 3D, Diagramm; Ebene','Graph in 2D und 3D, Diagramm, Liste; Ebene'),
('<td>2D-Graph, Diagramm nach Aspect, 3D-Graph</td><td>Unverändert</td>','<td>2D-Graph, Diagramm nach Aspect, 3D-Graph, Liste</td><td>Liste ist neu</td>'),
('<td>Form 2D, Diagramm, 3D, auf jeder Ebene</td>','<td>Form 2D, Diagramm, 3D und neu Liste, auf jeder Ebene</td>')])
ed('Inventar.dc.html',[('<td>2D, Diagram, 3D</td>','<td>2D, Diagramm, 3D und neu <b>Liste</b></td>')])
c=json.load(open(P+'canvas.json'))
c['boards']['Dokumentieren.dc.html']['h']=3150
c['boards']['KarteListe.dc.html']={"expand":"fill","x":10140,"y":838,"w":1440,"h":1500,"title":"Karte – Liste"}
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=1)
