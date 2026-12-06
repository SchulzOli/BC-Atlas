import re,json
exec(open('gen_final.py').read().split('# ---------- A Ebenen')[0])
P='project/'
# compare group in headers
old_btn='<button class="tb" style="border: 1px solid rgba(15,23,42,.12); border-radius: 8px">Stand: Arbeitskopie, Vergleich mit main ⌄</button>'
cmpcss='.cmpg{display:inline-flex;flex-wrap:wrap;align-items:center;border:1px solid rgba(15,23,42,.22);border-radius:8px;overflow:hidden}\n.cmpg .tb+.tb{border-left:1px solid rgba(15,23,42,.12)}\n.cmpg .tb[aria-pressed="true"]{background:rgba(47,111,224,.12);color:#1d4fb0;font-weight:600}\n</style>'
for f in ['Einrichten','Graph','Karte3D','KarteDiagramm','KarteGruppen','Main','Startseite']:
    s=open(P+f+'.dc.html').read(); assert s.count(old_btn)==1,f
    s=s.replace(old_btn,CMP)
    if '.cmpg{' not in s: s=s.replace('</style>',cmpcss,1)
    open(P+f+'.dc.html','w').write(s)
s=open(P+'Gesamtbild.dc.html').read()
i=s.index('Stand: Arbeitskopie oder Commit'); print(s[max(0,i-300):i+300])
# Einrichten
s=open(P+'Einrichten.dc.html').read()
m=re.search(r'const D = (\{.*?\});\n',s,re.S); D=json.loads(m.group(1))
D['rules']+= [["Stiller Vertrags-Fallback","Eine Implementierung eines Interface endet ohne Wirkung: leerer Rumpf, festes <true> oder ein Pfad ohne Fehler.","Ein Schritt gilt als erledigt, obwohl nichts geschah.","Hinweis; Warnung für Methoden unter check.contractExpectations",0],
 ["Verantwortung eines Kontexts","Was ein ausgewähltes Objekt tut: lesen, schreiben, committen, aufrufen, direkt und über Aufrufe.","Zeigt, ob ein Objekt mehr tut, als es soll, etwa schreibt, obwohl es nur planen soll.","Hinweis; Warnung für Verbotenes unter check.contexts",0]]
D['rules']=[[c.replace('<true>','true') if isinstance(c,str) else c for c in r] for r in D['rules']]
s=s[:m.start(1)]+json.dumps(D,ensure_ascii=False)+s[m.end(1):]
def erow(id,col,dash,d,src,lv):
    return f'<div class="g ge"><span role="img" aria-label="{"gestrichelt" if dash else "durchgezogen"}" style="display: inline-block; width: 40px; border-top: 3px {"dashed" if dash else "solid"} {col}"></span><b><code>{id}</code><b class="new">noch nicht erzeugt</b></b><span>{d}</span><span>{src}</span><span>{lv}</span><button class="sw" role="switch" aria-checked="{{{{ d_{id} }}}}" aria-label="{id} zählt als Abhängigkeit" onClick="{{{{ td_{id} }}}}"></button><button class="sw" role="switch" aria-checked="{{{{ s_{id} }}}}" aria-label="{id} anzeigen" onClick="{{{{ ts_{id} }}}}"></button><button class="tb" aria-label="Farbe und Linie von {id} ändern" style="border: 1px solid rgba(15,23,42,.22); border-radius: 8px; padding: 4px 10px; min-height: 36px">Ändern</button></div>\n'
