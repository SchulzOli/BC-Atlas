import re
src=open('gen_typen.py').read()
ns={}; exec(src.split("R=[('table'")[0],ns)
shape,TS,extra=ns['shape'],ns['TS'],ns['extra']
P='project/'
SPEC='https://pubs.opengroup.org/architecture/archimate32-doc/'
R=[('table','Data Object','Table, Tableextension','Hält Daten.','Passive Structure','Application'),
('enum','Data Object','Enum, Enumextension','Feste Liste von Werten.','Passive Structure','Application'),
('page','Application Interface','Page, Pageextension','Zugang für Menschen: zeigt Daten und Aktionen.','Active Structure','Application'),
('report','Application Interface','Report','Druckt oder verarbeitet Daten.','Active Structure','Application'),
('xmlport','Application Interface','XMLport','Liest und schreibt Daten als Datei.','Active Structure','Application'),
('interface','Application Interface','Interface','Vertrag, den Codeunits erfüllen; seine Methoden sind Application Services.','Active Structure','Application'),
('codeunit','Application Component','Codeunit','Baustein mit Logik; seine Prozeduren sind Application Functions.','Active Structure','Application'),
('query','Application Component','Query','Liest Daten aus mehreren Tabellen.','Active Structure','Application'),
('module','Application Component','Modul','Namespace oder Ordner; enthält Objekte per Composition.','Active Structure','Application'),
('app','Application Component','App','Eine <code>app.json</code> mit ihren Modulen.','Active Structure','Application'),
('procedure','Application Function','Prozedur, Trigger','Ein Stück Verhalten, einem Objekt zugeordnet.','Behavior','Application'),
('event','Application Event','Event','Veröffentlichtes Ereignis, das Functions auslöst.','Behavior','Application'),
('guide','Business Process','Guide, Journey','Ablauf eines Anwenders, aus einem UI-Test gelesen.','Behavior','Business'),
('permissionset','Business Role','Permission Set, Rolle','Wer etwas darf oder tut. Zuordnung des Permission Set ist offen.','Active Structure','Business'),
('external','wie das Element','Außerhalb','Element, das nicht im gelesenen Quelltext liegt, etwa aus der Base App.','–','–')]
rows=[]
for t,el,al,d,asp,lay in R:
    g=shape(t,0,0,9) if t in TS else extra(t)
    rows.append(f'<div class="g gt"><svg role="img" aria-label="Symbol {al}" width="34" height="30" viewBox="-17 -15 34 30">{g}</svg><span><b style="color: #0f172a">{el}</b><br>{al}</span><span>{d}</span><span>{asp}</span><span>{lay}</span><button class="sw" role="switch" aria-checked="{{{{ n_{t} }}}}" aria-label="{al} anzeigen" onClick="{{{{ tn_{t} }}}}"></button><button class="tb" aria-label="Farbe und Symbol von {al} ändern" style="border: 1px solid rgba(15,23,42,.22); border-radius: 8px; padding: 4px 10px; min-height: 36px">Ändern</button></div>')
