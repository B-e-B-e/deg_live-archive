"""Generate reviewable mappings. Never overwrites existing mappings."""
import csv,re,unicodedata,collections
from pathlib import Path
P=Path(__file__).parent
def read(n):
 with (P/n).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def norm(s):return unicodedata.normalize('NFKC',s).casefold().strip()
def write(n,fields,rows):
 with (P/n).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
for kind in ('song','tour'):
 rows=read(kind+'_candidates.csv'); fields=list(rows[0]); target='song' if kind=='song' else 'canonical'; existing={(r['artist'],r['original']):r for r in read(kind+'s.csv')}; groups=collections.defaultdict(list)
 for r in rows:
  s=r['original']; base=re.sub(r'\s*※初披露\s*$','',s) if kind=='song' else s
  groups[r['artist'],norm(base)].append(base)
 out=[]
 for r in rows:
  a,s=r['artist'],r['original']; base=re.sub(r'\s*※初披露\s*$','',s) if kind=='song' else s
  choices=groups[a,norm(base)]; canonical=collections.Counter(choices).most_common(1)[0][0]; ver=''; reason='表記・初披露注記' if kind=='song' else '表記揺れ'
  if kind=='song':
   m=re.fullmatch(r'(.+?)\s*(?:\((\d{4}|Acoustic Ver\.|Symphonic Ver\.|ライブアレンジ)\)|(-UNPLUGGED-))',base,re.I)
   if m and (a,norm(m[1])) in groups:
    canonical=collections.Counter(groups[a,norm(m[1])]).most_common(1)[0][0];ver=m[2] or m[3];reason='別バージョン候補'
  else:
   b=re.sub(r'^OVERSEAS\s*\([^)]*\)\s*','',s,flags=re.I);b=re.sub(r'\s+-[｢「]a knot[｣」]\s*(?:& ONLINE\s*)?only-\s*$','',b,flags=re.I)
   if b!=s and (a,norm(b)) in groups:canonical=collections.Counter(groups[a,norm(b)]).most_common(1)[0][0];reason='副題・海外区分候補'
  if (a,s) in existing: r.update(existing[a,s]);reason='登録済み'
  elif canonical!=s or ver:r[target]=canonical; r.update({'version':ver} if kind=='song' else {})
  else:reason=''
  out.append(dict(r,reason=reason))
 write(kind+'_review.csv',fields+['reason'],out)
 print(kind,len(out),sum(bool(r[target]) for r in out))
