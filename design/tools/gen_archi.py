import re,json
exec(open('gen_final.py').read().split('# ---------- A Ebenen')[0])
SPEC='https://pubs.opengroup.org/architecture/archimate32-doc/'
XSD='https://www.opengroup.org/xsd/archimate/'
ok='<span class="tag keep">Name geprüft</span>'
vs='<span class="tag st">Vorschlag</span>'
def L(t,u): return f'<a href="{u}">{t}</a>'
# element mapping: AL/BC thing, ArchiMate element, layer, aspect, specialization property, note
EL=[('App (<code>app.json</code>)','Application Component','Application','Active Structure','<code>al.kind = app</code>',''),
('Modul (Namespace, Ordner)','Application Component','Application','Active Structure','<code>al.kind = namespace</code>','in der App per Composition'),
('Codeunit','Application Component','Application','Active Structure','<code>al.type = codeunit</code>',''),
('Query','Application Component','Application','Active Structure','<code>al.type = query</code>',''),
('Prozedur, Trigger','Application Function','Application','Behavior','<code>al.kind = procedure | trigger</code>','dem Objekt per Assignment zugeordnet'),
('Event (Publisher)','Application Event','Application','Behavior','<code>al.kind = event</code>',''),
('Interface','Application Interface','Application','Active Structure','<code>al.type = interface</code>',''),
('Methode eines Interface, öffentliche Prozedur','Application Service','Application','Behavior','<code>al.access = public</code>',''),
('Page, Pageextension, Request Page','Application Interface','Application','Active Structure','<code>al.type = page</code>','Zugang für Menschen'),
('Report, XMLport','Application Interface','Application','Active Structure','<code>al.type = report | xmlport</code>',''),
('Table, Tableextension','Data Object','Application','Passive Structure','<code>al.type = table</code>',''),
('Enum, Enumextension','Data Object','Application','Passive Structure','<code>al.type = enum</code>',''),
('Datei <code>*.al</code>','Artifact','Technology','Passive Structure','<code>al.file</code>, Zeile','Realization zum Objekt; trägt den Quelltext-Link'),
('Guide (aus einem UI-Test)','Business Process','Business','Behavior','<code>al.docId</code>',''),
('Journey','Business Process','Business','Behavior','<code>al.journey</code>','Guides per Composition'),
('Rolle aus <code>[ROLE]</code>','Business Role','Business','Active Structure','',''),
('Permission Set','Business Role','Business','Active Structure','<code>al.type = permissionset</code>','Entscheidung offen, siehe unten'),
('Fremde App, fremdes Objekt','wie oben','wie oben','wie oben','<code>al.external = true</code>',''),
('Gruppierung in der Karte','Grouping','Composite','–','','Modul, Zyklus, berechnete Gruppe'),
('Befund','Assessment','Motivation','–','<code>al.rule</code>, Schwere',''),
('Regel, Schwelle, verbotene Abhängigkeit','Constraint','Motivation','–','<code>al.rule</code>',''),
('Stand in Git (Branch, Tag, Commit)','Plateau','Implementation and Migration','–','<code>git.ref</code>',''),
('Unterschied zweier Stände','Gap','Implementation and Migration','–','','ersetzt „Änderungen“')]
RL=[('<code>calls</code>, <code>runs</code>','Triggering','Function → Function','auf Ebene Prozedur'),
('<code>calls</code>, zusammengefasst','Serving','Aufgerufenes → Aufrufer','Richtung kehrt sich um: wer bedient, zeigt auf den, der nutzt'),
('<code>uses</code> (Typ genannt)','Serving','Genanntes → Nennendes',''),
('<code>dependson</code>, <code>declared</code>','Serving','App → abhängige App','<code>undeclared</code>, <code>implicit</code>, <code>unresolved</code> werden Eigenschaften der Beziehung'),
('<code>reads</code>','Access · Read','Function oder Component → Data Object',''),
('<code>writes</code>','Access · Write','Function oder Component → Data Object',''),
('<code>source</code> (SourceTable)','Access · ReadWrite','Interface → Data Object',''),
('<code>relates</code> (TableRelation)','Association','Data Object → Data Object',''),
('<code>implements</code>','Realization','Component → Interface',''),
('<code>extends</code>','Specialization','Extension → Basisobjekt','Entscheidung offen'),
('<code>contains</code>, <code>part</code>','Composition','Ganzes → Teil',''),
('<code>includes</code>','Aggregation','Permission Set → Permission Set',''),
('<code>publishes</code>','Triggering','Function → Event',''),
('<code>subscribes</code>','Triggering','Event → Function','Richtung kehrt sich um'),
('<code>selects</code>','Association','Enum-Wert → Implementierung',''),
('<code>permits</code>','Association','Business Role → Objekt',''),
('<code>documents</code>','Serving','Application Interface → Business Process','die Page bedient den Ablauf'),
('Prozedur gehört zum Objekt','Assignment','Component → Function','heute implizit'),
('Rolle führt den Guide aus','Assignment','Business Role → Business Process','aus <code>[ROLE]</code>'),
('Datei enthält Objekt','Realization','Artifact → Component','')]
VP=[('Alles','Layered','alle Layer'),('Daten','Information Structure','Data Objects und ihre Beziehungen'),('Aufrufe','Application Cooperation','Components und was sie einander liefern'),('Events','Application Cooperation','mit Application Events'),('Verträge','Application Structure','Interfaces und Services'),('Oberfläche','Application Usage','Interfaces und die Business Processes, denen sie dienen'),('Rechte','Organization','Business Roles'),('Guides, Journeys','Business Process Cooperation','Business Processes'),('Befunde, Regeln','Motivation','Assessments und Constraints'),('Vergleich mit Git','Implementation and Deployment','Plateaus und Gaps; Zuordnung offen')]

