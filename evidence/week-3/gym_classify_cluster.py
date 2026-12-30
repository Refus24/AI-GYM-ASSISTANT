import numpy as np, pandas as pd, json
from sklearn.tree import DecisionTreeClassifier, export_text
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import silhouette_score
rng=np.random.default_rng(42)

# ---------- 1. synthetic workout sessions ----------
N=3000
TARGET=8
exercise=rng.choice(['bench','squat','row','press'],N)
w=rng.choice(np.arange(20,120,2.5),N)
sets=[]
for i in range(N):
    p=rng.uniform(.35,.95)             # how strong the lifter is at this weight
    r=[min(10,max(3,int(round(rng.normal(3+p*6,1.0))))) for _ in range(3)]
    r=sorted(r,reverse=True)
    sets.append(r)
s=np.array(sets)
rir=np.clip(np.round(rng.normal(1.5+(s.mean(1)-6)*0.15,1.1)),0,4)   # reps in reserve (how many reps were left)
streak=rng.integers(1,6,N)           # sessions at same weight
# ground truth ("coach decision") for the simulation: ready to progress if all sets reached target
# AND effort was not maximal (RIR>=1), or stuck 3+ sessions with all sets at target; 8% label noise
all_target=(s.min(1)>=TARGET)
ready=(all_target&((rir>=2)|(streak>=3)))
flip=rng.random(N)<0.08
y=np.where(flip,~ready,ready).astype(int)
df=pd.DataFrame({'exercise':exercise,'weight':w,'set1':s[:,0],'set2':s[:,1],'set3':s[:,2],'min_reps':s.min(1),'mean_reps':s.mean(1),'rir':rir,'streak':streak,'increase':y})
df.to_csv('synthetic_sessions.csv',index=False)

X=df[['weight','set1','set2','set3','min_reps','mean_reps','rir','streak']]
Xtr,Xte,ytr,yte=train_test_split(X,df.increase,test_size=.3,random_state=1,stratify=df.increase)

# rule baseline: all sets at 8 reps -> increase
rule=(Xte.min_reps>=TARGET).astype(int)
tree=DecisionTreeClassifier(max_depth=3,random_state=1).fit(Xtr,ytr)
lr=LogisticRegression(max_iter=2000).fit(Xtr,ytr)
res={}
for name,pred in [('Rule baseline',rule),('Decision tree',tree.predict(Xte)),('Logistic regression',lr.predict(Xte))]:
    res[name]={'acc':round(accuracy_score(yte,pred)*100,1),'f1':round(f1_score(yte,pred)*100,1),'cm':confusion_matrix(yte,pred).tolist()}
print(json.dumps(res,indent=1))
print('class balance increase=',round(df.increase.mean()*100,1))
print(export_text(tree,feature_names=list(X.columns)))
imp=dict(zip(X.columns,np.round(tree.feature_importances_,3)));print(imp)

# ---------- 2. clustering lifters ----------
U=600
lvl=rng.choice([0,1,2],U,p=[.4,.4,.2])
sessions=np.clip(rng.normal([1.8,3.2,4.6][0],.6,U)*0+np.array([2,3.2,4.6])[lvl]+rng.normal(0,.5,U),1,7)
relload=np.clip(np.array([.45,.7,.95])[lvl]+rng.normal(0,.08,U),.2,1.2)   # weight / bodyweight on main lift
prog=np.clip(np.array([2.5,1.5,.6])[lvl]+rng.normal(0,.4,U),0,4)           # kg gained per month
consist=np.clip(np.array([.6,.8,.92])[lvl]+rng.normal(0,.07,U),.2,1)       # share of planned sessions done
users=pd.DataFrame({'sessions_week':sessions,'relative_load':relload,'monthly_progress_kg':prog,'consistency':consist})
Z=StandardScaler().fit_transform(users)
sil={k:round(silhouette_score(Z,KMeans(k,n_init=10,random_state=1).fit_predict(Z)),3) for k in range(2,7)}
print('silhouette',sil)
km=KMeans(3,n_init=10,random_state=1).fit(Z)
users['cluster']=km.labels_
prof=users.groupby('cluster').mean().round(2); prof['n']=users.cluster.value_counts().sort_index()
order=prof.sort_values('relative_load').index.tolist()
names={order[0]:'Starters',order[1]:'Building',order[2]:'Advanced'}
prof['name']=prof.index.map(names)
print(prof)
users['group']=users.cluster.map(names); users.to_csv('synthetic_users.csv',index=False)
json.dump({'res':res,'sil':sil,'prof':prof.reset_index().to_dict('records'),'imp':{k:float(v) for k,v in imp.items()}},open('results.json','w'),default=float)

# ---------- charts ----------
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
BG='#141A23'; LIME='#A3E635'; TX='#E6EDF3'; MU='#8B98A5'
plt.rcParams.update({'font.family':'DejaVu Sans','text.color':TX,'axes.labelcolor':MU,'xtick.color':MU,'ytick.color':MU})
fig,ax=plt.subplots(figsize=(5.2,3.6),facecolor=BG); ax.set_facecolor(BG)
cols={'Starters':'#60A5FA','Building':LIME,'Advanced':'#F59E0B'}
for g,d in users.groupby('group'): ax.scatter(d.sessions_week,d.relative_load,s=14,alpha=.75,c=cols[g],label=g,edgecolors='none')
ax.set_xlabel('Sessions per week'); ax.set_ylabel('Load relative to bodyweight')
for sp in ax.spines.values(): sp.set_color('#26303B')
ax.legend(frameon=False,labelcolor=TX,fontsize=9); plt.tight_layout(); plt.savefig('clusters.png',dpi=200,facecolor=BG)
