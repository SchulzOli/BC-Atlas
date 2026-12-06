import json,re,html
P='project/'
Q=open(P+'Quellen.dc.html').read()
G=open(P+'Graph.dc.html').read()
css=re.search(r'<style>(.*?)</style>',G,re.S).group(1)
EXTRA='''
.term{background:#0f172a;color:#e2e8f0;border-radius:10px;padding:16px 18px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;line-height:20px;white-space:pre;overflow-x:auto;margin:0}
.term b{color:#fff;font-weight:600}.term .w{display:inline;color:#fbbf24}.term .i{color:#93c5fd}.term .ok{color:#86efac}.term .d{color:#94a3b8}
.src{background:#f8fafc;border:1px solid rgba(15,23,42,.12);border-radius:10px;padding:16px 18px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;line-height:20px;white-space:pre;overflow-x:auto;margin:0;color:#0f172a}
.src .c{color:#166534}.src .k{color:#1d4fb0}.src .s{color:#92400e}
.sev{display:inline-block;border-radius:4px;padding:0 7px;font-size:12px;font-weight:700;white-space:nowrap}
.sw_{background:rgba(180,83,9,.14);color:#92400e}.si_{background:rgba(47,111,224,.12);color:#1d4fb0}.se_{background:rgba(153,27,27,.12);color:#991b1b}
.nd{position:absolute;box-sizing:border-box;background:#fff;border:1.5px solid #64748b;border-radius:8px;padding:8px 10px;font-size:13px;line-height:17px;color:#0f172a}
.nd small{display:block;color:#64748b;font-size:12px}
.fr{border:1px solid rgba(15,23,42,.25);border-radius:10px;overflow:hidden;background:#fff;display:flex;flex-direction:column;min-width:0}
.frt{display:flex;align-items:center;gap:8px;padding:8px 12px;background:#e8ecf3;font-size:13px;color:#334155;border-bottom:1px solid rgba(15,23,42,.12)}
.ro{display:inline-flex;align-items:center;gap:6px;background:#eef1f7;color:#334155;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600}
.btn{border:1px solid rgba(15,23,42,.22);background:#fff;border-radius:8px;font:inherit;font-size:14px;color:#0f172a;padding:8px 14px;min-height:44px;cursor:pointer}
.btn.pri{background:#2f6fe0;border-color:#2f6fe0;color:#fff;font-weight:600}
.cmpg{display:inline-flex;flex-wrap:wrap;align-items:center;border:1px solid rgba(15,23,42,.22);border-radius:8px;overflow:hidden}
.cmpg .tb+.tb{border-left:1px solid rgba(15,23,42,.12)}
.cmpg .tb[aria-pressed="true"]{background:rgba(47,111,224,.12);color:#1d4fb0;font-weight:600}
'''
def page(fn,title,body,w,h,full=False):
    wrap=('<div style="max-width: 1440px; margin: 0 auto; box-sizing: border-box; font-family: system-ui, -apple-system, \'Segoe UI\', Roboto, sans-serif; color: #0f172a">' if full else
          '<div style="max-width: 1440px; margin: 0 auto; padding: 32px; box-sizing: border-box; font-family: system-ui, -apple-system, \'Segoe UI\', Roboto, sans-serif; color: #0f172a; display: flex; flex-direction: column; gap: 20px">')
    s=f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – {title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<style>{css}{EXTRA}</style>
</helmet>
{wrap}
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
'''
    assert '{{' not in body, fn
    open(P+fn,'w').write(s)
def head(lbl,h1,sub): return f'<div>\n<p class="lbl">BC Atlas · {lbl}</p>\n<h1 style="margin: 4px 0 6px; font-size: 32px; font-weight: 650">{h1}</h1>\n<p style="font-size: 15px">{sub}</p>\n</div>'
def table(heads,rows,minw=1000):
    return f'<div style="overflow-x: auto"><table style="min-width: {minw}px"><thead><tr>'+''.join(f'<th>{h}</th>' for h in heads)+'</tr></thead><tbody>'+''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in rows)+'</tbody></table></div>'
def card(lbl,inner,dashed=False): return f'<section class="card"{" style=\"border-style: dashed\"" if dashed else ""}>\n<p class="lbl">{lbl}</p>\n{inner}\n</section>'
def grid(ps,minw=300): return f'<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax({minw}px, 1fr)); gap: 12px 32px; margin-top: 10px">'+''.join(f'<p>{p}</p>' for p in ps)+'</div>'
def arrow(x1,y1,x2,y2,col,dash=False,W=1000,H=500,label=''):
    import math
    a=math.atan2(y2-y1,x2-x1); hx,hy=x2-9*math.cos(a),y2-9*math.sin(a); px,py=4.5*math.sin(a),-4.5*math.cos(a)
    d=' stroke-dasharray="5 4"' if dash else ''
    return f'<svg aria-hidden="true" viewBox="0 0 {W} {H}" style="position: absolute; left: 0; top: 0; width: {W}px; height: {H}px; pointer-events: none"><path d="M{x1} {y1}L{hx:.1f} {hy:.1f}" stroke="{col}" stroke-width="2" fill="none"{d}/><polygon points="{x2},{y2} {hx+px:.1f},{hy+py:.1f} {hx-px:.1f},{hy-py:.1f}" fill="{col}"/></svg>'
def nd(x,y,w,h,name,sub,border='#64748b',bg='#fff',dash=False):
    return f'<div class="nd" style="left: {x}px; top: {y}px; width: {w}px; height: {h}px; border-color: {border}; background: {bg}{"; border-style: dashed" if dash else ""}"><b>{name}</b><small>{sub}</small></div>'
def appbar(project,area='Karte'):
    seg=''.join(f'<button aria-pressed="{"true" if a==area else "false"}">{a}</button>' for a in ['Start','Karte','Einrichten'])
    return f'''<header style="display: flex; flex-wrap: wrap; align-items: center; gap: 12px; padding: 8px 16px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,.12)">
<span aria-hidden="true" style="width: 24px; height: 24px; border-radius: 6px; background: #2f6fe0; color: #ffffff; font-weight: 700; display: inline-flex; align-items: center; justify-content: center">A</span>
<h1 style="margin: 0; font-size: 15px; font-weight: 650">{project}</h1>
<div class="seg" role="group" aria-label="Bereich">{seg}</div>
<label style="flex: 1 1 160px; max-width: 260px"><span style="position: absolute; left: -9999px">Suchen</span><input type="search" placeholder="Find" style="width: 100%; box-sizing: border-box; min-height: 44px; border: 1px solid rgba(15,23,42,.12); border-radius: 8px; padding: 8px 12px; font: inherit; font-size: 14px"></label>
<span style="flex: 1 1 20px"></span>
<button class="tb">Check</button><button class="tb">Story ⌄</button><button class="tb">Export ⌄</button>
</header>'''
def levelbar(level,status,form,cmp_on):
    lv=''.join(f'<button aria-pressed="{"true" if a==level else "false"}">{a}</button>' for a in ['Landschaft','Apps','Module','Objekte','Prozeduren'])
    fm=''.join(f'<button aria-pressed="{"true" if a==form else "false"}">{a}</button>' for a in ['2D','Diagramm','3D'])
    return f'''<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; padding: 8px 16px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,.12)">
