"""Run from the project directory with Node.js on PATH."""
import json, subprocess, pathlib, hashlib, argparse
import numpy as np
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import BaggingClassifier,GradientBoostingClassifier
from sklearn.metrics import f1_score,accuracy_score,confusion_matrix
from sklearn.model_selection import train_test_split
def dump(file,obj):
    pathlib.Path(file).write_text(json.dumps(obj,separators=(',',':')))
def run(sketches,*args):
    return np.array(json.loads(subprocess.check_output(['node','matrix.js',*args],input=json.dumps(sketches).encode())))
def export(m,reg=False):
    t=m.tree_
    out=[]
    for i,f in enumerate(t.feature):
        if f>=0:out.append([int(f),t.threshold[i],int(t.children_left[i]),int(t.children_right[i])])
        elif reg:out.append([float(t.value[i].flat[0])])
        else:
            v=t.value[i,0]
            out.append([(v/v.sum()).tolist()])
    return out
parser=argparse.ArgumentParser()
parser.add_argument('--data', type=pathlib.Path, default=pathlib.Path('quickdraw_data'))
args=parser.parse_args()
files=sorted(args.data.glob('*.jsonl'))
if not files: parser.error('No drawings found; run download_quickdraw.py first')
if len(files)!=8: parser.error('Legacy game supports eight classes; all-class training needs a new model')
cats=[p.stem for p in files]
rows=[(i,*json.loads(s)) for i,p in enumerate(files) for s in p.read_text().splitlines()]
y=np.array([r[0] for r in rows]); D=[r[2] for r in rows]
assert len(rows)==len(set(str(r[1]) for r in rows))==len(set(map(str,D)))
train,rest=train_test_split(np.arange(len(rows)),test_size=.3,stratify=y,random_state=42)
val,test=train_test_split(rest,test_size=.5,stratify=y[rest],random_state=42)
splits=dict(train=train,validation=val,test=test)
dump('splits.json',{k:[str(rows[j][1]) for j in v] for k,v in splits.items()})
X=np.concatenate([run(D[i:i+512]) for i in range(0,len(D),512)]).reshape(len(D),4,-1)
print(X.shape,flush=True)
models={'tree':DecisionTreeClassifier(max_depth=9,min_samples_leaf=6,random_state=42),
        'bag':BaggingClassifier(estimator=DecisionTreeClassifier(max_depth=13,min_samples_leaf=3),n_estimators=31,random_state=42,n_jobs=1),
        'boost':GradientBoostingClassifier(n_estimators=45,max_depth=3,min_samples_leaf=5,learning_rate=.12,random_state=42)}
for key,m in models.items():
    m.fit(X[train].reshape(-1,X.shape[-1]),y[train].repeat(4))
    print(key,flush=True)
def stats(m,idx):
    pred=m.predict(X[idx].reshape(-1,X.shape[-1])).reshape(-1,4)
    f=[float(f1_score(y[idx],v,average='macro')) for v in pred.T]
    return dict(f1=f,mean=sum(f)/4,accuracy=[float(accuracy_score(y[idx],v)) for v in pred.T],matrix=confusion_matrix(y[idx],pred[:,-1]).tolist())
validation={k:stats(m,val) for k,m in models.items()}
winner=max(models,key=lambda k:validation[k]['mean'])
print('selected',winner)
results=dict(cats=cats,counts={k:len(v) for k,v in splits.items()},winner=winner,validation=validation,test={k:stats(m,test) for k,m in models.items()})
for k in models:print(k,validation[k]['mean'],results['test'][k])
boost=models['boost']
assert all(np.array_equal(ix,np.arange(X.shape[-1])) for ix in models['bag'].estimators_features_)
dump('models.json',dict(tree=export(models['tree']),bag=[export(m) for m in models['bag'].estimators_],boost=[[export(t,True) for t in stage] for stage in boost.estimators_],base=np.log(boost.init_.class_prior_).tolist(),rate=boost.learning_rate))
js=np.concatenate([run(D[i:i+512],'models.json') for i in range(0,len(D),512)])
errors={}
for i,(k,m) in enumerate(models.items()):
    ref=m.predict_proba(X.reshape(-1,X.shape[-1]))
    errors[k]=float(np.max(np.abs(ref-js[:,i,:])))
    assert errors[k]<1e-8,errors
print('max errors',errors)
results['errors']=errors
dump('results.json',results)
items=[]
for k in ['test','train']:
    for c in range(len(cats)):
        for j in [i for i in splits[k] if y[i]==c][:8]:
            items.append(dict(split=k,label=c,id=str(rows[j][1]),d=D[j]))
dump('examples.json',items)
