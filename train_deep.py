"""GPU training for Quick Draw prefixes. Run after download_quickdraw.py --all."""
import argparse, json, hashlib, random
from pathlib import Path
import numpy as np
import torch
from torch import nn
from torch.utils.data import Dataset, DataLoader

N=128
def encode(drawing, fraction):
    points=[(x,y,int(i==0)) for stroke in drawing for i,(x,y) in enumerate(stroke)]
    points=np.asarray(points[:max(1,int(len(points)*fraction))],dtype=np.float32)
    xy=points[:,:2]
    xy-=xy.min(axis=0)
    xy/=max(float(xy.max()),1)
    idx=np.linspace(0,len(points)-1,min(N,len(points))).astype(int)
    out=np.zeros((N,4),np.float32)
    out[:len(idx),:3]=points[idx]
    out[:len(idx),3]=1
    return out

class Sketches(Dataset):
    def __init__(self, root, cats, split, fraction=None):
        self.rows=[]; self.root=root; self.cats=cats; self.fraction=fraction
        for label,cat in enumerate(cats):
            with (root/(cat+'.jsonl')).open('rb') as f:
                while True:
                    offset=f.tell(); line=f.readline()
                    if not line: break
                    key=json.loads(line)[0]
                    bucket=int(hashlib.sha256(str(key).encode()).hexdigest()[:8],16)%100
                    if (0 if bucket<80 else 1 if bucket<90 else 2)==split:
                        self.rows.append((label,offset))
    def __len__(self): return len(self.rows)
    def __getitem__(self,i):
        label,offset=self.rows[i]
        with (self.root/(self.cats[label]+'.jsonl')).open('rb') as f:
            f.seek(offset); _,drawing=json.loads(f.readline())
        fraction=self.fraction if self.fraction is not None else random.choice([.25,.5,.75,1.])
        return torch.from_numpy(encode(drawing,fraction)),label

class Model(nn.Module):
    def __init__(self,n):
        super().__init__()
        self.conv=nn.Sequential(nn.Conv1d(4,64,5,padding=2),nn.GELU(),nn.Conv1d(64,96,3,padding=1),nn.GELU())
        self.pos=nn.Parameter(torch.zeros(1,N,96))
        self.encoder=nn.TransformerEncoder(nn.TransformerEncoderLayer(96,4,192,batch_first=True,dropout=.1),2,enable_nested_tensor=False)
        self.head=nn.Linear(96,n)
    def forward(self,x):
        mask=x[:,:,3]>0
        h=self.conv(x.transpose(1,2)).transpose(1,2)+self.pos
        h=self.encoder(h,src_key_padding_mask=~mask)
        return self.head((h*mask.unsqueeze(-1)).sum(1)/mask.sum(1,keepdim=True).clamp(min=1))

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--data',type=Path,default=Path('quickdraw_data'))
    p.add_argument('--epochs',type=int,default=20)
    p.add_argument('--batch',type=int,default=256)
    p.add_argument('--out',type=Path,default=Path('deep_artifacts'))
    a=p.parse_args()
    torch.manual_seed(42); random.seed(42); np.random.seed(42)
    cats=sorted(x.stem for x in a.data.glob('*.jsonl'))
    assert len(cats)>=5
    a.out.mkdir(exist_ok=True,parents=True)
    device='cuda' if torch.cuda.is_available() else 'cpu'
    model=Model(len(cats)).to(device)
    opt=torch.optim.AdamW(model.parameters(),lr=.0005)
    train=Sketches(a.data,cats,0)
    val=Sketches(a.data,cats,1,1.)
    def evaluate(ds):
        model.eval(); total=one=five=0
        with torch.no_grad():
            for x,y in DataLoader(ds,batch_size=a.batch,num_workers=2):
                y=y.to(device); pred=model(x.to(device)).topk(5).indices
                one+=(pred[:,0]==y).sum().item()
                five+=(pred==y[:,None]).any(1).sum().item(); total+=len(y)
        return dict(count=total,top1=one/total,top5=five/total)
    best=-1
    for epoch in range(a.epochs):
        model.train()
        for x,y in DataLoader(train,batch_size=a.batch,shuffle=True,num_workers=4):
            opt.zero_grad(); loss=nn.functional.cross_entropy(model(x.to(device)),y.to(device)); loss.backward(); opt.step()
        metrics=evaluate(val); print(epoch,metrics,flush=True)
        if metrics['top1']>best:
            best=metrics['top1']; torch.save(model.state_dict(),a.out/'best.pt')
    model.load_state_dict(torch.load(a.out/'best.pt',map_location=device,weights_only=True))
    results={str(f):evaluate(Sketches(a.data,cats,2,f)) for f in [.25,.5,.75,1.]}
    (a.out/'metrics.json').write_text(json.dumps(results,indent=2))
    (a.out/'labels.json').write_text(json.dumps(cats))
    model.cpu().eval()
    dummy=torch.zeros(1,N,4); dummy[:,:,3]=1
    torch.onnx.export(model,dummy,str(a.out/'model.onnx'),input_names=['strokes'],output_names=['logits'],opset_version=17,dynamo=False)
if __name__=='__main__': main()