i=s.index('<code>subscribes</code>'); j=s.index('</div>',i)+7
add=erow('publishes','#A21CAF',False,'Eine Prozedur löst ein Event aus, das ihr Objekt veröffentlicht.','Aufruf eines [IntegrationEvent] oder [BusinessEvent]','Prozeduren')+erow('events','#A21CAF',True,'Sammelkante: zwischen zwei Apps oder Modulen laufen Events. Vorschlag.','publishes und subscribes, zusammengefasst','Apps, Module')+erow('starts','#15803D',False,'Ein Objekt startet Arbeit, die später oder getrennt läuft. Vorschlag.','TaskScheduler, StartSession, Job Queue Entry','Objekte, Prozeduren')
s=s[:j]+add+s[j:]
s=s.replace('["subscribes", 1, 1],','["subscribes", 1, 1], ["publishes", 0, 1], ["events", 1, 1], ["starts", 1, 1],')
assert '["publishes", 0, 1]' in s
s=s.replace("('query','Query','Liest","X")  # noop
s=re.sub(r'(aria-label="Schicht von Query ändern"[^>]*>)Daten<',r'\1Logik<',s)
a='Farbe und Strich sind die von heute.</p>'; assert a in s
s=s.replace(a,'Farbe und Strich sind die von heute. Drei Arten haben im Code schon eine Farbe, werden aber noch nicht erzeugt; ihre Definition hier legt fest, was sie bedeuten sollen.</p>')
s=s.replace('die Zuordnung hier ist ein Vorschlag.','die Zuordnung folgt der Drei-Schichten-Architektur, siehe Artboard „Ebene, Schicht, Typ“.')
s=s.replace('"height":4300','"height":4700')
open(P+'Einrichten.dc.html','w').write(s)
# Quellen
body=head('Datenquellen und Verbraucher','Was wir lesen und wer es nutzt','Drei Quellen, alle im Repository. Zwei liest BC Atlas heute, Git kommt als Nächstes. Die vier Aufgaben sind Verbraucher: Jede nutzt nur, was sie braucht, und das ist einstellbar.')
body+=card('Quellen',table(['Quelle','Connector','Liefert','Stufe'],[
['<b>AL-Quelltext</b>','Eigener Parser (tree-sitter), liest <code>*.al</code>','Objekte, Prozeduren und Beziehungen; Permission Sets; UI-Tests mit ihren Tags und TestPage-Aufrufen','<span class="tag s0">heute</span>'],
['<b>Projektdateien</b>','Datei lesen: <code>app.json</code>, <code>.alpackages</code>, Workspace-Datei, <code>.bca.json</code>','Apps, Versionen und deklarierte Abhängigkeiten; Objekte fremder Apps; alle Einstellungen','<span class="tag s0">heute</span>'],
['<b>Git</b>','Lokales <code>git</code>: Stände, Verlauf, Tags','Was sich zwischen zwei Ständen geändert hat; wie oft und was gemeinsam sich Objekte ändern','<span class="tag st">Stufe 1</span>']],900))
def sw(on,l): return f'<button class="sw" role="switch" aria-checked="{"true" if on else "false"}" aria-label="{l}"></button>'
rows=[]
for src,uses in [('AL-Quelltext',[(1,'Karte, alle Ebenen'),(1,'alle Regeln zu Aufbau und Verträgen'),(1,'Feldnamen, Tooltips, Rechte'),(1,'alles')]),('UI-Tests im Quelltext',[(1,'Guides als Knoten, Guide-Reichweite'),(0,'Regeln zur Dokumentation; aus bis eingeschaltet'),(1,'Tags und Schritte'),(1,'Guides')]),('Projektdateien',[(1,'Ebenen Apps und Landschaft'),(1,'nicht deklariert, ungelöst'),(1,'Name und Version der App'),(1,'Titel, Version')]),('Git',[(1,'Status Änderungen, Hotspots'),(1,'nur neue Befunde'),(0,'–'),(1,'Stand und Commit in der Datei')])]:
    rows.append([f'<b>{src}</b>']+[f'<span style="display: flex; gap: 10px; align-items: center">{sw(o,src+" für "+v)}<span>{t}</span></span>' for (o,t),v in zip(uses,['view','check','docs','export'])])
body+=card('Verbraucher · wer welche Quelle nutzt',table(['Quelle','Verstehen · <code>view</code>','Prüfen · <code>check</code>','Dokumentieren · <code>docs</code>','Weitergeben · <code>export</code>'],rows,1100)+'<p class="srcl">Die Schalter stehen in <code>.bca.json</code> unter <code>sources</code>. Eine ausgeschaltete Quelle nimmt dem Verbraucher genau das, was in der Zelle steht; Kacheln, Status und Regeln dazu verschwinden.</p>')
body+=card('Regeln für Quellen',grid(['<b>Nur das Repository.</b> Der Kern liest Dateien und Git. Kein Netz, keine Zugangsdaten, gleiche Antwort auf jedem Rechner.','<b>Die Pipeline ist keine Quelle.</b> Sie ruft BC Atlas auf und bekommt Ergebnisse. Testläufe, Abdeckung, Analyzer-Berichte und Dienste liest BC Atlas nicht.','<b>Jede Quelle ist optional.</b> Fehlt eine, fehlt ihre Kachel und ihr Status, sonst nichts. Kein Befund ohne Beleg.','<b>Keine Personen.</b> Aus Git lesen wir, was sich wie oft geändert hat, nicht wer es geändert hat.']))
body+=card('Später prüfen',grid(['<b>Hilfstools.</b> Ob Werkzeuge wie <code>altool</code> oder ein AL-MCP-Server Daten liefern können, die der eigene Parser nicht hat, etwa aufgelöste Symbole. Nicht Teil dieser Fassung.']),True)
swcss='.sw{position:relative;width:40px;height:24px;flex:none;border-radius:999px;border:0;background:#94a3b8;cursor:pointer;padding:0}\n.sw::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff}\n.sw[aria-checked="true"]{background:#2f6fe0}\n.sw[aria-checked="true"]::after{left:19px}\n'
EXTRA_bak=EXTRA; EXTRA=EXTRA+swcss
page('Quellen.dc.html','Datenquellen und Verbraucher',body,1440,1250)
c=json.load(open(P+'canvas.json'))
c['boards']['Quellen.dc.html'].update(h=1250,title='Datenquellen und Verbraucher'); c['boards']['Einrichten.dc.html']['h']=4700
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
# Ebenen srcl addition
s=open(P+'Ebenen.dc.html').read(); a='deshalb fünf Ebenen.'; assert a in s
s=s.replace(a,'deshalb fünf Ebenen. BC Atlas zählt sie heute schon als Layer 0 bis 4.'); open(P+'Ebenen.dc.html','w').write(s)
