# Ekstrak Standard Kandungan & Standard Pembelajaran daripada PDF DSKP KSSM (menengah).
# Guna: pdftotext -layout DSKP.pdf dskp.txt && python3 scripts/extract_dskp.py dskp.txt output.json
# Hasil JSON boleh diimport melalui Panel Admin > Penjana RPH, DSKP & Model.
import re,json,sys
txt=open(sys.argv[1]).read()
skillnames={'1':'Mendengar & Bertutur','2':'Membaca','3':'Menulis','4':'Seni Bahasa','5':'Tatabahasa'}
SPRE=re.compile(r'(?<![\d.])(\d\.\d+\.\d+) ')
out={}
for pg in txt.split('\f'):
    if 'STANDARD KANDUNGAN' not in pg or 'STANDARD PEMBELAJARAN' not in pg: continue
    m=re.search(r'KSSM BAHASA MELAYU TINGKATAN (\d)\s*\n',pg)
    if not m: continue
    d=out.setdefault(m.group(1),{})
    lines=pg.split('\n')
    cols=[SPRE.search(l,25).start() for l in lines if SPRE.search(l,25)]
    if not cols: continue
    split=min(cols)
    curSK=curSP=None
    for l in lines:
        L=l[:split].strip(); R=l[split:].strip()
        if 'KSSM' in l or 'STANDARD' in l or re.fullmatch(r'\d*',l.strip()) or re.match(r'^\d\.0 ',L): continue
        mk=re.match(r'^(\d\.\d+) (.*)',L)
        if mk:
            curSK=mk.group(1); d.setdefault(curSK,{'sk':'','sp':{}}); d[curSK]['sk']=mk.group(2)
        elif L and curSK and L!='Murid boleh:':
            d[curSK]['sk']+=' '+L
        if R=='Murid boleh:': continue
        mp=re.match(r'^(\d\.\d+\.\d+) (.*)',R)
        if mp:
            curSP=mp.group(1); skk=curSP.rsplit('.',1)[0]
            d.setdefault(skk,{'sk':'','sp':{}})['sp'][curSP]=mp.group(2)
        elif R and curSP:
            d[curSP.rsplit('.',1)[0]]['sp'][curSP]+=' '+R
res=[]
for t,d in sorted(out.items()):
    for k,v in d.items():
        res.append({'ting':int(t),'skill':skillnames[k[0]],'kod':k,'sk':re.sub(r'\s+',' ',v['sk']).strip(),'sp':[{'kod':a,'teks':re.sub(r'\s+',' ',b).strip()} for a,b in v['sp'].items()]})
json.dump(res,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
for r in res: print(r['ting'],r['kod'],len(r['sp']),'|',r['sk'][:80])