<div class="seg" role="group" aria-label="Ebene">{lv}</div>
<button class="tb" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px"><span style="color: #64748b">Thema</span> <b>Alles</b> ⌄</button><button class="tb" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px"><span style="color: #64748b">Status</span> <b>{status}</b> ⌄</button>
{CMP_ON if cmp_on else CMP}
<span style="flex: 1 1 20px"></span>
<div class="seg" role="group" aria-label="Form">{fm}</div>
</div>'''
CMP='<div class="cmpg" role="group" aria-label="Vergleich mit Git"><button class="tb"><span style="color: #64748b">Stand</span> <b>Arbeitskopie</b> ⌄</button><button class="tb"><span style="color: #64748b">Vergleichen mit</span> <b>main</b> ⌄</button><button class="tb" aria-pressed="false">Änderungen zeigen</button></div>'
CMP_ON=CMP.replace('aria-pressed="false">Änderungen zeigen','aria-pressed="true">Änderungen zeigen · 4')

# ---------- A Ebenen
A=head('Ebene, Schicht, Typ','Drei Achsen, je ein Standard','Jeder Knoten hat genau eine <b>Ebene</b>, einen <b>Typ</b> und eine <b>Schicht</b>. Die Ebene sagt, wie nah man hinsieht. Der Typ sagt, was es in AL ist. Die Schicht sagt, welche Aufgabe es im Aufbau hat.')
A+=card('Ebene = Abstraktion · Standard: C4-Modell',table(['Ebene in BC Atlas','C4','Ein Knoten ist','Woraus sie entsteht','Vergleichbar über'],[
['<b>Landschaft</b>','System Landscape','ein Produkt: alle Apps eines Repositorys, daneben fremde Apps','alle <code>app.json</code> im Workspace, <code>.alpackages</code>','Anzahl Apps, fremde Abhängigkeiten'],
['<b>Apps</b>','Container','eine App','<code>app.json</code>','Ca, Ce, Instabilität, Propagation Cost'],
['<b>Module</b>','Component','ein Namespace oder Ordner','<code>namespace</code> im Quelltext, sonst der Ordner','Ca, Ce, Instabilität, Kohäsion'],
['<b>Objekte</b>','Code','ein AL-Objekt','Objektdeklaration','Wird genutzt von, nutzt, Zeilen, Sichtbarkeit'],
['<b>Prozeduren</b>','Code, eine Stufe tiefer','eine Prozedur, ein Trigger, ein Event','Deklaration im Objekt','Aufrufer, Aufrufe, Komplexität']],1100)
+'<p class="srcl">C4 kennt vier Stufen: Context, Container, Component, Code. AL hat unter „Code“ zwei greifbare Stufen, Objekt und Prozedur; deshalb fünf Ebenen. BC Atlas zählt sie heute schon als Layer 0 bis 4. Dieselben Kennzahlen gelten auf Apps und Modulen, damit sich ein Modul mit einem Modul und eine App mit einer App vergleichen lässt.</p>')
A+=card('Schicht = Aufgabe im Aufbau · Standard: Drei-Schichten-Architektur',table(['Schicht','Entspricht','Objekttypen','Darf abhängen von'],[
['<b>Oberfläche</b>','Presentation · View','Page, Pageextension, Pagecustomization, Report, Reportextension, Request Page','Logik, Daten'],
['<b>Logik</b>','Business Logic · Controller','Codeunit, Interface, Query, XMLport','Logik, Daten'],
['<b>Daten</b>','Data · Model','Table, Tableextension, Enum, Enumextension','Daten'],
['<b>keine</b>','quer zu den Schichten','Permission Set, Guide, Test-Codeunit','–']],900)
+'<p class="srcl">Die Zuordnung von Oberfläche, Logik und Daten ist die, die BC Atlas heute schon in der Übersicht nutzt („screens, logic, data“). Neu ist nur Enum bei Daten und dass die Zuordnung in <code>.bca.json</code> je Typ änderbar ist. Die Spalte „Darf abhängen von“ ist die Grundlage der Schichtmatrix.</p>')
A+=card('Was wir damit festlegen',grid(['<b>Ebene ist nie eine Eigenschaft des Typs.</b> Eine Codeunit bleibt eine Codeunit, ob man auf Objekte oder auf Apps schaut. Auf höheren Ebenen wird sie in ihr Modul und ihre App eingerechnet.','<b>Schicht folgt aus dem Typ.</b> Wer ein Objekt anders einordnen will, etwa eine API-Page als Schnittstelle, stellt das unter Einrichten um.','<b>Module sind kein Ersatz für Schichten.</b> Ein Modul schneidet fachlich (Pricing, Quotes), eine Schicht technisch. Die Schichtmatrix zeigt beide zusammen.','<b>Mehr Standards nur bei Bedarf.</b> Feinere Rollen je Objekt, etwa nach Wirfs-Brock (Information Holder, Service Provider, Coordinator), wären eine vierte Achse. Vorschlag: nicht in dieser Fassung.']))
page('Ebenen.dc.html','Ebene, Schicht, Typ',A,1440,1150)

# ---------- B Inspector + Innenansicht
W,H=980,470
inner=f'''<div style="overflow-x: auto"><div style="position: relative; width: {W}px; height: {H}px">
<div style="position: absolute; left: 290px; top: 20px; width: 400px; height: 430px; box-sizing: border-box; border: 2px solid #A96300; border-radius: 12px; background: #FFF0D6"></div>
<p style="position: absolute; left: 304px; top: 28px; font-size: 13px; font-weight: 600; color: #0f172a">Codeunit 50101 Warehouse Processor</p>
{nd(20,62,190,74,'Page Warehouse Requests','Aktion ProcessRequest','#31783B','#E5F6E8')}
{nd(20,330,190,58,'Enum Warehouse Handler','wählt die Implementierung','#555555','#EEEEEE')}
{nd(330,70,320,54,'Process(var WarehouseRequest)','öffentlich · Zeile 42')}
{nd(330,160,320,54,'Process()','öffentlich · Zeile 35')}
{nd(330,250,320,54,'ValidateRequest(WarehouseRequest)','lokal · Zeile 50 · leer')}
{nd(330,360,320,54,'OnRequestProcessed()','Integration Event · Zeile 55','#77449A','#F5E5FF')}
{nd(770,70,190,58,'Table Warehouse Request','FindFirst · Validate · Modify','#2362A2','#DCEBFF')}
{nd(770,352,190,74,'Codeunit Warehouse Notifications','NotifyRequestProcessed','#A96300','#FFF0D6')}
{arrow(210,97,330,97,'#4C78A8',W=W,H=H)}{arrow(210,359,290,359,'#EA580C',W=W,H=H)}
{arrow(650,105,770,105,'#D55E00',W=W,H=H)}{arrow(650,180,770,115,'#0072B2',W=W,H=H)}
{arrow(430,160,430,124,'#4C78A8',W=W,H=H)}{arrow(560,124,560,250,'#4C78A8',W=W,H=H)}{arrow(620,124,620,360,'#A21CAF',W=W,H=H)}
{arrow(770,389,650,389,'#A21CAF',True,W=W,H=H)}
</div></div>
<div style="display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 8px; font-size: 13px; color: #334155">
<span><span aria-hidden="true" style="display: inline-block; width: 26px; border-top: 3px solid #4C78A8; vertical-align: middle"></span> calls</span><span><span aria-hidden="true" style="display: inline-block; width: 26px; border-top: 3px solid #0072B2; vertical-align: middle"></span> reads</span><span><span aria-hidden="true" style="display: inline-block; width: 26px; border-top: 3px solid #D55E00; vertical-align: middle"></span> writes</span><span><span aria-hidden="true" style="display: inline-block; width: 26px; border-top: 3px solid #EA580C; vertical-align: middle"></span> selects</span><span><span aria-hidden="true" style="display: inline-block; width: 26px; border-top: 3px solid #A21CAF; vertical-align: middle"></span> publishes</span><span><span aria-hidden="true" style="display: inline-block; width: 26px; border-top: 3px dashed #A21CAF; vertical-align: middle"></span> subscribes</span></div>'''
def kv(k,v): return f'<div class="row"><span>{k}</span><b>{v}</b></div>'
insp=f'''<aside class="card" style="flex: 1 1 320px; max-width: 400px">
<p class="lbl">Inspector</p>
<h2 style="margin-top: 4px">Warehouse Processor</h2>
<p>Codeunit 50101 · <code>BCA.Example.Inventory</code> · Schicht Logik</p>
<div style="margin-top: 12px">{kv('Sichtbarkeit','öffentlich · veröffentlicht ein Event')}{kv('Wird genutzt von','4 Objekten')}{kv('Nutzt','2 Objekte')}{kv('Zeilen','32')}{kv('Prozeduren','3 und 1 Event')}{kv('Komplexität','5')}{kv('Erfüllt','Interface Handles Warehouse Activity')}{kv('Berechtigt durch','WAREHOUSE PROCESS')}{kv('Guides','2 zeigen dieses Objekt')}</div>
<p class="lbl" style="margin-top: 16px">Befunde</p>
<p style="margin-top: 6px"><span class="sev si_">INFO</span> 2 öffentliche Prozeduren ohne <code>///</code> summary: Process, Process</p>
<div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px"><button class="btn pri">Innenansicht</button><button class="btn">Quelltext · Inventory.al:28</button><button class="btn">Nur Nachbarn zeigen</button><button class="btn">Guides öffnen</button></div>
<p class="srcl">Alle Werte stammen aus dem Beispiel <code>warehouse-app</code>. „Guides“ und „Schicht“ sind neu im Inspector.</p>
</aside>'''
B=appbar('BC Atlas Warehouse Example')+levelbar('Prozeduren','Health','Diagramm',False)+f'''<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 10px 16px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,.12)"><span style="font-size: 13px; color: #64748b">Innenansicht</span><span class="act">Warehouse Processor <span aria-hidden="true">✕</span></span><button class="tb">← zurück zur Ebene Objekte</button></div>
<div style="display: flex; flex-wrap: wrap; gap: 16px; padding: 16px; align-items: flex-start">
<div style="flex: 999 1 640px; min-width: 0; display: flex; flex-direction: column; gap: 16px">
<section class="card">{inner}</section>
{card('Wie Inspector und Innenansicht zusammengehören',grid(['<b>Inspector = ein Knoten, auf jeder Ebene.</b> Ein Klick auf eine App, ein Modul, ein Objekt oder eine Prozedur öffnet rechts dieselbe Leiste mit den Kennzahlen dieser Ebene.','<b>Innenansicht = Ebene Prozeduren für ein Objekt.</b> Sie ist kein eigener Modus mehr. Der Knopf im Inspector setzt Ebene auf Prozeduren und Bereich auf das Objekt.','<b>Der Rand bleibt sichtbar.</b> Was von außen aufruft und was das Objekt außen berührt, steht links und rechts. So sieht man, welche Prozedur schreibt und welche ein Event auslöst.','<b>Alle Filter gelten weiter.</b> Thema, Status, Beziehungen und das Bereichsfenster wirken auch hier; Formen 2D, Diagramm und 3D ebenso.']))}
</div>
{insp}
</div>'''
page('Inspector.dc.html','Inspector und Innenansicht',B,1440,1150,True)

# ---------- C Prüfen
term='''<pre class="term" role="img" aria-label="Ausgabe von bca check für das Multi-App-Beispiel"><span class="d">$</span> <b>bca check</b>
BC Atlas check - Contoso Core, Contoso Integration, Contoso Sales

  Quellen        AL-Quelltext 5 Dateien · 3 app.json · .bca.json · Git main
  Objekte        12   Beziehungen 26   Ungelöst 2   Zyklen 0

