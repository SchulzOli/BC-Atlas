import json
P='project/'
N=[(110,70,'p','Purchase Requests',8),(110,215,'p','Purchase Request Setup',3),(330,55,'c','Purchase Request Mgt.',5),(330,150,'c','Purchase Order Creation',3),(550,95,'t','Purchase Request',13),(550,225,'t','Purchase Request Setup',10),(330,255,'s','PR - APPROVE',1)]
E=[(0,2),(0,4),(2,4),(3,4),(2,3),(1,5),(2,5),(6,4)]
W,H=660,300
def ortho(a,b,hw):
    x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
    if x1==x2: return f'M{x1} {y1+18}V{y2-18}'
    xm=(x1+hw+x2-hw)/2; return f'M{x1+hw} {y1}H{xm}V{y2}H{x2-hw}'
def curve(a,b,hw):
    x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]
    if x1==x2: return f'M{x1} {y1+18}V{y2-18}'
    return f'M{x1+hw} {y1}C{x1+hw+50} {y1} {x2-hw-50} {y2} {x2-hw} {y2}'
def straight(a,b,hw=0):
    return f'M{N[a][0]} {N[a][1]}L{N[b][0]} {N[b][1]}'
def svg(inner,label): return f'<svg role="img" aria-label="{label}" viewBox="0 0 {W} {H}">{inner}</svg>'
def gG():
    s='<defs><pattern id="bpg" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,.13)"/></pattern></defs><rect width="660" height="300" fill="url(#bpg)"/>'
    s+=''.join(f'<path d="{ortho(a,b,80)}" fill="none" stroke="#fff" stroke-width="1.2"/>' for a,b in E)
    for i,(x,y,t,l,f) in enumerate(N):
        s+=f'<rect x="{x-80}" y="{y-18}" width="160" height="36" fill="#1d4f91" stroke="#fff" stroke-width="{2.4 if i==0 else 1.2}"/>'
        if i==0: s+=f'<rect x="{x-85}" y="{y-23}" width="170" height="46" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="4 3"/>'
        s+=f'<text x="{x}" y="{y+5}" text-anchor="middle" fill="#fff">{l}</text>'
    return svg(s,'Karte als Blaupause')
def gH():
    fill={'p':'#c9f2d0','c':'#ffe0a8','t':'#cfe3ff','s':'#e6e3ea'}
    s='<defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.2" fill="#c9ccd3"/></pattern></defs><rect width="660" height="300" fill="url(#dots)"/>'
    for k,(a,b) in enumerate(E):
        x1,y1,x2,y2=N[a][0],N[a][1],N[b][0],N[b][1]; mx,my=(x1+x2)/2,(y1+y2)/2+(10 if k%2 else -10)
        s+=f'<path d="M{x1} {y1}Q{mx} {my} {x2} {y2}" fill="none" stroke="#22252b" stroke-width="1.8" stroke-linecap="round"/>'
    for i,(x,y,t,l,f) in enumerate(N):
        r=(-2,1.5,1,-1.5,2,-1,1)[i]
        s+=f'<g transform="rotate({r} {x} {y})"><rect x="{x-82}" y="{y-19}" width="164" height="38" rx="9" fill="{fill[t]}" stroke="#22252b" stroke-width="{3.2 if i==0 else 2}"/><rect x="{x-80}" y="{y-17}" width="161" height="35" rx="8" fill="none" stroke="#22252b" stroke-width=".8" transform="rotate(.8 {x} {y})"/><text x="{x}" y="{y+6}" text-anchor="middle" fill="#22252b">{l}</text></g>'
    return svg(s,'Karte als Skizze')
