from render import *
tot=0
for i,x in X.items():
    Ps,seq=timeline(x);tot+=len(Ps)
    Q=[]
    for p in Ps: G,H=solve(p);Q.append(H[[BI[b] for b in('wrist.L','wrist.R','lowerarm01.L','lowerarm01.R','lowerleg01.L','lowerleg01.R','foot.L','foot.R','head')]])
    Q=np.array(Q)[seq+[seq[0]]];d=np.linalg.norm(np.diff(Q,axis=0),axis=2);m_=d.max(1)
    acc=np.abs(np.diff(m_)).max()
    if m_.max()>.16 or acc>.07: print('JUMP',i,round(m_.max(),2),'acc',round(acc,2),'kde',int(d.max(1).argmax()),len(seq))
print('SNIMKU',tot)