Befunde
  <span class="w">WARN</span>   undeclared-app-dependency   integration/ItemSync.al:10
         Contoso Integration nutzt Contoso Core ohne Eintrag in app.json
  <span class="i">INFO</span>   undocumented-public-api     6 Objekte, 6 Prozeduren ohne /// summary
  <span class="i">INFO</span>   unresolved                  2 Verweise auf 1 Ziel außerhalb; .alpackages fehlt

<span class="ok">Ergebnis: BESTANDEN</span> - 0 Fehler, 1 Warnung, 7 Hinweise (schlägt fehl ab: error)</pre>'''
C=head('Prüfen','Prüfen: eine Befundliste, drei Ausgaben','<code>bca check</code> liest die Quellen, wendet die Regeln aus <code>.bca.json</code> an und liefert überall dieselbe Liste: im Terminal, in der Pipeline und in der Oberfläche.')
C+=f'<div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: stretch"><section class="card" style="flex: 1 1 560px"><p class="lbl">Im Terminal</p><div style="margin-top: 10px">{term}</div><p class="srcl">Zahlen und Befunde sind die echte Ausgabe für <code>examples/multi-app</code>. Neu: die Zeile „Quellen“, die Regel-ID in jeder Zeile und gleiche Hinweise zusammengefasst.</p></section>'
C+='<section class="card" style="flex: 1 1 400px"><p class="lbl">In der Pipeline</p>'+''.join(kv(a,b) for a,b in [('Exit-Code 0','nichts erreicht die Schwelle'),('Exit-Code 1','mindestens ein Befund erreicht <code>failOn</code>'),('Exit-Code 2','Aufruf oder Datei ist falsch'),('<code>--format sarif</code>','Befunde an der Zeile im Pull Request'),('<code>--format json</code>','für eigene Auswertung'),('<code>--format markdown</code>','Zusammenfassung im Lauf'),('<code>--against main</code>','nur Befunde, die neu sind')])+'<p class="srcl">Formate und Exit-Codes gibt es heute. <code>--against</code> ist neu und kommt mit Git.</p></section></div>'
find=[('<span class="sev sw_">WARN</span>','<code>undeclared-app-dependency</code>','Contoso Integration nutzt Contoso Core ohne Eintrag in <code>app.json</code>','integration/ItemSync.al:10','App Contoso Integration'),
('<span class="sev si_">INFO</span>','<code>undocumented-public-api</code>','UnitPrice ohne <code>///</code> summary','core/Pricing.al:12','Codeunit CON Standard Pricing'),
('<span class="sev si_">INFO</span>','<code>undocumented-public-api</code>','Calculate ohne <code>///</code> summary','core/Pricing.al:26','Codeunit CON Pricing Mgt.'),
('<span class="sev si_">INFO</span>','<code>undocumented-public-api</code>','Recalculate ohne <code>///</code> summary','sales/Quotes.al:26','Codeunit CON Quote Mgt.'),
('<span class="sev si_">INFO</span>','<code>unresolved</code>','2 Verweise auf 1 Ziel außerhalb des gelesenen Quelltexts','–','Table Customer')]
C+=card('In der Oberfläche · Knopf „Check“ auf Karte und Start','<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; margin: 10px 0"><div class="seg" role="group" aria-label="Schwere"><button aria-pressed="true">Alle 8</button><button aria-pressed="false">Fehler 0</button><button aria-pressed="false">Warnungen 1</button><button aria-pressed="false">Hinweise 7</button></div><button class="tb" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px"><span style="color: #64748b">Regel</span> <b>alle</b> ⌄</button><button class="tb" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px"><span style="color: #64748b">Bereich</span> <b>ganzes Projekt</b> ⌄</button><button class="tb" aria-pressed="false" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px">Nur neu seit main</button></div>'
 +table(['Schwere','Regel','Befund','Stelle','Knoten'],[list(f) for f in find],1000)
 +'<p class="srcl">5 von 8 Zeilen gezeigt. Ein Klick auf die Zeile öffnet den Knoten auf der Karte, die Stelle öffnet den Quelltext, die Regel öffnet ihren Eintrag im Glossar. Dieselben Filter wie auf der Karte.</p>')
C+=card('Was check liest · check ist ein Verbraucher der Quellen',table(['Quelle','Nutzt check für','Regeln','Ohne diese Quelle','Einstellbar'],[
['<b>AL-Quelltext</b>','Objekte, Beziehungen, Rümpfe von Prozeduren','<code>parse-error</code>, <code>dependency-cycle</code>, <code>high-fan-in</code>, <code>high-fan-out</code>, <code>forbidden-dependency</code>, <code>contract-fallback</code>, <code>context-responsibility</code>, <code>undocumented-public-api</code>','kein check möglich','Pfade, Namespaces, Ausschlüsse'],
['<b>UI-Tests im Quelltext</b>','Tags und TestPage-Aufrufe','<code>page-without-guide</code>, <code>undocumented-ui-test</code>','beide Regeln aus','Testordner; an oder aus'],
['<b>Projektdateien</b>','<code>app.json</code>, <code>.alpackages</code>','<code>undeclared-app-dependency</code>, <code>unresolved</code>','Regeln aus; fremde Ziele bleiben ungelöst','Workspace-Datei, Symbolordner'],
['<b>Git</b>','zwei Stände','keine eigene Regel; grenzt auf neue Befunde ein','<code>--against</code> nicht verfügbar','Vergleichsstand, Standard <code>main</code>']],1100)
 +'<p class="srcl">Jede Quelle lässt sich in <code>.bca.json</code> unter <code>sources</code> ein- und ausschalten und je Verbraucher zuordnen. Die Tabelle aller Verbraucher steht auf dem Artboard Datenquellen.</p>')
page('Pruefen.dc.html','Prüfen',C,1440,1500)

# ---------- D Dokumentieren
al='''<pre class="src" role="img" aria-label="AL-UI-Test mit Tags"><span class="k">[Test]</span><br><span class="k">procedure</span> WarehouseRequests_CreateRequest_PersistsDescription()
<span class="k">begin</span>
    <span class="c">// [DOC-ID] warehouse-request-create</span>
    <span class="c">// [FEATURE] warehouse-requests</span>
    <span class="c">// [JOURNEY] Inbound warehouse request</span>
    <span class="c">// [ROLE] Purchasing Agent</span>
    <span class="c">// [SCENARIO] Create a warehouse request from the request list.</span>
    <span class="c">// [PERMISSIONS] WAREHOUSE PROCESS</span>
    <span class="c">// [GIVEN] [STATE] No warehouse request exists for entry number 10000.</span>
    <span class="c">// [WHEN] The user creates a warehouse request with a description.</span>
    WarehouseRequests.OpenNew();
    WarehouseRequests."Entry No.".SetValue(10000);
    WarehouseRequests.Description.SetValue(<span class="s">'Receive summer stock'</span>);
    WarehouseRequests.Close();
    <span class="c">// [THEN] The warehouse request is saved with the entered description.</span>
    <span class="c">// [NEXT] warehouse-request-process</span><br><span class="k">end</span>;</pre>'''