def gI():
    col={'p':'#0a7d3b','c':'#b3541e','t':'#1f55c4','s':'#6b7280'}
    s=''.join(f'<path d="{straight(a,b)}" stroke="#c4c7cc" stroke-width="1"/>' for a,b in E)
    for i,(x,y,t,l,f) in enumerate(N):
        fs=12+f*1.1; w=len(l)*fs*.56+18
        s+=f'<rect x="{x-w/2}" y="{y-fs*.75}" width="{w}" height="{fs*1.5}" fill="#fff"/><circle cx="{x-w/2+5}" cy="{y}" r="4" fill="{col[t]}"/><text x="{x-w/2+14}" y="{y+fs*.35}" style="font-size:{fs}px;font-weight:{800 if f>=8 else 500}" fill="#0c0d0f">{l}</text>'
        if i==0: s+=f'<rect x="{x-w/2+14}" y="{y+fs*.62}" width="{w-18}" height="4" fill="#0c0d0f"/>'
    return svg(s,'Karte nur aus Schrift')
def gJ():
    col={'p':'#8fd694','c':'#f0b072','t':'#8ab8f5','s':'#b6bcc8'}; tag={'p':'pg','c':'cu','t':'tb','s':'ps'}
    s=''.join(f'<path d="{ortho(a,b,84)}" fill="none" stroke="#6c7686" stroke-width="1"/>' for a,b in E)
    for i,(x,y,t,l,f) in enumerate(N):
        s+=f'<rect x="{x-84}" y="{y-16}" width="168" height="32" fill="{"#2c3442" if i==0 else "#1b1f27"}" stroke="{col[t] if i==0 else "#6c7686"}" stroke-width="1"/><text x="{x-76}" y="{y+4}" fill="{col[t]}">{tag[t]}</text><text x="{x-54}" y="{y+4}" fill="#e6e9ef">{l[:19]}</text>'
    return svg(s,'Karte im Stil eines Terminals')
def gK():
    col={'p':'#1f9d57','c':'#e07a1f','t':'#2f6fe0','s':'#7a7f8c'}
    s=''.join(f'<path d="{curve(a,b,78)}" fill="none" stroke="{col[N[a][2]]}" stroke-width="5" opacity=".28" stroke-linecap="round"/>' for a,b in E)
    for i,(x,y,t,l,f) in enumerate(N):
        if i==0: s+=f'<rect x="{x-84}" y="{y-24}" width="168" height="48" rx="24" fill="none" stroke="{col[t]}" stroke-width="2.5" opacity=".5"/>'
        s+=f'<rect x="{x-78}" y="{y-18}" width="156" height="36" rx="18" fill="{col[t]}"/><text x="{x}" y="{y+5}" text-anchor="middle" fill="#fff" font-weight="600">{l}</text>'
    return svg(s,'Karte aus farbigen Flächen')
def gL():
    col={'p':'#75beff','c':'#ee9d28','t':'#b180d7','s':'#cccccc'}
    s=''.join(f'<path d="{curve(a,b,92)}" fill="none" stroke="#6b6b6b" stroke-width="1.2"/>' for a,b in E)
    for i,(x,y,t,l,f) in enumerate(N):
        s+=f'<rect x="{x-92}" y="{y-15}" width="184" height="30" rx="3" fill="{"#04395e" if i==0 else "#252526"}" stroke="{"#007fd4" if i==0 else "#454545"}"/><rect x="{x-84}" y="{y-6}" width="12" height="12" rx="2" fill="none" stroke="{col[t]}" stroke-width="1.6"/><text x="{x-66}" y="{y+4}" fill="#cccccc">{l}</text>'
    return svg(s,'Karte im Thema von VS Code')
