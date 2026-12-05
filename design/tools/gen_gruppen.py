import json,re,math
g=json.load(open('../../multi-system.json'))
TS={'table':('#DCEBFF','#2362A2'),'page':('#E5F6E8','#31783B'),'codeunit':('#FFF0D6','#A96300'),'report':('#F5E5FF','#77449A'),'query':('#E1F7F5','#14766E'),'xmlport':('#FFE2E2','#A23636'),'enum':('#EEEEEE','#555555'),'interface':('#FFF8C9','#8B7400'),'permissionset':('#E8ECF3','#4E5D78'),'guide':('#EDE9FE','#6D28D9')}
RS={'calls':'#4C78A8','reads':'#0072B2','writes':'#D55E00','relates':'#009E73','uses':'#6B7280','implements':'#E69F00','subscribes':'#A21CAF','permits':'#7C3AED','source':'#31783B'}
DASH={'uses','subscribes'}
def shape(t,x,y,r):
    f,s=TS[t]; a=f'fill="{f}" stroke="{s}" stroke-width="2" stroke-linejoin="round"'
    if t=='table': return f'<rect x="{x-r}" y="{y-r}" width="{2*r}" height="{2*r}" rx="2" {a}/><path d="M{x-r} {y-r*.3}H{x+r}M{x-r*.3} {y-r*.3}V{y+r}" stroke="{s}" stroke-width="1.5" fill="none"/>'
    if t=='page': return f'<rect x="{x-r*1.25}" y="{y-r}" width="{2.5*r}" height="{2*r}" rx="{r*.35}" {a}/><path d="M{x-r*1.25} {y-r*.4}H{x+r*1.25}" stroke="{s}" stroke-width="1.5"/>'
    if t=='codeunit':
        p=' '.join(f'{x+r*1.1*math.cos(math.radians(60*i)):.1f},{y+r*1.1*math.sin(math.radians(60*i)):.1f}' for i in range(6)); return f'<polygon points="{p}" {a}/>'
    if t=='interface': return f'<circle cx="{x}" cy="{y}" r="{r}" fill="#ffffff" stroke="{s}" stroke-width="4"/>'
    if t=='permissionset': return f'<path d="M{x} {y-r*1.1}L{x+r} {y-r*.6}V{y+r*.1}Q{x+r} {y+r*.9} {x} {y+r*1.2}Q{x-r} {y+r*.9} {x-r} {y+r*.1}V{y-r*.6}Z" {a}/>'
    if t=='enum': return f'<rect x="{x-r}" y="{y-r}" width="{2*r}" height="{2*r}" rx="{r*.5}" {a}/><path d="M{x-r*.5} {y-r*.4}H{x+r*.5}M{x-r*.5} {y}H{x+r*.5}M{x-r*.5} {y+r*.4}H{x+r*.5}" stroke="{s}" stroke-width="1.5"/>'
    if t=='report': return f'<path d="M{x-r*.8} {y-r}H{x+r*.3}L{x+r*.8} {y-r*.5}V{y+r}H{x-r*.8}Z" {a}/><path d="M{x-r*.4} {y}H{x+r*.4}M{x-r*.4} {y+r*.45}H{x+r*.4}" stroke="{s}" stroke-width="1.5"/>'
    if t=='query': return f'<polygon points="{x-r},{y-r*.8} {x+r},{y-r*.8} {x},{y+r}" {a}/>'
    if t=='xmlport': return f'<polygon points="{x},{y-r*1.1} {x+r*1.1},{y} {x},{y+r*1.1} {x-r*1.1},{y}" {a}/>'
    if t=='guide': return f'<path d="M{x-r} {y-r}H{x+r}V{y+r*.4}H{x-r*.2}L{x-r} {y+r*1.1}Z" {a}/>'
pos={'CON Item|table':(190,150),'CON Price Group|table':(110,235),'CON Item Card|page':(265,235),'CON Price Calculation|interface':(110,420),'CON Standard Pricing|codeunit':(235,450),'CON Pricing Mgt.|codeunit':(130,505),
'CON Sales Quote|table':(550,170),'CON Quote Mgt.|codeunit':(475,270),'CON Sales Quote|page':(630,270),'CON Sales|permissionset':(660,125),'CON Quote Export|codeunit':(480,470),'CON Item Sync|codeunit':(625,490),'Customer|table':(865,450)}
hulls=[('Contoso.Core.Items','3 Objekte · Instabilität 0,00 · Kohäsion 1,00',40,60,300,230,'#cce3fd'),('Contoso.Core.Pricing','3 Objekte · Instabilität 0,67 · Kohäsion 1,00',40,340,300,220,'#84b9f3'),('Contoso.Sales.Quotes','4 Objekte · Instabilität 0,67 · Kohäsion 1,75',400,60,320,270,'#84b9f3'),('Contoso.Integration','2 Objekte · Instabilität 1,00 · Kohäsion 0,50',400,380,320,180,'#519ced')]
N={n['id']:n for n in g['nodes']}; key=lambda n:n['label']+'|'+n['type']
out=[]
for name,meta,x,y,w,h,c in hulls:
    out.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="16" fill="{c}" fill-opacity=".3" stroke="{c}" stroke-width="1.5"/><text x="{x+14}" y="{y+22}" font-size="13" font-weight="700" fill="#0f172a">{name}</text><text x="{x+14}" y="{y+40}" font-size="12" fill="#334155">{meta}</text>')
