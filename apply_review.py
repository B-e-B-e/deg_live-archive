"""Apply reviewed CSVs, then run build.py. Blank canonical values mean no mapping."""
import csv,sys,subprocess
from pathlib import Path
P=Path(__file__).parent
pending=[]
for kind,fields in [('song',['artist','original','song','version']),('tour',['artist','original','canonical'])]:
 with (P/(kind+'_review.csv')).open(encoding='utf-8-sig',newline='') as f:
  reader=csv.DictReader(f);assert set(fields)<=set(reader.fieldnames or []),kind+' header missing';rows=list(reader)
 seen=set();out=[]
 for r in rows:
  key=(r['artist'],r['original']);assert key not in seen, f'Duplicate: {key}';seen.add(key)
  if r[fields[2]].strip():out.append({k:r[k] for k in fields})
 pending.append((kind,fields,out))
for kind,fields,out in pending:
 with (P/(kind+'s.csv')).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(out)
subprocess.run([sys.executable,str(P/'build.py')],check=True)
