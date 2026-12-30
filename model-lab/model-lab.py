# CricketDream IPL model lab, 30 December 2026. Can a machine-learning model call IPL matches, and how likely is 14-0?
# python3 model-lab.py matches.csv results.json   (needs numpy and scikit-learn; about 20 seconds)
# matches.csv comes from features.mjs. Source: Cricsheet, ODC-BY 1.0. Research only, not match predictions.
import csv, json, sys, warnings
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import log_loss
warnings.filterwarnings('ignore')
R=list(csv.DictReader(open(sys.argv[1]))); f=lambda k:np.array([float(r[k]) for r in R])
Y=f('a_won'); S=np.array([int(r['season']) for r in R]); d=lambda k:f(k+'_a')-f(k+'_b'); rng=np.random.default_rng(14)
out={}
# 1. forecasting: train only on earlier seasons, test on 2012-2026. Each match is shown both ways round so side order means nothing
X=np.c_[d('pre_bat'),d('pre_bowl'),d('elo'),2*f('toss_a')-1]
def both(x,y): return np.r_[x,-x],np.r_[y,1-y]
M={'Simple formula (logistic regression)':lambda:LogisticRegression(C=1.0),
 'Random forest':lambda:RandomForestClassifier(400,min_samples_leaf=15,random_state=14,n_jobs=4),
 'Boosted trees':lambda:GradientBoostingClassifier(n_estimators=80,max_depth=2,learning_rate=.05,subsample=.7,random_state=14),
 'Small neural network':lambda:MLPClassifier((8,),alpha=3,max_iter=1500,random_state=14)}
test=S>=2012; P={k:np.zeros(len(Y)) for k in M}
for y in range(2012,2027):
    tr,te=S<y,S==y; sc=StandardScaler(with_mean=False).fit(X[tr]); a,b=both(sc.transform(X[tr]),Y[tr]); t=sc.transform(X[te])
    for k,m in M.items():
        c=m().fit(a,b); P[k][te]=(c.predict_proba(t)[:,1]+1-c.predict_proba(-t)[:,1])/2
yt=Y[test]; n=len(yt)
def acc(p): return float(np.mean((p>.5)==yt))
boot=rng.integers(0,n,(4000,n))
def row(p):
    h=((p>.5)==yt).astype(float); b=h[boot].mean(1); return dict(acc=round(100*h.mean(),1),lo=round(100*np.quantile(b,.025),1),hi=round(100*np.quantile(b,.975),1),right=int(h.sum()),logloss=round(log_loss(yt,np.clip(p,.01,.99)),4))
F={k:row(p[test]) for k,p in P.items()}
F['Back the toss winner']=row(np.where(f('toss_a')[test]==1,.501,.499)); F['Back the team with the better running score']=row(np.where(d('elo')[test]==0,.501,1/(1+10**(-d('elo')[test]/400))))
out['forecast']=dict(matches=n,first=2012,models=F,coin_logloss=round(np.log(2),4))
best=P['Simple formula (logistic regression)'][test]; conf=np.maximum(best,1-best); hit=(best>.5)==yt
out['confidence']=[dict(lo=a,hi=b,n=int(((conf>=a)&(conf<b)).sum()),said=round(float(conf[(conf>=a)&(conf<b)].mean()*100),1),right=round(float(hit[(conf>=a)&(conf<b)].mean()*100),1)) for a,b in [(.5,.55),(.55,.6),(.6,1)] if ((conf>=a)&(conf<b)).any()]
out['max_conf']=round(float(conf.max()*100),1)
# 2. how much strength explains, season held out, match left out of its own rating
def loso(Z):
    p=np.zeros(len(Y))
    for y in np.unique(S):
        a,b=both(Z[S!=y],Y[S!=y]); p[S==y]=LogisticRegression(C=1e6).fit(a,b).predict_proba(Z[S==y])[:,1]
    return p
sd=lambda v:v/v.std()
for k,Z in {'rating':np.c_[d('rate')],'bat+bowl':np.c_[d('bat'),d('bowl')]}.items():
    p=loso(Z); out['explain '+k]=dict(acc=round(100*np.mean((p>.5)==Y),1),logloss=round(log_loss(Y,p),4))
