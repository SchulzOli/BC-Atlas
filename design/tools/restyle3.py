# Stufe 3 auf alle Boards anwenden. Idempotent; nach jedem Generator erneut ausführen.
import re,glob,os
P='project/'
FONT='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;600;700&display=swap">'
MARK='/* stufe3 */'
OV=MARK+'''
body{background:#edf1f9}
x-dc,x-dc>div{font-family:"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
h1{letter-spacing:-.01em;font-weight:700 !important}
.card{border-radius:12px}
.seg{background:#e6ebf6}
.seg button[aria-pressed="true"]{background:#0b1b3a;color:#fff;box-shadow:none}
.btn.pri{background:#0b1b3a;border-color:#0b1b3a}
div:has(> .flbar){background-color:#edf1f9;background-image:radial-gradient(rgba(11,27,58,.14) 1px,transparent 1px);background-size:22px 22px}
.flbar{background:none !important;border-bottom:0 !important;padding-top:12px !important;padding-bottom:4px !important}
.flbar .seg,.flbar .cmpg,.flbar>.tb,.flbar>button,.flbar>.act{background:#fff;border:1px solid rgba(11,27,58,.12) !important;border-radius:12px !important;box-shadow:0 4px 16px rgba(11,27,58,.10)}
.flbar .seg{padding:4px}
.flbar>.act{background:#fff;color:#0b1b3a}
div:has(> .flbar) .card{box-shadow:0 4px 16px rgba(11,27,58,.08)}
'''
REP=[('#0f172a','#0b1b3a'),('#0F172A','#0b1b3a'),('#64748b','#5a6b8c'),('#475569','#4a5a7a'),('#334155','#33415f'),('#f4f6fb','#edf1f9'),('#eef1f7','#e6ebf6'),('rgba(15,23,42','rgba(11,27,58'),
("font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif","font-family: 'Hanken Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"),
('font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',"font-family: 'Hanken Grotesk', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"),
('border-radius: 6px; background: #2f6fe0; color: #ffffff; font-weight: 700','border-radius: 50%; background: #0b1b3a; color: #ffffff; font-weight: 700')]
n=0
for f in sorted(glob.glob(P+'*.dc.html')):
    b=os.path.basename(f)
    if b.startswith('Design') or b=='Dunkel.dc.html': continue
    s=open(f).read(); o=s
    for a,c in REP: s=s.replace(a,c)
    if FONT not in s: s=s.replace('<helmet>','<helmet>\n'+FONT,1)
    if MARK in s: s=re.sub(re.escape(MARK)+r'.*?(?=</style>)','',s,count=1,flags=re.S)
    s=s.replace('</style>',OV+'</style>',1)
    # Leisten unter der Kopfzeile schweben lassen
    def fl(m):
        t=m.group(0)
        return t if 'class="flbar"' in t else t.replace('<div style=','<div class="flbar" style=',1)
    s=re.sub(r'<div style="[^"]*background: #ffffff; border-bottom: 1px solid rgba\(11,27,58,\.12\)[^"]*">',fl,s)
    if s!=o: open(f,'w').write(s); n+=1
    print(b,s.count('class="flbar"'))
print('changed',n)

# ---- Karte zuerst, ein Vergleich-Schalter (idempotent)
MAPS=['Graph','Main','KarteDiagramm','Karte3D','KarteGruppen','Aenderungen','Inspector']
BTN='<button class="tb vgl" style="border: 1px solid rgba(11,27,58,.12); border-radius: 8px"><span style="color: #5a6b8c">Vergleich</span> <b>main</b> ⌄</button>'
BTN_ON='<button class="tb vgl" aria-pressed="true" style="border: 1px solid rgba(11,27,58,.12); border-radius: 8px"><span style="color: #5a6b8c">Vergleich</span> <b>main · 4 Änderungen</b> ⌄</button>'
MARK2='/* kartezuerst */'
OV2=MARK2+'''
.mapc{background:none !important;border:0 !important;box-shadow:none !important;padding:0 !important;position:relative}
.mapc img{mix-blend-mode:multiply;border-radius:12px}
.zoomp{position:absolute;right:8px;bottom:8px;display:inline-flex;gap:2px;background:#fff;border:1px solid rgba(11,27,58,.12);border-radius:12px;box-shadow:0 4px 16px rgba(11,27,58,.10);padding:4px;font-size:14px;color:#5a6b8c}
.zoomp span{padding:7px 10px}.zoomp b{color:#0b1b3a}
.vgl[aria-pressed="true"]{background:rgba(47,111,224,.12) !important;color:#1d4fb0}
'''
ZOOM='<div class="zoomp" role="group" aria-label="Zoom"><span>−</span><span><b>100 %</b></span><span>+</span><span>Einpassen</span></div>'
for f in sorted(glob.glob(P+'*.dc.html')):
    b=os.path.basename(f)
    if b.startswith('Design') or b=='Dunkel.dc.html': continue
    s=open(f).read(); o=s
    s=re.sub(r'<div class="cmpg"[^>]*>.*?</div>',lambda m: BTN_ON if 'aria-pressed="true"' in m.group(0) else BTN,s,flags=re.S)
    if b[:-8] in MAPS:
        if MARK2 in s: s=re.sub(re.escape(MARK2)+r'.*?(?=</style>)','',s,count=1,flags=re.S)
        s=s.replace('</style>',OV2+'</style>',1)
        if 'class="card mapc"' not in s:
            i=s.index('flex: 999 1 6'); j=s.index('<section class="card"',i)
            k=s.index('</section>',j)
            s=s[:j]+'<section class="card mapc"'+s[j+len('<section class="card"'):k]+ZOOM+s[k:]
    if s!=o: open(f,'w').write(s); print('map/vgl',b)