out.append('<rect x="780" y="380" width="170" height="130" rx="16" fill="none" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="6 6"/><text x="794" y="402" font-size="13" font-weight="700" fill="#0f172a">Andere Apps</text>')
seen=set()
for r in g['relations']:
    a,b=N.get(r['from']),N.get(r['to'])
    if not a or not b or a is b or (r['from'],r['to'],r['kind']) in seen: continue
    seen.add((r['from'],r['to'],r['kind'])); (x1,y1),(x2,y2)=pos[key(a)],pos[key(b)]
    d=math.hypot(x2-x1,y2-y1); ux,uy=(x2-x1)/d,(y2-y1)/d
    dash=' stroke-dasharray="5 4"' if r['kind'] in DASH else ''
    col=RS.get(r['kind'],'#94a3b8'); sw=1.5+min(r.get('weight',1),3)*.5
    out.append(f'<line x1="{x1+ux*16:.0f}" y1="{y1+uy*16:.0f}" x2="{x2-ux*20:.0f}" y2="{y2-uy*20:.0f}" stroke="{col}" stroke-width="{sw}"{dash} marker-end="url(#ah)"/>')
for n in g['nodes']:
    x,y=pos[key(n)]; r=9+min(n.get('usedBy') or 0,4)*2
    ring=f'<circle cx="{x}" cy="{y}" r="{r+9}" fill="none" stroke="#b45309" stroke-width="2.5"/>' if n['label']=='CON Item Sync' else ''
    out.append(ring+shape(n['type'],x,y,r)+f'<text x="{x}" y="{y+r+18}" font-size="12.5" text-anchor="middle" fill="#0f172a" paint-order="stroke" stroke="#ffffff" stroke-width="3">{n["label"]}</text>')
svg='<svg role="img" aria-label="Graph des Multi-App-Beispiels: 13 Objekte mit Symbol je Typ, in vier umrandeten Modulen, deren Tönung die Instabilität zeigt" viewBox="0 0 980 600" style="width: 100%; height: auto; display: block; font-family: system-ui, sans-serif"><defs><marker id="ah" orient="auto" markerWidth="6" markerHeight="6" refX="5" refY="3"><path d="M0 0L6 3L0 6Z" fill="context-stroke"/></marker></defs>'+''.join(out)+'</svg>'
def sym(t,label):
    return f'<span style="display: flex; align-items: center; gap: 10px; min-height: 32px; font-size: 14px"><svg aria-hidden="true" width="34" height="30" viewBox="-17 -15 34 30">{shape(t,0,0,9)}</svg>{label}</span>'
G=open('Graph.dc.html').read()
HEAD=G[:G.index('<div style="max-width: 1440px')].replace('BC Atlas Karte – 2D, Ebene Objekte','BC Atlas Karte – Gruppen, Kennzahlen, Symbole')
tb=re.search(r'<header.*?</header>\n<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px.*?</div>\n</div>',G,re.S).group(0).replace('BC Atlas Purchasing Example','Contoso · multi-app')
def seg(label,items,on):
    return f'<div class="seg" role="group" aria-label="{label}" style="clear: both">'+''.join(f'<button aria-pressed="{"true" if x==on else "false"}" style="min-height: 36px; padding: 6px 12px">{x}</button>' for x in items)+'</div>'