S=head('ArchiMate','BC Atlas spricht ArchiMate',f'Es gibt kein eigenes Vokabular mehr. Jeder Knoten ist ein ArchiMate-Element, jede Kante eine ArchiMate-Beziehung, jede Ansicht ein Viewpoint. Was AL genauer weiß, etwa „Table“ oder „calls“, hängt als Eigenschaft am Element. Glossar und Einrichten bleiben und definieren alles lokal, mit Link auf {L("die Spezifikation",SPEC)}.')
S+=card('Was geprüft ist und was nicht',grid([f'<b>Geprüft: alle Namen.</b> Elemente, Beziehungen, Zugriffsarten und Viewpoints stehen wörtlich so im offiziellen {L("ArchiMate Model Exchange File Format 3.1/3.2",XSD)} der Open Group (<code>archimate3_Model.xsd</code>, <code>archimate3_View.xsd</code>).','<b>Nicht geprüft: Definitionen und erlaubte Beziehungen.</b> Die Spezifikation liegt hinter einer Anmeldung bei der Open Group. Ob etwa Access von einem Interface auf ein Data Object zulässig ist, steht im Anhang B der Spezifikation und ist offen.','<b>Deshalb „Vorschlag“.</b> Welches AL-Ding welches Element wird, ist an einigen Stellen eine Entscheidung. Sie wird fest, sobald die Spezifikation gelesen ist.','<b>Layer und Aspect.</b> Die Zuordnung zu Layer (Business, Application, Technology) und Aspect (Active Structure, Behavior, Passive Structure) folgt den Elementnamen; die Spezifikation bestätigt sie nach der Anmeldung.']),True)
S+=card(f'AL und Business Central → ArchiMate-Elemente · {vs}',table(['In AL und BC Atlas','ArchiMate-Element','Layer','Aspect','AL-Angabe am Element','Hinweis'],[list(r) for r in EL],1150)+f'<p class="srcl">{ok} für jeden Elementnamen. Mehrere AL-Typen teilen sich ein Element; die AL-Angabe unterscheidet sie und steuert Symbol und Farbe.</p>')
S+=card(f'Beziehungen aus dem Quelltext → ArchiMate-Beziehungen · {vs}',table(['Heute in BC Atlas','ArchiMate-Beziehung','Von → nach','Hinweis'],[list(r) for r in RL],1000)+f'<p class="srcl">{ok} für jeden Beziehungsnamen. Aus 21 eigenen Arten werden 8 der 11 ArchiMate-Beziehungen; Influence, Flow und Junction bleiben vorerst ungenutzt. Die AL-Art steht als Eigenschaft <code>al.relation</code> an der Beziehung. Beziehungen auf höheren Ebenen sind in ArchiMate abgeleitete Beziehungen.</p>')
S+=card(f'Thema → Viewpoint · {vs}',table(['Heute','ArchiMate-Viewpoint','Zeigt'],[list(r) for r in VP],800)+f'<p class="srcl">{ok} für jeden Viewpoint-Namen. Der Schalter „Thema“ heißt künftig „Viewpoint“.</p>')
S+=card('Was sich am Produkt ändert',grid(['<b>Ein Modellformat.</b> <code>bca export --format archimate</code> schreibt das Modell als ArchiMate-Austauschdatei. Das eigene JSON-Schema <code>bc-atlas.view/1</code> und <code>--format json</code> für die Karte entfallen. Die HTML-Datei bleibt, sie ist die Oberfläche und kein Modellformat.','<b>MCP und CLI.</b> Antworten nennen Elemente und Beziehungen mit ihren ArchiMate-Namen. SARIF für Befunde bleibt; das ist ein eigener Standard für Prüfergebnisse.','<b>Notation.</b> Das Diagramm zeichnet Beziehungen in ArchiMate-Notation. Die Farben je AL-Typ und AL-Beziehung bleiben als Zusatz; ArchiMate schreibt keine Farben vor (nach Anmeldung prüfen).','<b>Einrichten.</b> Die Tabellen „Knotentypen“ und „Beziehungen“ zeigen ArchiMate-Element und -Beziehung zuerst, die AL-Angabe darunter. Jeder Eintrag verlinkt die Spezifikation.','<b>Was ArchiMate nicht kennt.</b> Zoom-Ebenen, Start, Karte, Filter, Status und Kennzahlen wie Instabilität sind Bedienung und Analyse, kein Modell. Sie behalten ihre Namen.','<b>Drei offene Entscheidungen.</b> Permission Set als Business Role oder als Constraint. Codeunit als Component oder als Function. <code>extends</code> als Specialization oder Aggregation.']))
S+=card('TOGAF · Bezug, nicht geprüft',table(['TOGAF','Was es dort ist','In BC Atlas'],[
['Phase C · Application Architecture','Application Portfolio Catalog, Interface Catalog, Application Interaction Matrix, Application Communication Diagram','Application Components, Interfaces und Serving zwischen ihnen'],
['Phase C · Data Architecture','Data Entity / Data Component Catalog, Application / Data Matrix','Data Objects und Access'],
['Phase B · Business Architecture','Role / Application Matrix, Process Flow Diagram','Business Roles, Business Processes aus den Guides'],
['Baseline Architecture','der Ist-Zustand','das gelesene Modell; ein Plateau'],
['Target Architecture, Gap Analysis','Soll und Abstand','Constraints; Gap nur zwischen zwei Git-Ständen']],1000)
+f'<p class="srcl">TOGAF ist eine Methode; BC Atlas liefert Ergebnisse dafür, mehr nicht. Die Namen der Kataloge und Matrizen sind aus dem Gedächtnis geschrieben und nicht gegen den {L("TOGAF Standard","https://pubs.opengroup.org/togaf-standard/")} geprüft; auch er verlangt eine Anmeldung.</p>',True)
page('Standards.dc.html','ArchiMate – die Sprache von BC Atlas',S,1440,3300)