guide='''<div style="border: 1px solid rgba(15,23,42,.12); border-radius: 10px; padding: 20px 24px">
<h2 style="margin: 0; font-size: 22px">Create a new Warehouse Request</h2>
<p style="margin-top: 6px">Performed by: Purchasing Agent</p>
<h3 style="margin-top: 14px">Before you start</h3>
<p>Required permission: <b>WAREHOUSE PROCESS</b><br>Required state: No warehouse request exists for entry number 10000.</p>
<h3 style="margin-top: 14px">Steps</h3>
<ol style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 21px; color: #334155"><li>Search for <b>Warehouse Requests</b> and choose <b>New</b>.</li><li>In the <b>Entry No.</b> field, enter a value, for example <b>10000</b>.</li><li>In the <b>Description</b> field, enter a value, for example <b>Receive summer stock</b>.</li><li>Close the page. Business Central saves your changes.</li></ol>
<h3 style="margin-top: 14px">What should happen</h3>
<p>The warehouse request is saved with the entered description.</p>
<h3 style="margin-top: 14px">Next steps</h3>
<p><a href="#">Process an existing warehouse request from the request list</a></p>
</div>'''
D=head('Dokumentieren','Dokumentieren: aus einem UI-Test wird ein Guide','Die Tags im Test sind die einzige Quelle. <code>bca docs</code> schreibt daraus HTML und Markdown, sonst nichts. Das Beispiel ist der echte Test und der echte Guide aus <code>examples/warehouse-app</code>, der Guide gekürzt.')
D+=f'<div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: stretch"><section class="card" style="flex: 1 1 560px"><p class="lbl">1 · Der Test · WarehouseUITests.al</p><div style="margin-top: 10px">{al}</div><p class="srcl">Die Schritte liest BC Atlas aus den TestPage-Aufrufen, die Feldnamen und Tooltips aus der Page.</p></section><section class="card" style="flex: 1 1 480px"><p class="lbl">2 · Der Guide</p><div class="seg" role="group" aria-label="Format" style="margin: 10px 0"><button aria-pressed="true">HTML</button><button aria-pressed="false">Markdown</button></div>{guide}<p class="srcl">Beide Formate haben denselben Inhalt. Jeder Guide nennt Datei, Funktion und Prüfsumme des Tests.</p></section></div>'
D+=card('Die Befehle',table(['Befehl','Tut','Ersetzt heute'],[
['<code>bca docs</code>','Schreibt die Guides nach <code>docs.outputDir</code>, als HTML und Markdown','<code>docs generate</code>'],
['<code>bca docs --list</code>','Listet die Szenarien mit ID, Titel und Test','<code>docs list</code>, <code>docs show</code>'],
['<code>bca docs --check</code>','Prüft IDs, Tags, Links und Zyklen in den Voraussetzungen; für die Pipeline','<code>docs validate</code>'],
['<code>bca docs tag</code>','Schlägt Tags für Tests ohne Dokumentation vor und schreibt sie in den Quelltext','<code>docs suggest</code>, <code>docs set</code>, <code>docs unset</code>'],
['<code>bca help tags</code>','Zeigt alle Tags und was sie bewirken','<code>docs glossary</code>']],900)
 +'<p class="srcl">Entfallen sind DITA, Azure DevOps CSV, BPMN und <code>docs automation</code>.</p>')
D+=card('Wo Guides in der Oberfläche vorkommen',grid(['<b>Start.</b> Kachel „Dokumentation aus Tests“: wie viele Pages einen Guide haben, im Beispiel 1 von 1 Page, 2 Guides.','<b>Karte.</b> Status „Guide-Reichweite“ färbt, was ein Guide berührt. Guides sind eigene Knoten mit der Beziehung <code>documents</code>.','<b>Inspector.</b> „Guides öffnen“ zeigt die Guides zu einem Objekt und springt zum Test.','<b>Prüfen.</b> <code>page-without-guide</code> und <code>undocumented-ui-test</code> melden die Lücken.']))
D+=card('Referenzprojekt · festgelegt',grid(['<b>BCApps ist die Referenz.</b> Das öffentliche GitHub-Repository <code>microsoft/BCApps</code> ist das größte offene AL-Projekt. Daran messen wir Karte, Filter, Bereichsfenster, Prüfen und Dokumentieren.','<b>Wofür.</b> Große Projekte: viele Apps, viele Module, sehr viele Objekte und Tests. Was dort lesbar und schnell bleibt, hält auch in Kundenprojekten.','<b>Die drei Beispiele bleiben.</b> <code>warehouse-app</code>, <code>purchasing-app</code> und <code>multi-app</code> sind klein und erklären; BCApps belastet.','<b>Noch offen.</b> Zahlen aus BCApps stehen in diesem Konzept nicht, weil wir es noch nicht dagegen laufen ließen.']),True)
page('Dokumentieren.dc.html','Dokumentieren',D,1440,1650)