sel=lambda l,v:f'<p style="font-size: 13px; color: #64748b; margin: 10px 0 4px; clear: both">{l}</p><button class="tb" style="border: 1px solid rgba(15,23,42,.22); border-radius: 8px; width: 100%; text-align: left; min-height: 40px"><b>{v}</b> ⌄</button>'
line=lambda c,d,t:f'<span style="display: flex; align-items: center; gap: 10px; min-height: 28px; font-size: 14px"><span aria-hidden="true" style="display: inline-block; width: 34px; border-top: 3px {"dashed" if d else "solid"} {c}"></span>{t}</span>'
YES='{{ yes }}'; NOOP='{{ noop }}'
page=HEAD+f'''<div style="max-width: 1440px; margin: 0 auto; box-sizing: border-box; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #0f172a">
{tb}
<div style="padding: 20px 24px 32px; display: flex; flex-wrap: wrap; gap: 20px; align-items: flex-start">
<aside class="card" style="flex: 0 1 300px; padding: 16px 20px">
<h2 style="margin: 0 0 6px; font-size: 16px">Darstellung</h2>
<fieldset class="fs"><legend>Gruppieren nach</legend>{seg('Gruppieren nach',['Modul','App','Schicht','Typ','Zyklus','Berechnet','keine'],'Modul')}
<label class="ck"><input type="checkbox" checked="{YES}" onChange="{NOOP}"> Gruppen umranden<b class="new">neu</b></label><label class="ck"><input type="checkbox" checked="{YES}" onChange="{NOOP}"> Kennzahlen an der Gruppe<b class="new">neu</b></label></fieldset>
<fieldset class="fs"><legend>Kennzahlen zeigen als</legend>{sel('Größe des Knotens','Wird genutzt von')}{sel('Tönung der Gruppe','Instabilität')}{sel('Ring am Knoten','Befund')}{sel('Dicke der Linie','Anzahl der Stellen im Code')}</fieldset>
<fieldset class="fs"><legend>Objekttypen · Farbe und Symbol<b class="new">neu</b></legend>
<div style="clear: both">{sym('table','Table')}{sym('page','Page')}{sym('codeunit','Codeunit')}{sym('report','Report')}{sym('query','Query')}{sym('xmlport','XMLport')}{sym('enum','Enum')}{sym('interface','Interface')}{sym('permissionset','Permission Set')}{sym('guide','Guide')}</div></fieldset>
<fieldset class="fs"><legend>Beziehungen</legend><div style="clear: both">{line('#6B7280',1,'uses')}{line('#4C78A8',0,'calls')}{line('#0072B2',0,'reads')}{line('#D55E00',0,'writes')}{line('#009E73',0,'relates')}{line('#31783B',0,'source')}{line('#E69F00',0,'implements')}{line('#A21CAF',1,'subscribes')}{line('#7C3AED',0,'permits')}</div></fieldset>
<fieldset class="fs"><legend>Tönung · Instabilität</legend><div style="clear: both; display: flex; align-items: center; gap: 8px; font-size: 13px; color: #334155">0 stabil<span aria-hidden="true" style="flex: 1; height: 12px; border-radius: 6px; background: linear-gradient(90deg, #cce3fd, #84b9f3, #519ced)"></span>1 instabil</div></fieldset>
</aside>
<div style="flex: 999 1 640px; min-width: 0; display: flex; flex-direction: column; gap: 16px">
<section class="card" style="padding: 12px">{svg}</section>
<section class="card">
<p class="lbl">Gruppierungen · was jede zeigt</p>
<div style="overflow-x: auto; margin-top: 8px">
<table style="min-width: 760px">
<thead><tr><th>Gruppieren nach</th><th>Verfahren</th><th>Beantwortet</th><th>Stand</th></tr></thead>
<tbody>
<tr><td><b>Modul, App, Typ</b></td><td>Knoten einer Gruppe ziehen sich im Layout an</td><td>Wie ist es geschnitten?</td><td><span class="tag keep">gibt es</span> Umrandung und Kennzahl neu</td></tr>
<tr><td><b>Schicht</b></td><td>View, Logik, Daten nach Objekttyp</td><td>Halten die Schichten?</td><td><span class="tag keep">gibt es</span> als Diagramm; neu auch im Graphen</td></tr>
<tr><td><b>Zyklus</b></td><td>Stark zusammenhängende Komponenten (Tarjan), wie die Zyklen-Regel sie findet</td><td>Was lässt sich nur gemeinsam ändern?</td><td><span class="tag st">neu</span> als Gruppierung</td></tr>
<tr><td><b>Berechnet</b></td><td>Community-Erkennung (Louvain): Gruppen, die sich allein aus den Beziehungen ergeben</td><td>Passt der Schnitt der Module zum Code? Abweichungen sind falsch einsortierte Objekte.</td><td><span class="tag st">neu</span></td></tr>
</tbody>
</table>
</div>
</section>
<section class="card" style="border-style: dashed">
<p class="lbl">Kennzahlen auf dem Graphen · Vorschlag</p>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px 28px; margin-top: 10px">
<p><b>Vier Kanäle, je eine Kennzahl.</b> Größe des Knotens, Tönung der Gruppe, Ring am Knoten, Dicke der Linie. Jede Kennzahl aus dem Glossar lässt sich auf einen Kanal legen.</p>
<p><b>Farbe bleibt Identität.</b> Die Farbe von Knoten und Linie sagt immer, was es ist. Eine Kennzahl färbt nie den Knoten um, sondern tönt die Gruppe in einem Farbton von hell nach dunkel.</p>
<p><b>Symbol plus Farbe.</b> Jeder Objekttyp hat eine eigene Form. So bleibt der Typ auch in Graustufen, im Druck und bei Farbsehschwäche lesbar. Erweiterungen tragen die Form ihres Basistyps.</p>
<p><b>Einstellbar.</b> Formen, Farben und die Belegung der Kanäle stehen unter Einrichten, wie die Beziehungen.</p>
</div>
</section>
</div>
</div>
'''+G[G.index('</div>\n</x-dc>'):].replace('"height":1560','"height":1640')
open('KarteGruppen.dc.html','w').write(page)
c=json.load(open('canvas.json'))
c['boards']['KarteGruppen.dc.html']={"expand":"fill","x":8620,"y":838,"w":1440,"h":1640,"title":"Karte – Gruppen, Kennzahlen, Symbole"}
if 'KarteGruppen.dc.html' not in c['order']: c['order'].append('KarteGruppen.dc.html')
json.dump(c,open('canvas.json','w'),ensure_ascii=False,indent=2)
open('../../g.svg','w').write(svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="980" height="600" '))
