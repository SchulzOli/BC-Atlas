import json
src=open('gen_design4.py').read()
ns={}; exec(src.split("def opt(title")[0],ns)
mock,CSS=ns['mock'],ns['CSS']
P='project/'
X='''
.dkp{--bg:#0e1730;--canvas:#0a1226;--panel:#152040;--ink:#eaf0ff;--mute:#9aa9cc;--line:rgba(154,169,204,.22);--acc:#7fb0ff;--sel:rgba(127,176,255,.18);
background:var(--canvas);color:var(--ink);font-family:'Hanken Grotesk',system-ui,sans-serif;border-radius:12px;padding:20px;display:flex;flex-direction:column;gap:16px;font-size:14px}
.dkp .cd{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:18px}
.dkp h3{margin:0 0 10px;font-size:13px;font-weight:600;color:var(--mute)}
.dkp table{width:100%;border-collapse:collapse}
.dkp th{text-align:left;font-size:12px;font-weight:600;color:var(--mute);padding:8px 10px;border-bottom:1px solid var(--line)}
.dkp td{padding:9px 10px;border-top:1px solid var(--line);color:var(--ink);font-size:14px}
.dkp td small{color:var(--mute);margin-left:8px}.dkp .n{text-align:right;font-variant-numeric:tabular-nums}
.dkp tr.on td{background:var(--sel)}.dkp tr.gr td{background:#101a36;font-weight:650}
.dkp .tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}
.dkp .rw{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-top:1px solid var(--line);color:var(--mute)}.dkp .rw b{color:var(--ink)}
.dkp .pl{display:inline-block;border-radius:999px;padding:1px 9px;font-size:12px;font-weight:600}
.dkp .ok{background:rgba(111,207,151,.16);color:#8fe0b0}.dkp .wa{background:rgba(255,194,122,.16);color:#ffc27a}.dkp .er{background:rgba(255,138,128,.16);color:#ff9d94}.dkp .in{background:rgba(127,176,255,.16);color:#a9c9ff}
.dkp code{background:#0e1730;color:var(--ink);border-radius:4px;padding:1px 5px;font-size:13px}
.pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.pair div{border-radius:10px;padding:10px 12px;font-size:13px;border:1px solid rgba(11,27,58,.15)}
'''
lst='''<div class="cd"><h3>Liste</h3><table><thead><tr><th>Element · AL-Typ</th><th class="n">Wird genutzt von</th><th class="n">Nutzt</th><th>Sichtbarkeit</th><th class="n">Guides</th></tr></thead><tbody>
<tr class="gr"><td colspan="5">BCA.Example.Purchasing</td></tr>
<tr><td><b>Purchase Request</b><small>Data Object · Table 50200</small></td><td class="n">13</td><td class="n">1</td><td>public</td><td class="n">–</td></tr>
<tr class="on"><td><b>Purchase Requests</b><small>Application Interface · Page 50210</small></td><td class="n">8</td><td class="n">5</td><td>public</td><td class="n">4</td></tr>
<tr><td><b>Purchase Request Mgt.</b><small>Application Component · Codeunit 50220</small></td><td class="n">5</td><td class="n">7</td><td>public</td><td class="n">–</td></tr></tbody></table></div>'''
tiles='''<div class="tiles">
<div class="cd"><h3>Zustand</h3><div class="rw"><span>Stabilität</span><span class="pl ok">in Ordnung</span></div><div class="rw"><span>Sicherheit</span><span class="pl ok">in Ordnung</span></div><div class="rw"><span>Qualität</span><span class="pl wa">1 Lücke</span></div></div>
<div class="cd"><h3>Was jetzt zu tun ist</h3><span class="pl wa">Warnung</span><p style="color: var(--ink); margin: 8px 0">Seite 50213 Request Approval Entries wird in keinem Guide gezeigt.</p><code>src/PurchaseRequestPages.al:137</code></div>
<div class="cd"><h3>Dokumentation aus Tests</h3><div class="rw"><span>UI-Tests dokumentiert</span><b>5 von 5</b></div><div class="rw"><span>Seiten mit Guide</span><b>2 von 3</b></div></div>
<div class="cd"><h3>Befunde</h3><div class="rw"><span class="pl er">Fehler</span><b>0</b></div><div class="rw"><span class="pl wa">Warnung</span><b>1</b></div><div class="rw"><span class="pl in">Hinweis</span><b>7</b></div></div></div>'''
def pr(name,l,d,ink_l='#0b1b3a',ink_d='#eaf0ff'): return f'<div style="background: {l}; color: {ink_l}"><b>{name}</b><br>{l}</div><div style="background: {d}; color: {ink_d}; border-color: transparent"><b>{name}</b><br>{d}</div>'
pairs='<div class="pair">'+pr('Zeichenfläche','#edf1f9','#0a1226')+pr('Fläche','#ffffff','#152040')+pr('Text','#0b1b3a','#eaf0ff','#ffffff','#0a1226')+pr('Nebentext','#5a6b8c','#9aa9cc','#ffffff','#0a1226')+pr('Auswahl','#2f6fe0','#7fb0ff','#ffffff','#0a1226')+pr('Warnung','#92400e','#ffc27a','#ffffff','#0a1226')+'</div>'
body=f'''<div class="dz" style="max-width: 1440px; margin: 0 auto; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 24px">
<div><h1>Dunkel</h1><p style="max-width: 900px">Dieselbe Oberfläche mit eigenen Werten. Die Regeln bleiben: Tinte für Text und Knöpfe, eine Farbe für Auswahl, Farbe und Symbol je AL-Typ. Im Dunkeln sind die Farben der Elemente und Linien aufgehellt, damit sie auf dem tiefen Blau lesbar bleiben. BC Atlas folgt dem Thema von VS Code oder des Browsers; eine eigene Einstellung gibt es nicht.</p></div>
{mock(3,True)}
<div class="dkp">{tiles}{lst}</div>
<section style="background: #fff; border: 1px solid rgba(11,27,58,.12); border-radius: 12px; padding: 20px; display: flex; flex-direction: column; gap: 12px"><h2>Werte hell und dunkel</h2>{pairs}<p>Hell steht links, dunkel rechts. Jedes Paar hält den Kontrast für Text ein; Befunde tragen immer ein Wort und nie nur Farbe. Die exportierte Datei bringt beide Fassungen mit.</p></section>
</div>'''
html=f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – Dunkel</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700&display=swap">
<style>{CSS}{X}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":1650}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open(P+'Dunkel.dc.html','w').write(html)
c=json.load(open(P+'canvas.json'))
for k in ['Design.dc.html','Design2.dc.html','Design3.dc.html']:
    c['boards'].pop(k,None)
    if k in c.get('order',[]): c['order'].remove(k)
c['boards']['Design4.dc.html'].update({"x":180,"title":"Design – vom alten Stand zur gewählten Stufe 3"})
c['boards']['Dunkel.dc.html']={"expand":"fill","x":1700,"y":9300,"w":1440,"h":1650,"title":"Design – Dunkel"}
if 'Dunkel.dc.html' not in c['order']: c['order'].append('Dunkel.dc.html')
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