# ---------- E Änderungen
W,H=900,420
ST={'neu':('#166534','#dcfce7'),'geändert':('#92400e','#fef3c7'),'betroffen':('#1d4fb0','#dbeafe'),'gleich':('#64748b','#fff'),'entfernt':('#991b1b','#fee2e2')}
def cn(x,y,name,sub,st): b,bg=ST[st]; return nd(x,y,230,62,name,f'{sub} · {st}',b,bg,st=='entfernt')
dia=f'''<div style="overflow-x: auto"><div style="position: relative; width: {W}px; height: {H}px">
{cn(40,40,'Contoso Sales','4 Objekte, 2 davon','geändert')}{cn(40,300,'Contoso Integration','2 Objekte, 1 neu','geändert')}{cn(360,170,'Contoso Core','6 Objekte','betroffen')}{cn(650,170,'Base Application','außerhalb','gleich')}
{arrow(270,90,400,170,'#15803D',W=W,H=H)}{arrow(270,320,400,232,'#B45309',True,W=W,H=H)}{arrow(590,201,650,201,'#B45309',True,W=W,H=H)}
<p style="position: absolute; left: 290px; top: 276px; font-size: 12px; color: #92400e; background: #fff; padding: 0 4px">neu: 1 Beziehung mehr, nicht deklariert</p>
</div></div>'''
leg=''.join(f'<span style="display: inline-flex; align-items: center; gap: 6px"><span aria-hidden="true" style="width: 14px; height: 14px; border-radius: 4px; border: 1.5px {"dashed" if k=="entfernt" else "solid"} {v[0]}; background: {v[1]}"></span>{k}</span>' for k,v in ST.items())
E=appbar('Contoso Multi-App')+levelbar('Apps','Änderungen','Diagramm',True)+f'''<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; padding: 10px 16px; background: #ffffff; border-bottom: 1px solid rgba(15,23,42,.12)"><span style="font-size: 13px; color: #64748b">Vergleich</span><span class="act">Arbeitskopie gegen main <span aria-hidden="true">✕</span></span><span style="font-size: 13px; color: #334155">2 Objekte geändert · 1 neu · 0 entfernt · 1 Beziehung neu · 1 Befund neu</span></div>
<div style="display: flex; flex-wrap: wrap; gap: 16px; padding: 16px; align-items: flex-start">
<div style="flex: 999 1 600px; min-width: 0; display: flex; flex-direction: column; gap: 16px">
<section class="card">{dia}<div style="display: flex; flex-wrap: wrap; gap: 6px 18px; margin-top: 8px; font-size: 13px; color: #334155">{leg}</div><p class="srcl">Beispielwerte zur Darstellung. Für <code>multi-app</code> gibt es keinen zweiten Stand; die Zustände hier sind gesetzt, nicht gemessen.</p></section>
{card('Der Vergleich als eine Gruppe',grid(['<b>Ein Bedienelement statt zwei.</b> Stand, Vergleichsstand und „Änderungen zeigen“ stehen als eine Gruppe neben Thema und Status, auf Karte und Start. Der einzelne Knopf oben rechts entfällt.','<b>„Änderungen zeigen“ schaltet den Status um.</b> Er setzt Status auf Änderungen und merkt sich den vorherigen. Die Zahl am Knopf sagt, wie viele Knoten betroffen sind, auch wenn er aus ist.','<b>Fünf Zustände.</b> Neu, geändert, entfernt, betroffen und gleich. „Betroffen“ ist, was sich nicht geändert hat, aber von Geändertem abhängt.','<b>Gilt auf jeder Ebene.</b> Eine App ist geändert, wenn eines ihrer Objekte es ist. In der Innenansicht sind es einzelne Prozeduren.','<b>Kein Speicher.</b> BC Atlas liest beide Stände bei Bedarf aus Git und merkt sich nichts. Vergleichsstand kann ein Branch, ein Tag oder ein Commit sein.','<b>Dasselbe in CLI und MCP.</b> <code>bca view --against main</code> und <code>bca check --against main</code> liefern dieselben Zustände.']))}
</div>
<aside class="card" style="flex: 1 1 320px; max-width: 420px">
<p class="lbl">Seit main</p>
<div style="margin-top: 8px">{kv('<span class="sev sw_">geändert</span> Codeunit CON Quote Mgt.','sales/Quotes.al')}{kv('<span class="sev sw_">geändert</span> Table CON Sales Quote','sales/Quotes.al')}{kv('<span class="tag keep">neu</span> Codeunit CON Item Sync','integration/ItemSync.al')}{kv('<span class="sev si_">betroffen</span> 3 Objekte in Contoso Core','über calls, reads')}</div>
<p class="lbl" style="margin-top: 16px">Neue Befunde</p>
<p style="margin-top: 6px"><span class="sev sw_">WARN</span> <code>undeclared-app-dependency</code> Contoso Integration nutzt Contoso Core</p>
<p class="lbl" style="margin-top: 16px">Kennzahlen</p>
<div style="margin-top: 4px">{kv('Propagation Cost','vorher → jetzt')}{kv('Zyklen','vorher → jetzt')}{kv('Guide-Reichweite','vorher → jetzt')}</div><p class="srcl">Hier stehen die Werte beider Stände.</p><div></div>
<div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px"><button class="btn">Als Diagramm exportieren</button><button class="btn">Nur Geändertes zeigen</button></div>
</aside>
</div>'''
page('Aenderungen.dc.html','Änderungen seit main',E,1440,1150,True)