A=head('Layer, Aspect, Ebene','Drei Achsen: Layer, Aspect und Ebene',f'Layer und Aspect kommen aus {L("ArchiMate",SPEC)} und ersetzen unsere „Schicht“. Die Ebene bleibt als Bedienung: wie tief man in die Composition hineinsieht.')
A+=card('Layer · wo ein Element lebt',table(['Layer','In BC Atlas','Woher'],[
['<b>Business</b>','Business Process (Guide, Journey), Business Role','UI-Tests und ihre Tags, Permission Sets'],
['<b>Application</b>','Application Component, Function, Interface, Service, Event, Data Object','AL-Quelltext'],
['<b>Technology</b>','Artifact','die Dateien <code>*.al</code>, <code>app.json</code>'],
['<b>Motivation</b>','Assessment, Constraint','Befunde und Regeln aus <code>.bca.json</code>'],
['<b>Implementation and Migration</b>','Plateau, Gap','Git']],900))
A+=card('Aspect · welche Aufgabe ein Element hat · ersetzt Oberfläche, Logik, Daten',table(['Aspect','Elemente','Heute hieß das'],[
['<b>Active Structure</b>','Application Component, Application Interface, Business Role','Oberfläche (Interface) und der Teil von Logik, der Struktur ist'],
['<b>Behavior</b>','Application Function, Application Service, Application Event, Business Process','Logik'],
['<b>Passive Structure</b>','Data Object, Artifact','Daten']],900)
+'<p class="srcl">Die Schichtmatrix wird zur Matrix Aspect × Aspect. „Screens, logic, data“ in der heutigen Übersicht sind Application Interface, Application Component mit Function, und Data Object.</p>')
A+=card('Ebene · wie tief man hinsieht · Bedienung, kein ArchiMate-Begriff',table(['Ebene','Ein Knoten ist','Entsteht durch','Vergleichbar über'],[
['<b>Landschaft</b>','alle Application Components eines Repositorys und fremde','keine Composition aufgeklappt','Anzahl, fremde Serving-Beziehungen'],
['<b>Apps</b>','Application Component mit <code>al.kind = app</code>','erste Stufe','Ca, Ce, Instabilität, Propagation Cost'],
['<b>Module</b>','Application Component mit <code>al.kind = namespace</code>','zweite Stufe der Composition','Ca, Ce, Instabilität, Kohäsion'],
['<b>Objekte</b>','Component, Interface, Data Object','dritte Stufe','wird bedient von, bedient, Zeilen, Sichtbarkeit'],
['<b>Prozeduren</b>','Application Function, Application Event','Assignment am Objekt','Triggering ein und aus, Komplexität']],1100)
+'<p class="srcl">ArchiMate kennt keine Zoomstufen, nur Composition und abgeleitete Beziehungen. Die fünf Ebenen sind genau das: Composition unterschiedlich weit aufgeklappt. BC Atlas zählt sie heute als Layer 0 bis 4; dieser Name entfällt, weil Layer jetzt etwas anderes heißt.</p>')
A+=card('Was wir damit festlegen',grid(['<b>Kein C4, keine eigene Schicht.</b> Beides ist durch Layer, Aspect und Composition ersetzt.','<b>Der AL-Typ bleibt sichtbar.</b> Als Angabe am Element, mit eigenem Symbol und eigener Farbe. Niemand muss „Data Object“ lesen, um eine Table zu erkennen.','<b>Vergleichbar bleibt es über Kennzahlen.</b> Sie gelten je Ebene gleich und sind Analyse von BC Atlas, kein Teil von ArchiMate.','<b>Namenskonflikt gelöst.</b> „Layer“ heißt nur noch der ArchiMate-Layer. In <code>.bca.json</code> wird aus <code>layers</code> der Schlüssel <code>aspects</code>.']))
page('Ebenen.dc.html','Layer, Aspect, Ebene',A,1440,1500)
c=json.load(open(P+'canvas.json'))
c['boards']['Standards.dc.html'].update(h=3300,title='ArchiMate – die Sprache von BC Atlas')
c['boards']['Ebenen.dc.html'].update(h=1500,title='Layer, Aspect, Ebene')
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
print('ok')
