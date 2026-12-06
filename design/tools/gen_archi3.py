import re,json
P='project/'
M={'uses':'Serving','calls':'Triggering','runs':'Triggering','reads':'Access','writes':'Access','relates':'Association','source':'Access','part':'Composition','extends':'Specialization','implements':'Realization','selects':'Association','subscribes':'Triggering','publishes':'Triggering','events':'Triggering','starts':'Triggering','permits':'Association','includes':'Aggregation','documents':'Serving','contains':'Composition','dependson':'Serving','declared':'Serving','implicit':'Serving','undeclared':'Serving','unresolved':'Serving'}
T={'codeunit':'Application Component','query':'Application Component','table':'Data Object','enum':'Data Object','page':'Application Interface','report':'Application Interface','xmlport':'Application Interface','interface':'Application Interface','permissionset':'Business Role','guide':'Business Process','procedure':'Application Function','event':'Application Event','app':'Application Component','module':'Application Component'}
def ed(f,pairs,must=True):
    s=open(P+f).read()
    for a,b in pairs:
        if a not in s:
            if must: print('MISSING',f,a[:60])
            continue
        s=s.replace(a,b)
    open(P+f,'w').write(s)
def panel(f):
    s=open(P+f).read()
    def fs(legend,new,mp):
        nonlocal s
        a=s.find(f'<legend>{legend}</legend>')
        if a<0: return
        b=s.index('</fieldset>',a)
        seg=s[a:b]
        seg=seg.replace(f'<legend>{legend}</legend>',f'<legend>{new}</legend>')
        for k,v in mp.items():
            seg=seg.replace(f'> {k}<span>',f'> {v} · {k}<span>')
            seg=seg.replace(f'></span>{k}</span>',f'></span>{v} · {k}</span>')
        s=s[:a]+seg+s[b:]
    fs('Knoten nach Typ','Elemente · ArchiMate und AL-Typ',T)
    fs('Beziehungen','Beziehungen · ArchiMate und AL-Art',M)
    s=s.replace('Typ: ohne permissionset','Element: ohne Business Role').replace('Beziehung: ohne permits, includes','Beziehung: ohne Association · permits, Aggregation')
    open(P+f,'w').write(s)
for f in ['Main','Graph','KarteDiagramm','Karte3D','KarteGruppen']: panel(f+'.dc.html')
VPS='Layered, Information Structure, Application Cooperation, Application Structure, Application Usage, Organization'
ed('Gesamtbild.dc.html',[
('Ebene, Thema, Status','Ebene, Viewpoint, Status'),
('<td><b>Thema</b></td><td>Welche Beziehungen sehe ich?</td><td>Alles, Daten, Aufrufe, Events, Verträge, Oberfläche, Rechte</td>','<td><b>Viewpoint</b></td><td>Welche Elemente und Beziehungen sehe ich?</td><td>'+VPS+'</td>'),
('Diagramm in Schichten','Diagramm nach Aspect'),
('Drei Schalter: Ebene, Thema, Status','Drei Schalter: Ebene, Viewpoint, Status')])
ed('Inventar.dc.html',[
('Schalter <b>Thema</b>: Alles, Daten, Aufrufe, Events, Verträge, Oberfläche, Rechte','Schalter <b>Viewpoint</b>: '+VPS),
('Welche Beziehungen man sieht.','Welche Elemente und Beziehungen man sieht; die Namen kommen aus ArchiMate.'),
('jede Ebene und jedes Thema','jede Ebene und jeden Viewpoint')])
ed('Aenderungen.dc.html',[('neben Thema und Status','neben Viewpoint und Status')])
ed('Inspector.dc.html',[('Thema, Status, Beziehungen','Viewpoint, Status, Beziehungen')])
ed('Einrichten.dc.html',[('Hält Schichten und Grenzen ein.','Hält Grenzen zwischen Elementen ein.')])
ed('Uebersicht.dc.html',[
('<code>bca view</code><br>Text, JSON, Bild','<code>bca view</code><br>Text, Bild'),
('Exit-Code, SARIF, JSON','Exit-Code, SARIF'),
('<code>bca export</code><br>eine HTML-Datei','<code>bca export</code><br>HTML-Datei, ArchiMate-Austauschdatei'),
('Regeln, Schwellen und Schichten festlegen','Regeln, Schwellen, Elemente und Beziehungen festlegen')])
ed('Pruefen.dc.html',[('<div class="row"><span><code>--format json</code></span><b>für eigene Auswertung</b></div>',''),
('Formate und Exit-Codes gibt es heute.','Formate und Exit-Codes gibt es heute; <code>--format json</code> entfällt, SARIF ist das maschinenlesbare Format.')])
ed('KarteGruppen.dc.html',[
('padding: 6px 12px">Schicht</button>','padding: 6px 12px">Aspect</button>'),
('padding: 6px 12px">Typ</button>','padding: 6px 12px">Element</button>'),
('<legend>Objekttypen · Farbe und Symbol','<legend>Elemente · Farbe und Symbol'),
('<td><b>Schicht</b></td><td>Oberfläche, Logik, Daten nach Objekttyp</td><td>Halten die Schichten?</td>','<td><b>Aspect</b></td><td>Active Structure, Behavior, Passive Structure nach Element</td><td>Wer greift direkt auf Data Objects zu?</td>')])
ed('Main.dc.html',[
('Schichten · Oberfläche, Logik, Daten','Elemente · wer nutzt wen'),
('<th>Oberfläche</th><th>Logik</th><th>Daten</th>','<th>Application Interface</th><th>Application Component</th><th>Data Object</th>'),
('<b>Oberfläche</b> · Pages','<b>Application Interface</b> · Pages'),
('<b>Logik</b> · Codeunits','<b>Application Component</b> · Codeunits'),
('<b>Daten</b> · Tabellen','<b>Data Object</b> · Tabellen')])
c=json.load(open(P+'canvas.json'))
def walk(o):
    if isinstance(o,dict):
        if str(o.get('file','')).endswith('Einrichten.dc.html') or o.get('id')=='Einrichten': o['h']=4800
        for v in o.values(): walk(v)
    elif isinstance(o,list):
        for v in o: walk(v)
walk(c); json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=1)