# ---------- F Oberflächen
def frame(title,inner,note): return f'<section class="card" style="flex: 1 1 560px; display: flex; flex-direction: column; gap: 10px"><p class="lbl">{title}</p>{inner}<p class="srcl">{note}</p></section>'
mini='<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid rgba(15,23,42,.12)"><div class="seg" role="group" aria-label="Bereich"><button aria-pressed="false">Start</button><button aria-pressed="true">Karte</button><button aria-pressed="false">Einrichten</button></div><span style="flex: 1 1 10px"></span>{X}</div><div style="position: relative; height: 190px; background: #f8fafc">'+nd(40,30,150,50,'Contoso Sales','4 Objekte')+nd(230,110,150,50,'Contoso Core','6 Objekte')+arrow(190,70,250,110,'#15803D',W=420,H=190)+'</div>'
vs=f'<div class="fr"><div class="frt"><b>VS Code</b><span>BC Atlas · Contoso Multi-App</span></div><div style="display: flex; flex-wrap: wrap"><div style="flex: 1 1 150px; max-width: 200px; background: #f1f5f9; padding: 10px 12px; font-size: 13px; line-height: 26px; color: #334155; border-right: 1px solid rgba(15,23,42,.12)"><b style="color: #0f172a">BC ATLAS</b><br>Start öffnen<br>Karte öffnen<br>Check ausführen<br>Guides schreiben<br>Tags vorschlagen<br>Exportieren<br>Einrichten</div><div style="flex: 999 1 300px; min-width: 0">{mini.replace("{X}","<button class=\"tb\">Check</button><button class=\"tb\">Export ⌄</button>")}</div></div></div>'
mcp=f'<div class="fr"><div class="frt"><b>Chat</b><span>MCP App · eingebettet in die Antwort</span></div><div style="padding: 10px 12px; font-size: 14px; color: #334155">„Zeig mir, was Contoso Sales von Core nutzt.“</div><div style="margin: 0 12px 12px; border: 1px solid rgba(15,23,42,.12); border-radius: 8px; overflow: hidden">{mini.replace("{X}","<span class=\"ro\">nur lesen</span>")}</div></div>'
exp=f'<div class="fr"><div class="frt"><b>Browser</b><span>atlas.html · Stand 5.12.2026, Commit a1b2c3d</span></div><div style="padding: 8px 12px; background: #eef1f7; font-size: 13px; color: #334155; border-bottom: 1px solid rgba(15,23,42,.12)">Exportierte Datei. Zeigt den Stand vom Export; Einstellungen und Dashboard lassen sich hier nicht ändern.</div>{mini.replace("{X}","<span class=\"ro\">nur lesen</span><button class=\"tb\">Export ⌄</button>")}</div>'
cli='<pre class="term" role="img" aria-label="CLI in einer Pipeline"><span class="d">$</span> <b>bca check --against main --format sarif -o atlas.sarif</b><br><span class="ok">Ergebnis: BESTANDEN</span> - 0 Fehler, 1 Warnung, 7 Hinweise\n<span class="d">$</span> <b>bca export -o atlas.html</b><br><span class="d">$</span> <b>bca docs --check</b>\n2 Szenarien, 0 Fehler</pre>'
F=head('Die vier Oberflächen','Eine Karte, vier Einbindungen','Start, Karte und Einrichten sind überall dieselbe Ansicht aus demselben Kern. Unterschiedlich ist nur der Rahmen und ob er <code>.bca.json</code> schreiben darf.')
F+='<div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: stretch">'+frame('VS Code Extension · schreibt',vs,'Sieben Befehle links. Klick auf einen Knoten öffnet die Datei im Editor. Einrichten schreibt <code>.bca.json</code> und zeigt die Änderung vorher.')+frame('MCP App · nur lesen',mcp,'Antwort des MCP-Tools <code>bc_atlas_view</code> als bedienbare Karte im Chat. Filter und Ebene lassen sich umstellen, gespeichert wird nichts.')+frame('Exportierte Datei · nur lesen',exp,'Eine HTML-Datei ohne Server, für Product Owner und Kunden. Trägt Datum und Commit des Exports. Stand und Commit hier sind Platzhalter.')+frame('CLI · schreibt',cli,'Für die Pipeline und das Terminal. Keine Oberfläche; <code>bca view</code> öffnet die Karte im Browser. <code>bca init</code> und <code>bca docs tag</code> schreiben Dateien.')+'</div>'
F+=card('Was wo geht',table(['','VS Code Extension','MCP App','Exportierte Datei','CLI','MCP Server'],[
['Start, Karte ansehen','ja','ja','ja','<code>bca view</code>','als Daten und Bild'],
['Filtern, Ebene, Form wechseln','ja','ja','ja','Optionen','Parameter'],
['Zum Quelltext springen','im Editor','Link, wenn <code>sourceUrl</code> gesetzt','Link, wenn <code>sourceUrl</code> gesetzt','Datei und Zeile','Datei und Zeile'],
['Einrichten ändern, Filter speichern','ja','nein, nur ansehen','nein, nur ansehen','<code>bca init</code>, Datei bearbeiten','nein'],
['Check ausführen','ja','Ergebnis ansehen','Ergebnis vom Export','<code>bca check</code>','<code>bc_atlas_check</code>'],
['Guides schreiben, Tags setzen','ja','nein','nein','<code>bca docs</code>, <code>docs tag</code>','<code>bc_atlas_docs</code>'],
['Vergleich mit Git','ja','ja, wenn der Server Git hat','nur der Vergleich vom Export','<code>--against</code>','Parameter']],1100))
page('Oberflaechen.dc.html','Die vier Oberflächen',F,1440,1600)

# ---------- G Zustände
def state(lbl,title,text,actions,note): return f'<section class="card" style="flex: 1 1 400px; display: flex; flex-direction: column; gap: 8px"><p class="lbl">{lbl}</p><div style="border: 1px dashed rgba(15,23,42,.3); border-radius: 10px; padding: 24px; display: flex; flex-direction: column; gap: 10px; align-items: flex-start"><h2 style="margin: 0">{title}</h2><p>{text}</p><div style="display: flex; flex-wrap: wrap; gap: 8px">{actions}</div></div><p class="srcl">{note}</p></section>'
b=lambda t,p=False: f'<button class="btn{" pri" if p else ""}">{t}</button>'
Gs=head('Leere und Randzustände','Wenn etwas fehlt, zu groß ist oder nicht lesbar','Acht Fälle. Jeder sagt, was los ist, und bietet den nächsten Schritt an. Nichts wird still weggelassen.')
Gs+='<div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: stretch">'
Gs+=state('Erster Start · keine .bca.json','Dieses Projekt ist noch nicht eingerichtet','BC Atlas zeigt alles mit Standardwerten. Mit einer <code>.bca.json</code> legst du fest, was wichtig ist, und alle sehen dasselbe.',b('Einrichten',True)+b('Mit Standardwerten weiter'),'Start und Karte funktionieren auch ohne Datei. <code>bca init</code> tut dasselbe im Terminal.')
Gs+=state('Kein AL gefunden','In diesem Ordner liegt kein AL-Quelltext','Gesucht in <code>./</code> nach <code>*.al</code> und <code>app.json</code>.',b('Anderen Ordner wählen',True),'In der CLI: Exit-Code 2 mit demselben Satz.')
Gs+=state('Projekt ohne UI-Tests','Noch keine Dokumentation aus Tests','Kein Test steuert eine TestPage. Guides entstehen aus UI-Tests mit einem <code>[SCENARIO]</code>-Tag.',b('So schreibt man einen',True)+b('Kachel ausblenden'),'Kachel auf Start und Status „Guide-Reichweite“ zeigen diesen Text statt einer leeren Fläche. Kein Befund.')
Gs+=state('Sehr großes Projekt','Zu viel für eine Ansicht','Die Ebene Objekte hätte mehr Knoten, als lesbar sind. Die Karte bleibt auf der Ebene Module; wähle einen Bereich, um tiefer zu gehen.',b('Bereich wählen',True)+b('Trotzdem alles zeigen'),'Die Schwelle steht in <code>.bca.json</code> als <code>map.maxNodes</code>. Der Wert im Beispiel ist ein Platzhalter; festgelegt wird er mit BCApps.')
Gs+=state('Datei nicht lesbar','1 von 5 Dateien konnte nicht gelesen werden','<code>sales/Quotes.al</code>, Zeile 31: Syntax nicht erkannt. Die Objekte dieser Datei fehlen auf der Karte; alle Kennzahlen gelten ohne sie.',b('Datei öffnen',True)+b('Befund zeigen'),'Ein Band über Start und Karte, solange der Fehler besteht. In check: <code>parse-error</code>, Schwere Fehler. Datei und Zeile sind Platzhalter.')
Gs+=state('Filter ohne Treffer','Nichts passt zu diesen Filtern','Bereich: Contoso.Integration · Typ: Page. In diesem Bereich gibt es keine Pages.',b('Letzten Filter entfernen',True)+b('Alle Filter zurücksetzen'),'Die Karte nennt die Filter, die zusammen nichts ergeben.')
Gs+=state('Git fehlt','Vergleich nicht möglich','Dieser Ordner ist kein Git-Repository oder <code>main</code> gibt es nicht. Alles andere funktioniert.',b('Anderen Stand wählen',True),'Die Vergleichsgruppe ist ausgegraut und nennt den Grund. Kacheln „Seit main geändert“ und „Hotspots“ fehlen.')
Gs+=state('Fremde Apps ohne Symbole','2 Ziele liegen außerhalb','Ohne <code>.alpackages</code> kennt BC Atlas fremde Objekte nur dem Namen nach. Sie erscheinen gestrichelt.',b('Symbole laden: so geht es',True),'Heute schon als Hinweis in check. Neu: derselbe Satz auf der Karte.')
Gs+='</div>'
page('Zustaende.dc.html','Leere und Randzustände',Gs,1440,1250)