CSS='''
.dz{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f172a}
.dz h1{margin:0 0 8px;font-size:32px;font-weight:650}.dz h2{margin:0;font-size:21px;font-weight:650}
.dz p{margin:0;font-size:15px;line-height:22px;color:#334155}
.g2{display:grid;grid-template-columns:repeat(auto-fit,minmax(560px,1fr));gap:32px 20px}
.opt{display:flex;flex-direction:column;gap:10px;min-width:0}
.t{border:1px solid rgba(15,23,42,.2);border-radius:10px;overflow:hidden;font-size:14px}
.t *{box-sizing:border-box}
.t .bar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding:9px 14px}
.t .bar b{font-weight:700}.t .bar .sp{flex:1 1 10px}
.t svg{display:block;width:100%;height:auto}.t svg text{font-size:13px}
.t .foot{display:flex;flex-wrap:wrap;gap:4px 16px;padding:9px 14px}
.tG{background:#1d4f91;color:#fff;font-family:"Architects Daughter","Comic Sans MS",cursive;border-color:#1d4f91}
.tG .bar{border-bottom:1px solid rgba(255,255,255,.5)}.tG .foot{border-top:1px solid rgba(255,255,255,.5)}
.tG .on{border:1px solid #fff;padding:1px 8px}.tG svg text{font-family:"Architects Daughter",cursive;font-size:13px}
.tH{background:#fff;color:#22252b;font-family:"Patrick Hand","Comic Sans MS",cursive;font-size:17px;border:2px solid #22252b;border-radius:14px 6px 16px 8px}
.tH .bar{border-bottom:2px solid #22252b}.tH .foot{border-top:2px solid #22252b}
.tH .on{background:#fff27a;padding:0 8px;border:2px solid #22252b;border-radius:10px 4px 9px 5px}.tH svg text{font-family:"Patrick Hand",cursive;font-size:16px}
.tI{background:#fff;color:#0c0d0f;font-family:"Bricolage Grotesque",system-ui,sans-serif;border-radius:0;border-color:#0c0d0f}
.tI .bar{border-bottom:1px solid #0c0d0f;font-size:15px}.tI .foot{border-top:1px solid #0c0d0f}
.tI .on{font-weight:800;box-shadow:inset 0 -3px 0 #0c0d0f}.tI .pn{font-weight:800;font-size:19px}.tI svg text{font-family:"Bricolage Grotesque",sans-serif}
.tJ{background:#1b1f27;color:#e6e9ef;font-family:"JetBrains Mono",ui-monospace,Menlo,monospace;font-size:13px;border-radius:4px;border-color:#1b1f27}
.tJ .bar{border-bottom:1px solid #3a4352}.tJ .foot{border-top:1px solid #3a4352;color:#b6bcc8}
.tJ .on{background:#e6e9ef;color:#1b1f27;padding:0 6px}.tJ .d{color:#8fd694}.tJ svg text{font-family:"JetBrains Mono",monospace;font-size:11.5px}
.tK{background:#eef0f7;color:#1b1d29;font-family:"Figtree",system-ui,sans-serif;border:0;border-radius:22px;padding:10px;display:flex;flex-direction:column;gap:8px}
.tK .bar,.tK .foot{background:#fff;border-radius:16px;box-shadow:0 2px 10px rgba(40,50,90,.10)}
.tK .on{background:#1b1d29;color:#fff;border-radius:999px;padding:3px 12px;font-weight:600}.tK svg text{font-family:"Figtree",sans-serif}
.tL{background:#1e1e1e;color:#cccccc;font-family:"Segoe UI","Noto Sans",system-ui,sans-serif;font-size:13px;border-radius:0;border-color:#1e1e1e}
.tL .bar{background:#252526;border-bottom:1px solid #1e1e1e;padding:0 0 0 0;gap:0}
.tL .tab{padding:8px 14px;background:#2d2d2d;color:#969696}.tL .tab.on{background:#1e1e1e;color:#fff;box-shadow:inset 0 1px 0 #007fd4}
.tL .bar2{display:flex;flex-wrap:wrap;gap:6px 14px;padding:7px 14px;border-bottom:1px solid #2d2d2d}.tL .bar2 .on{color:#fff;box-shadow:inset 0 -1px 0 #007fd4}
.tL .foot{background:#007acc;color:#fff;padding:4px 14px;font-size:12px}.tL svg text{font-family:"Segoe UI","Noto Sans",sans-serif;font-size:12.5px}
'''
def bar(extra=''):
    return f'<div class="bar"><b class="pn">BC Atlas</b><span>Start</span><span class="on">Karte</span><span>Einrichten</span><span class="sp"></span><span>Objekte</span><span>Layered</span><span class="on">2D</span><span>Liste</span></div>'
