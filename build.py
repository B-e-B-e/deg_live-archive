import csv,json,re,hashlib,collections
from pathlib import Path
P=Path(__file__).parent
GROUPS={'dir en grey':'DIR EN GREY',"la:sadie's":"La:Sadie's",'sukekiyo':'sukekiyo','decays':'DECAYS','die':'DECAYS','seraph':'SERAPH','petit brabancon':'Petit Brabancon'}
def group(s):return GROUPS.get(s.lower().strip(),'その他')
def clean(s):return re.sub(r'<br\s*/?>',' ',s,flags=re.I).strip()
def loadmap(name):
 with (P/name).open(encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
tours={(x['artist'],x['original']):x['canonical'] for x in loadmap('tours.csv') if x['canonical']}
alias={(x['artist'],x['original']):(x['song'],x['version']) for x in loadmap('songs.csv') if x['song']}
events=[]; ids=collections.Counter(); songkeys=set(); tourkeys=set()
for r in loadmap('setlist.csv'):
 a=r['Artist']; title=clean(r['Title']); date=r['Date'][:10]; venue=r['Date'][10:].strip(); key='|'.join([a,r['Title'],r['Date']]); ids[key]+=1; eid=hashlib.sha256((key+'|'+str(ids[key])).encode()).hexdigest()[:20]
 ps=[]; p=None; section=0
 def new(name):
  g=group(name); tourkeys.add((g,title)); obj={'name':name or 'その他','group':g,'tour':tours.get((g,title),title),'lines':[],'unknown':False};ps.append(obj);return obj
 multi=not a or '/' in a
 for raw in r['Setlist'].split('|'):
  s=raw.strip()
  if multi and len(s)>1 and s.startswith('"') and s.endswith('"'):
   p=new(s[1:-1]);section=0;continue
  if p is None:p=new(a)
  if not s:section+=1;continue
  m=re.match(r'^(WE|TE|E)?(\d+|\?)\s*[.．、]?\s*(.+)$',s,re.I)
  if m and not s.startswith('SE'):
   prefix,num,name=m.groups(); sec={'E':1,'WE':2,'TE':3}.get((prefix or '').upper(),0); name=name.strip(); unknown=bool(re.search(r'不明|^\?+$',name)); p['unknown']|=unknown; songkeys.add((p['group'],name)) if not unknown else None; canon,ver=alias.get((p['group'],name),(name,''));p['lines'].append({'text':s,'song':None if unknown else canon,'version':ver,'section':sec,'number':num})
  else:
   p['lines'].append({'text':s,'song':None,'section':section});p['unknown']|=bool(re.search(r'不明|^\?+$',s))
 if not ps:ps=[new(a)]
 for p in ps:
  if not any(l.get('song') for l in p['lines']):p['unknown']=True
 events.append({'id':eid,'date':date,'venue':venue,'title':title,'performances':ps})
(P/'data.json').write_text(json.dumps(events,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
for filename,headers,keys in [('tour_candidates.csv',['artist','original','canonical'],tourkeys),('song_candidates.csv',['artist','original','song','version'],songkeys)]:
 with (P/filename).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(headers);w.writerows([list(k)+['']*(len(headers)-2) for k in sorted(keys)])
print(len(events),'events')