# ---------- H Konfig
cfg={
"$schema":"./node_modules/bc-atlas/schemas/bca.schema.json","title":"Contoso Multi-App","projectRoot":".",
"sources":{"al":{"paths":["core","sales","integration"],"exclude":["**/test/**"],"use":["view","check","docs","export"]},
 "uiTests":{"paths":["**/test/**"],"use":["docs","check","view"]},
 "project":{"workspaceFile":"contoso.code-workspace","symbols":[".alpackages"],"use":["view","check"]},
 "git":{"against":"main","use":["view","check"]}},
"sourceUrl":"https://github.com/example/repo/blob/{ref}/{file}#L{line}","sourceRef":"main",
"check":{"failOn":"error","cycles":"warning","undeclaredDependencies":"warning","documentation":"warning","maxFanIn":25,"maxFanOut":25,"contractExpectations":[],"contexts":[]},
"forbiddenDependencies":[{"from":"Contoso.Core:**","to":"Contoso.Sales:**","severity":"error","message":"Core darf Sales nicht kennen"}],
"important":{"propagationCost":True,"instability":True,"guideReach":True,"visibility":False},
"elements":{"ApplicationComponent":{"al":{"codeunit":{"color":"#A96300","symbol":"hexagon"},"query":{}}},"DataObject":{"al":{"table":{},"enum":{}}},"BusinessRole":{"al":{"permissionset":{"show":False}}}},
"relationships":{"Serving":{"dependency":True,"al":{"uses":{"color":"#6B7280","dash":True}}},"Association":{"dependency":False,"al":{"permits":{"show":False}}}},
"map":{"level":"modules","viewpoint":"Layered","status":"health","form":"2d","groupBy":"module","maxNodes":2000},
"filters":{"Ohne Tests und Rechte":{"scope":{"exclude":["Contoso.**.Test"]},"elements":{"exclude":["BusinessRole"]},"relationships":{"exclude":["Association","Aggregation"]}}},
"dashboard":[{"tile":"health","size":"wide"},{"tile":"todo"},{"tile":"guides"},{"tile":"map","filter":"Ohne Tests und Rechte"},{"tile":"permissions"},{"tile":"changes"}],
"docs":{"outputDir":"docs/guides","formats":["html","markdown"]},
"export":{"outputDir":"docs/atlas","formats":["html","archimate"]}}
js=json.dumps(cfg,indent=2,ensure_ascii=False)
js=re.sub(r'\[\s+([^\[\]{}]*?)\s+\]',lambda m:'['+re.sub(r'\s*\n\s*',' ',m.group(1))+']',js)
js=re.sub(r'\{\s+([^\[\]{}]{0,90}?)\s+\}',lambda m:'{ '+re.sub(r'\s*\n\s*',' ',m.group(1))+' }',js)
js=html.escape(js)
js=re.sub(r'(&quot;[^&]*?&quot;)(: )',r'<span class="k">\1</span>\2',js)
Hc=head('.bca.json','Eine Datei für alles: <code style="font-size: 26px">.bca.json</code>','Ein vollständiges Beispiel. Jede Einstellung aus Einrichten, Start und den Filtern steht hier und nirgends sonst. Alle Schlüssel sind optional; ohne Datei gelten die Standardwerte.')
Hc+=f'<div style="display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start"><section class="card" style="flex: 1 1 520px"><p class="lbl">Beispiel</p><pre class="src" role="img" aria-label="Beispiel einer .bca.json" style="margin-top: 10px">{js}</pre></section><div style="flex: 1 1 520px; display: flex; flex-direction: column; gap: 20px; min-width: 0">'
Hc+=card('Die Abschnitte',table(['Schlüssel','Legt fest','Seite in der Oberfläche','Stand'],[
['<code>title</code>, <code>projectRoot</code>, <code>sourceUrl</code>, <code>sourceRef</code>','Name, Wurzel, Link zum Quelltext','Einrichten','<span class="tag keep">gibt es</span>'],
['<code>sources</code>','Welche Quellen gelesen werden und welcher Verbraucher sie nutzt','Einrichten · Quellen','<span class="tag merge">neu geordnet</span>'],
['<code>check</code>, <code>forbiddenDependencies</code>','Regeln, Schwellen, ab wann die Pipeline fehlschlägt','Einrichten · Regeln','<span class="tag keep">gibt es</span>'],
['<code>important</code>','Welche Begriffe und Kennzahlen im Projekt zählen','Einrichten · Glossar','<span class="tag cut">neu</span>'],
['<code>elements</code>, <code>relationships</code>','Je ArchiMate-Element und -Beziehung: anzeigen, ob sie als Abhängigkeit zählt; darunter je AL-Typ Farbe und Symbol','Einrichten · Elemente, Beziehungen','<span class="tag cut">neu</span>'],
['<code>map</code>','Womit die Karte öffnet; Schwelle für große Projekte','Karte','<span class="tag cut">neu</span>'],
['<code>filters</code>','Benannte Filter','Karte · „Als Filter speichern“','<span class="tag cut">neu</span>'],
['<code>dashboard</code>','Kacheln, Reihenfolge, Größe','Start · „Anpassen“','<span class="tag cut">neu</span>'],
['<code>docs</code>, <code>export</code>','Wohin Guides und exportierte Dateien geschrieben werden','Einrichten','<span class="tag merge">neu geordnet</span>']],520))
Hc+=card('Regeln für die Datei',grid(['<b>Nur Abweichungen.</b> Die Oberfläche schreibt nur, was vom Standard abweicht. Die Datei bleibt kurz und lesbar im Review.','<b>Schema liegt bei.</b> <code>$schema</code> gibt im Editor Vorschläge und Prüfung. Ein unbekannter Schlüssel ist ein Fehler mit Zeile, kein stilles Ignorieren.','<b>Kommandozeile gewinnt.</b> Eine Option wie <code>--fail-on</code> überschreibt die Datei für diesen einen Aufruf.','<b>Umbenannt ohne Alias · beschlossen.</b> <code>paths</code>, <code>namespaces</code>, <code>exclude</code>, <code>al</code>, <code>report</code> und das heutige <code>layers</code> gehen in <code>sources</code>, <code>export</code> und <code>docs</code> auf. <code>bca init</code> schreibt eine alte Datei um.','<b>ArchiMate-Namen als Schlüssel.</b> <code>elements</code> und <code>relationships</code> nutzen die Typnamen des Austauschformats, etwa <code>ApplicationComponent</code>. Das heutige <code>layers</code> für <code>bca layers</code> geht in <code>export</code> auf.'],240))
Hc+='</div></div>'
page('Konfig.dc.html','.bca.json',Hc,1440,1900)