sec=f'''<section class="card">
<p class="lbl">Elemente · ArchiMate-Element und AL-Typ</p>
<p style="margin-top: 4px">Jeder Knoten ist ein <a href="{SPEC}">ArchiMate-Element</a>. Der AL-Typ darunter unterscheidet, was sich ein Element teilt, und bestimmt Symbol und Farbe. Die Zuordnung ist ein Vorschlag, bis die Spezifikation gelesen ist; die Elementnamen sind gegen das offizielle Austauschformat geprüft.</p>
<div style="overflow-x: auto; margin-top: 8px">
<div class="g gt gh"><span>Symbol</span><span>Element · AL-Typ</span><span>Definition im Projekt</span><span>Aspect</span><span>Layer</span><span>Anzeigen</span><span>Darstellung</span></div>
{chr(10).join(rows)}
</div>
<p class="srcl"><b>Aspect</b> und <b>Layer</b> kommen aus ArchiMate und sind nicht einstellbar. <b>Anzeigen</b> ist der Standard des Element-Filters auf der Karte. Befund (Assessment), Regel (Constraint), Datei (Artifact), Git-Stand (Plateau) und Unterschied (Gap) sind ebenfalls Elemente; sie erscheinen als Status und Liste, nicht als Knoten. Alles steht in <code>.bca.json</code> unter <code>elements</code>.</p>
</section>
'''
s=open(P+'Einrichten.dc.html').read()
a=s.index('<section class="card">\n<p class="lbl">Knotentypen · jeder Typ einzeln</p>'); b=s.index('<section class="card">\n<p class="lbl">Beziehungen · jede Kante einzeln</p>')
s=s[:a]+sec+s[b:]
M={'uses':'Serving','calls':'Triggering','runs':'Triggering','reads':'Access · Read','writes':'Access · Write','relates':'Association','source':'Access · ReadWrite','part':'Composition','extends':'Specialization','implements':'Realization','selects':'Association','subscribes':'Triggering','publishes':'Triggering','events':'Triggering, abgeleitet','starts':'Triggering','permits':'Association','includes':'Aggregation','documents':'Serving','contains':'Composition','dependson':'Serving','declared':'Serving','implicit':'Serving · Eigenschaft','undeclared':'Serving · Eigenschaft','unresolved':'Serving · Eigenschaft'}
n=0
for k,v in M.items():
    a=f'<b><code>{k}</code></b>'
    if a in s: s=s.replace(a,f'<span><b style="color: #0f172a">{v}</b><br><code>{k}</code></span>'); n+=1
print(n,len(M))
for a,b in [('<p class="lbl">Beziehungen · jede Kante einzeln</p>','<p class="lbl">Beziehungen · ArchiMate-Beziehung und AL-Art</p>'),
('<span>Linie</span><span>Beziehung</span>','<span>Linie</span><span>Beziehung · AL-Art</span>'),
('Jede Art von Linie auf der Karte:','Jede Kante ist eine <a href="'+SPEC+'">ArchiMate-Beziehung</a>; die AL-Art darunter sagt, woraus sie im Quelltext entsteht. Jede Art von Linie auf der Karte:'),
('"height":4700','"height":4800')]:
    assert a in s,a; s=s.replace(a,b)
s=s.replace('"table", "page", "codeunit", "report", "query", "xmlport", "enum", "interface", "permissionset", "guide", "app", "module", "procedure", "event", "external"','"table", "page", "codeunit", "report", "query", "xmlport", "enum", "interface", "permissionset", "guide", "app", "module", "procedure", "event", "external"')
open(P+'Einrichten.dc.html','w').write(s)
# other boards
import glob
th='<span style="color: #64748b">Thema</span> <b>Alles</b>'
for f in glob.glob(P+'*.dc.html'):
    s=open(f).read(); o=s
    s=s.replace(th,'<span style="color: #64748b">Viewpoint</span> <b>Layered</b>')
    if s!=o: open(f,'w').write(s)
def ed(f,pairs):
    s=open(P+f).read()
    for a,b in pairs:
        assert a in s,(f,a); s=s.replace(a,b)
    open(P+f,'w').write(s)
ed('Inspector.dc.html',[('Codeunit 50101 · <code>BCA.Example.Inventory</code> · Schicht Logik','Application Component · Codeunit 50101 · <code>BCA.Example.Inventory</code>'),('„Guides“ und „Schicht“ sind neu im Inspector.','„Guides“ und das ArchiMate-Element sind neu im Inspector.'),("Wird genutzt von","Wird bedient von"),
('> calls</span>','> Triggering · calls</span>'),('> reads</span>','> Access · reads</span>'),('> writes</span>','> Access · writes</span>'),('> selects</span>','> Association · selects</span>'),('> publishes</span>','> Triggering · publishes</span>'),('> subscribes</span>','> Triggering · subscribes</span>')])
s=open(P+'Gesamtbild.dc.html').read()
i=s.index('<b>Thema</b>'); print(s[i-10:i+330])