Z=np.c_[sd(d('bat')),sd(d('bowl'))]; co=lambda i:LogisticRegression(C=1e6).fit(*both(Z[i],Y[i])).coef_[0]
c=co(np.arange(len(Y))); B=np.array([co(rng.integers(0,len(Y),len(Y))) for _ in range(1000)])
out['learned']=dict(bat=round(c[0],3),bowl=round(c[1],3),bowl_bigger=round(float((B[:,1]>B[:,0]).mean()),3),diff=[round(float(q),3) for q in np.quantile(B[:,1]-B[:,0],[.025,.975])],per_point=[round(float(v),4) for v in LogisticRegression(C=1e6).fit(*both(np.c_[d('bat'),d('bowl')],Y)).coef_[0]],sd=[round(float(d('bat').std()),1),round(float(d('bowl').std()),1)])
# 3. replay: rating gap + a hidden quality for each team-season the rating misses (sd s), s picked by marginal likelihood (Laplace)
keys=sorted({(r['season'],r[t]) for r in R for t in('team_a','team_b')}); ix={k:i for i,k in enumerate(keys)}
A=np.array([ix[r['season'],r['team_a']] for r in R]);Bx=np.array([ix[r['season'],r['team_b']] for r in R]); K=len(keys); G=d('rate')/10
D=np.zeros((len(Y),K+1)); D[:,0]=G; D[np.arange(len(Y)),A+1]=1; D[np.arange(len(Y)),Bx+1]=-1
def lap(s):
    pr=np.r_[1/4,np.full(K,1/s**2)]; w=np.zeros(K+1)
    for _ in range(50):
        p=1/(1+np.exp(-D@w)); g=D.T@(Y-p)-pr*w; H=(D.T*(p*(1-p)))@D+np.diag(pr); st=np.linalg.solve(H,g); w+=st
        if abs(st).max()<1e-8:break
    e=D@w; ll=float(np.sum(Y*e-np.logaddexp(0,e))-.5*np.sum(pr*w*w)+.5*np.sum(np.log(pr))-.5*np.linalg.slogdet(H)[1]); return ll,w,H
grid=[.02,.05,.1,.15,.2,.25,.3,.35,.4,.5,.6,.7,.8]; L=[lap(s) for s in grid]; ll=np.array([l[0] for l in L]); W=np.exp(ll-ll.max()); W/=W.sum()
out['hidden']=dict(best=grid[int(ll.argmax())],weights={str(g):round(float(w),3) for g,w in zip(grid,W)},slope=round(float(L[int(ll.argmax())][1][0]),3))
N=int(sys.argv[3]) if len(sys.argv)>3 else 40000
dr=[]
for (l,w,H),c in zip(L,rng.multinomial(N,W)):
    if c: dr.append(w[:,None]+np.linalg.solve(np.linalg.cholesky(H).T,rng.standard_normal((K+1,c))))
dr=np.concatenate(dr,1).astype('f4'); 
perf=[];sea={k:[] for k in keys}
for i,(a,b) in enumerate(zip(A,Bx)): sea[keys[a]].append((i,1)); sea[keys[b]].append((i,-1))
P1=1/(1+np.exp(-(D.astype('f4')@dr)))   # match x draw
allp=0
for k in keys:
    q=np.array([P1[i] if s==1 else 1-P1[i] for i,s in sea[k]]); g=np.exp(np.log(q).mean(0)); p14=g**14
    perf.append((float(p14.mean()),k[0],k[1],float(q.mean()),len(q)))
out['perfect']=[dict(season=y,team=t,win_pct=round(100*q,1),pct14=round(100*p,3),one_in=int(round(1/p)),games=n) for p,y,t,q,n in sorted(perf,reverse=True)[:10]]
per={}
for p,y,t,q,n in perf: per[y]=per.get(y,0)+p
tot=sum(per.values()); out['per_season']=dict(mean_pct=round(100*tot/len(per),2),expected19=round(tot,3),seasons_per_unbeaten=round(1/(tot/len(per)),1),avg_team_one_in=int(round(1/np.mean([z[0] for z in perf]))))
# does the replay look like the real IPL? spread and best record, simulated against actual
sel=rng.integers(0,dr.shape[1],2000); sim=(rng.random((len(Y),2000))<P1[:,sel]); wins=np.zeros((K,2000)); np.add.at(wins,A,sim); np.add.at(wins,Bx,~sim)
g=np.array([len(sea[k]) for k in keys]); real=np.zeros(K); np.add.at(real,A,Y); np.add.at(real,Bx,1-Y)
q=lambda v:[round(float(z),2) for z in np.quantile(v,[.025,.5,.975])]
out['check']=dict(real_most=int(real.max()),sim_most=q(wins.max(0)),real_sd=round(float((real/g).std()),3),sim_sd=q((wins/g[:,None]).std(0)),real_11plus=int((real>=11).sum()),sim_11plus=q((wins>=11).sum(0)))
# 4. is the "no better than a coin" result real? a) the rating when it has already seen the match b) a planted edge c) a coin-toss IPL
seen=loso(np.c_[f('seen_a')-f('seen_b')]); out['explain rating that saw the match']=dict(acc=round(100*np.mean((seen>.5)==Y),1))
z=X[:,:3]/X[:,:3].std(0); fake=(rng.random(len(Y))<1/(1+np.exp(-.6*z[:,0]))).astype(float); hit=[]
for y in range(2012,2027): hit+=list(LogisticRegression().fit(*both(z[S<y],fake[S<y])).predict(z[S==y])==fake[S==y])
out['planted edge']=dict(best_possible=round(100*np.mean((z[test,0]>0)==fake[test]),1),model=round(100*np.mean(hit),1))
c=(rng.random((len(Y),5000))<.5); w=np.zeros((K,5000)); np.add.at(w,A,c); np.add.at(w,Bx,~c)
out['coin league']=dict(teams_11plus=q((w>=11).sum(0)),sd=q((w/g[:,None]).std(0)),real_11plus=int((real>=11).sum()),real_sd=round(float((real/g).std()),3))
print(json.dumps(out,indent=1)); json.dump(out,open(sys.argv[2],'w'),indent=1)