FOOT='<span><b>Purchase Requests</b></span><span>Application Interface, Page 50210</span><span>genutzt von 8</span><span>nutzt 5</span><span>1 Hinweis</span>'
def tile(k,g):
    if k=='J': top='<div class="bar"><span><span class="d">$</span> bca view --level objects --viewpoint layered</span><span class="sp"></span><span class="on">2D</span><span>diagram</span><span>3d</span><span>list</span></div>'
    elif k=='L': top='<div class="bar"><span class="tab">PurchaseRequestMgt.al</span><span class="tab on">BC Atlas: Karte</span></div><div class="bar2"><span>Start</span><span class="on">Karte</span><span>Einrichten</span><span style="flex: 1 1 10px"></span><span>Objekte</span><span>Layered</span><span class="on">2D</span><span>Liste</span></div>'
    else: top=bar()
    return f'<div class="t t{k}">{top}<div>{g}</div><div class="foot">{FOOT}</div></div>'
O=[('G','Blaupause','Weiß auf Blau, Raster, Schrift wie von Hand auf einem Bauplan. Architektur wörtlich genommen.',gG),
('H','Skizze','Wie am Whiteboard gezeichnet: Handschrift, Marker, leicht schiefe Kästen. Lädt zum Diskutieren ein, wirkt nicht fertig.',gH),
('I','Nur Schrift','Keine Kästen. Der Name ist der Knoten, seine Größe zeigt, wie viel daran hängt. Schwarz auf Weiß, ein Farbpunkt je AL-Typ.',gI),
('J','Terminal','Alles in Monospace, die Bedienung liest sich wie der CLI-Befehl. CLI, Extension und Karte sehen gleich aus.',gJ),
('K','Farbflächen','Bunt und weich: gefüllte Kapseln in der Farbe des AL-Typs, breite durchscheinende Linien, schwebende Leisten.',gK),
('L','Folgt VS Code','Kein eigenes Aussehen. Die Karte übernimmt Farben, Schrift und Reiter des Editors und ist darin ein Tab wie jeder andere.',gL)]
tiles=''.join(f'<section class="opt"><h2>{k} · {n}</h2>{tile(k,g())}<p>{d}</p></section>' for k,n,d,g in O)
body=f'''<div class="dz" style="max-width: 1440px; margin: 0 auto; padding: 32px; box-sizing: border-box; display: flex; flex-direction: column; gap: 28px">
<div><h1>Sechs Richtungen, weit auseinander</h1><p style="max-width: 900px">Diese Runde soll eingrenzen. Die sechs liegen absichtlich weit auseinander: hell und dunkel, streng und locker, bunt und farblos, eigenes Gesicht und gar keins. Jede zeigt nur Leiste, Karte und Auswahl. Es hilft schon, wenn eine davon in die richtige Gegend zeigt oder zwei sich mischen lassen.</p></div>
<div class="g2">{tiles}</div>
</div>'''
html=f'''<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>BC Atlas – Designrichtungen 3</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Architects+Daughter&family=Bricolage+Grotesque:wght@500;800&family=Figtree:wght@400;600&family=JetBrains+Mono:wght@400;600&family=Noto+Sans:wght@400;600&family=Patrick+Hand&display=swap">
<style>{CSS}</style>
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1440,"height":1750}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''
open(P+'Design3.dc.html','w').write(html)
c=json.load(open(P+'canvas.json'))
c['boards']['Design2.dc.html']['title']='Design – Runde 2, verworfen'
c['boards']['Design3.dc.html']={"expand":"fill","x":3220,"y":9300,"w":1440,"h":1750,"title":"Design – Runde 3"}
if 'Design3.dc.html' not in c['order']: c['order'].append('Design3.dc.html')
json.dump(c,open(P+'canvas.json','w'),ensure_ascii=False,indent=2)
