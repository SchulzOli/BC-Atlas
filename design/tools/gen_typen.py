import re,importlib.util,sys,io,contextlib
src=open('gen_gruppen.py').read()
ns={}
exec('import math\n'+'\n'.join(src.split('\n')[2:3]),ns)          # TS
m=re.search(r'def shape\(t,x,y,r\):.*?(?=\npos=)',src,re.S); exec(m.group(0),ns)
shape=ns['shape']; TS=ns['TS']
def extra(t):
    if t=='app': return '<rect x="-13" y="-10" width="26" height="20" rx="4" fill="#ffffff" stroke="#0f172a" stroke-width="2"/><path d="M-13 -3H13" stroke="#0f172a" stroke-width="1.5"/>'
    if t=='module': return '<path d="M-12 -8H-3L0 -4H12V9H-12Z" fill="#E8ECF3" stroke="#4E5D78" stroke-width="2" stroke-linejoin="round"/>'
    if t=='procedure': return '<circle cx="0" cy="0" r="6" fill="#F3F6FA" stroke="#55708F" stroke-width="2"/>'
    if t=='event': return '<path d="M2 -11L-7 2H0L-2 11L7 -2H0Z" fill="#F5E5FF" stroke="#77449A" stroke-width="2" stroke-linejoin="round"/>'
    if t=='external': return '<rect x="-10" y="-9" width="20" height="18" rx="2" fill="#ffffff" stroke="#64748b" stroke-width="2" stroke-dasharray="4 3"/>'
R=[('table','Table','Hält Daten. Tableextension trägt dieselbe Form.','Daten','Objekte',0),
('page','Page','Zeigt Daten und Aktionen. Pageextension und Pagecustomization tragen dieselbe Form.','Oberfläche','Objekte',0),
('codeunit','Codeunit','Enthält Logik: Prozeduren, Trigger, Subscriber.','Logik','Objekte',0),
('report','Report','Druckt oder verarbeitet Daten. Reportextension trägt dieselbe Form.','Oberfläche','Objekte',0),
('query','Query','Liest Daten aus mehreren Tabellen.','Daten','Objekte',0),
('xmlport','XMLport','Liest und schreibt Daten als Datei.','Logik','Objekte',0),
('enum','Enum','Feste Liste von Werten. Enumextension trägt dieselbe Form.','Daten','Objekte',0),
('interface','Interface','Vertrag, den Codeunits erfüllen.','Logik','Objekte',0),
('permissionset','Permission Set','Bündelt Rechte auf Objekte und Tabellendaten.','keine','Objekte',1),
('guide','Guide','Anleitung, die aus einem UI-Test entsteht.','keine','Objekte',1),
('app','App','Eine <code>app.json</code> mit ihren Objekten.','–','Landschaft, Apps',1),
('module','Modul','Namespace oder Ordner innerhalb einer App.','–','Module',1),
('procedure','Prozedur, Trigger','Ein Stück Code in einem Objekt.','–','Prozeduren',1),
('event','Event','Veröffentlichtes Ereignis, auf das Subscriber hören.','–','Prozeduren',1),
('external','Außerhalb','Objekt, das nicht im gelesenen Quelltext liegt, etwa aus der Base App.','–','alle',1)]
rows=[]
for t,n,d,l,e,new in R:
    g=shape(t,0,0,9) if t in TS else extra(t)
    tag='<b class="new">Symbol neu</b>' if new else ''
    lay=f'<button class="tb" aria-label="Schicht von {n} ändern" style="border: 1px solid rgba(15,23,42,.22); border-radius: 8px; padding: 4px 10px; min-height: 36px">{l}</button>' if l!='–' else '<span>–</span>'
    rows.append(f'<div class="g gt"><svg role="img" aria-label="Symbol {n}" width="34" height="30" viewBox="-17 -15 34 30">{g}</svg><b>{n}{tag}</b><span>{d}</span>{lay}<span>{e}</span><button class="sw" role="switch" aria-checked="{{{{ n_{t} }}}}" aria-label="{n} anzeigen" onClick="{{{{ tn_{t} }}}}"></button><button class="tb" aria-label="Farbe und Symbol von {n} ändern" style="border: 1px solid rgba(15,23,42,.22); border-radius: 8px; padding: 4px 10px; min-height: 36px">Ändern</button></div>')
sec=f'''<section class="card">
<p class="lbl">Knotentypen · jeder Typ einzeln</p>
<p style="margin-top: 4px">Jede Art von Knoten auf der Karte: was sie ist, zu welcher Schicht sie zählt und wie sie aussieht. Die Farben der Objekttypen sind die von heute, die Symbole sind neu.</p>
<div style="overflow-x: auto; margin-top: 8px">
<div class="g gt gh"><span>Symbol</span><span>Typ</span><span>Definition</span><span>Schicht</span><span>Ebene</span><span>Anzeigen</span><span>Darstellung</span></div>
{chr(10).join(rows)}
</div>
<p class="srcl"><b>Schicht</b> ordnet den Typ für das Schichtdiagramm und die Schichtmatrix ein; die Zuordnung hier ist ein Vorschlag. <b>Anzeigen</b> ist der Standard des Typ-Filters auf der Karte. Alles steht in <code>.bca.json</code>.</p>
</section>
'''
f='project/Einrichten.dc.html'; s=open(f).read()
a='<section class="card">\n<p class="lbl">Beziehungen · jede Kante einzeln</p>'; assert s.count(a)==1
s=s.replace(a,sec+a)
s=s.replace('.ge{','.gt{grid-template-columns:48px minmax(150px,1fr) minmax(240px,2.6fr) 120px minmax(120px,.9fr) 72px 88px;min-width:1000px}\n.ge{',1)
a='const ED = ['; assert s.count(a)==1
ids=[r[0] for r in R]
s=s.replace(a,'const ns = this.state.nodes || {}; '+str(ids).replace("'",'"')+'.forEach((t) => { const id = "n_" + t; const v = ns[id] === undefined ? true : ns[id]; vals[id] = v; vals["t" + id] = () => this.setState({ nodes: Object.assign({}, ns, { [id]: !v }) }); });\n'+a)
s=s.replace('"height":3300','"height":4300')
open(f,'w').write(s)
c=open('project/canvas.json').read(); assert '"h": 3300' in c or '"h":3300' in c
c=c.replace('"h": 3300','"h": 4300').replace('"h":3300','"h":4300'); open('project/canvas.json','w').write(c)