# ---------- I Standards
S=head('Standards','TOGAF als Bezug, ArchiMate als Sprache','TOGAF ist eine Methode und sagt, welche Ergebnisse eine Architekturarbeit liefert. ArchiMate ist eine Notation mit festen Elementen und Beziehungen. BC Atlas kann TOGAF-Ergebnisse liefern und sein Modell in ArchiMate ausdrücken; „implementieren“ lässt sich nur ArchiMate.')
S+=card('TOGAF · worauf sich BC Atlas bezieht',table(['TOGAF','Was es dort ist','In BC Atlas','Stand'],[
['Phase C · Anwendungsarchitektur','Application Portfolio Catalog','Ebene Apps als Liste: Apps, Version, Objekte, Kennzahlen','<span class="tag keep">gibt es</span> als Daten'],
['Phase C · Anwendungsarchitektur','Interface Catalog','Interfaces, Events und öffentliche Prozeduren je App','<span class="tag keep">gibt es</span> über Thema Verträge, Events'],
['Phase C · Anwendungsarchitektur','Application Interaction Matrix','Kopplungstabelle App × App, Modul × Modul','<span class="tag cut">neu</span> im Konzept'],
['Phase C · Anwendungsarchitektur','Application Communication Diagram','Karte, Ebene Apps, Form Diagramm','<span class="tag keep">gibt es</span>'],
['Phase C · Datenarchitektur','Data Entity / Data Component Catalog','Tabellen mit Feldern und Beziehungen, Thema Daten','<span class="tag keep">gibt es</span>'],
['Phase C · Datenarchitektur','Application / Data Matrix','Welches Objekt welche Tabelle liest und schreibt','<span class="tag keep">gibt es</span> als Kanten; als Matrix neu'],
['Phase B · Geschäftsarchitektur','Role / Application Matrix','Permission Sets × Objekte; Rollen aus dem Tag <code>[ROLE]</code>','<span class="tag keep">gibt es</span> als Kanten; als Matrix neu'],
['Phase B · Geschäftsarchitektur','Process Flow Diagram','Guide und Journey aus den UI-Tests','<span class="tag keep">gibt es</span>'],
['Baseline Architecture','der Ist-Zustand','alles, was BC Atlas liest','<span class="tag keep">gibt es</span>'],
['Target Architecture, Gap Analysis','Soll-Zustand und Abstand','nur als Regel: verbotene Abhängigkeiten und Schichten','<span class="tag merge">nur Regeln</span>']],1100)
+'<p class="srcl">BC Atlas deckt die Informationssystem-Architektur (Phase C) aus dem Code ab und einen Teil der Geschäftsarchitektur aus den Tests. Technologiearchitektur (Phase D), Strategie und Migrationsplanung liegen außerhalb. Die Namen der Kataloge und Matrizen stammen aus dem TOGAF Content Framework; vor der Veröffentlichung gegen den Standard prüfen.</p>')
S+=card('ArchiMate · wie das Modell von BC Atlas sich ausdrückt · Vorschlag',table(['BC Atlas','ArchiMate-Element','Schicht in ArchiMate'],[
['App','Application Component','Application'],
['Modul','Application Component, enthalten in der App','Application'],
['Codeunit','Application Function','Application'],
['Öffentliche Prozedur, Interface','Application Service, Application Interface','Application'],
['Page, Report','Application Interface','Application'],
['Table, Enum','Data Object','Application'],
['Event','Application Event','Application'],
['Guide','Business Process','Business'],
['Journey','Business Process, zusammengesetzt','Business'],
['Rolle aus <code>[ROLE]</code>','Business Role','Business'],
['Permission Set','kein eigenes Element; als Zuordnung Rolle → Objekt','–']],800)
+'<div style="height: 14px"></div>'+table(['Beziehung in BC Atlas','ArchiMate-Beziehung'],[
['<code>calls</code>, <code>runs</code>, <code>starts</code>','Triggering'],
['<code>reads</code>','Access (lesen)'],['<code>writes</code>','Access (schreiben)'],
['<code>implements</code>','Realization'],['<code>extends</code>','Specialization'],
['<code>contains</code>, <code>part</code>','Composition'],
['<code>dependson</code>, <code>declared</code>, <code>uses</code>','Serving'],
['<code>publishes</code>, <code>subscribes</code>','Flow über ein Application Event'],
['<code>documents</code>','Realization: der Guide zeigt, was das Objekt leistet'],
['<code>permits</code>, <code>relates</code>, <code>source</code>, <code>selects</code>, <code>includes</code>','Association']],800)
+'<p class="srcl">Die Zuordnung ist ein Vorschlag und an einigen Stellen eine Entscheidung, etwa ob eine Codeunit Function oder Component ist. Sie gehört ins Glossar unter Einrichten, je Knotentyp und Beziehung eine Spalte „ArchiMate“.</p>')
S+=card('Was das für das Produkt heißt',grid(['<b>Referenzieren: ja, beides.</b> Das Glossar nennt je Begriff den Bezug: C4 für Ebenen, Drei-Schichten für Schichten, ArchiMate für Elemente und Beziehungen, TOGAF für die Ergebnisse.','<b>Implementieren: ArchiMate als Exportformat.</b> <code>bca export --format archimate</code> schreibt das Modell im ArchiMate Model Exchange File Format, einer offenen XML-Datei, die Werkzeuge wie Archi einlesen.','<b>TOGAF nicht als Funktion.</b> TOGAF beschreibt einen Prozess für Menschen. BC Atlas liefert dafür Kataloge, Matrizen und Diagramme; mehr gibt es nicht zu bauen.','<b>Widerspruch zum Entschlacken.</b> Wir haben gerade DITA, CSV und BPMN gestrichen. ArchiMate wäre wieder ein Format mehr. Vorschlag: genau dieses eine, weil es das Modell trägt und nicht nur ein Bild.','<b>Roadmap.</b> „Not planned“ nennt den Knowledge Graph (RDF, OWL). Ein ArchiMate-Export ist verwandt und braucht dort einen eigenen Satz.','<b>Rechte.</b> TOGAF und ArchiMate sind Marken und Standards der Open Group. Nennen und das Austauschformat schreiben ist üblich; die Lizenzbedingungen vor einer Veröffentlichung prüfen.']),True)
page('Standards.dc.html','Standards – TOGAF und ArchiMate',S,1440,2250)
# ---------- canvas.json
c=json.load(open(P+'canvas.json'))
new=[('Ebenen.dc.html','Ebene, Schicht, Typ – Standards',1150,False),('Inspector.dc.html','Karte – Inspector und Innenansicht',1150,False),('Aenderungen.dc.html','Karte – Änderungen seit main',1150,False),('Pruefen.dc.html','Prüfen – Befunde, CLI, Pipeline',1500,False),('Dokumentieren.dc.html','Dokumentieren – vom Test zum Guide',1650,False),('Oberflaechen.dc.html','Die vier Oberflächen',1600,False),('Zustaende.dc.html','Leere und Randzustände',1250,False),('Konfig.dc.html','.bca.json – vollständiges Beispiel',1900,False),('Standards.dc.html','Standards – TOGAF und ArchiMate',2250,False)]
x=180
for fn,t,h,_ in new:
    c['boards'][fn]={"expand":"fill","x":x,"y":5800,"w":1440,"h":h,"title":t}
    if fn not in c['order']: c['order'].append(fn)
    x+=1520
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
print('ok')
