"""Generate the four-page project report. Run beside results.json."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit
from pathlib import Path
import json,io,math
from fontTools.ttLib import TTFont as Woff
for key,font in [('b','SpaceGrotesk_700Bold'),('r','DMSans_400Regular'),('m','DMMono_400Regular')]:
    f=Woff('fonts/'+font+'.woff');f.flavor=None
    buf=io.BytesIO();f.save(buf);buf.seek(0)
    pdfmetrics.registerFont(TTFont(key,buf))
c=Canvas('SketchAhead_Report.pdf',pagesize=(600,810))
c.setTitle('SketchAhead | When does a drawing become recognisable?')
c.setAuthor('Priyansh Yadav')
R=json.loads(Path('results.json').read_text())
d=json.loads(Path('examples.json').read_text())[11]['d']
navy='#0B1730';blue='#2056D8';muted='#425471';paper='#F0F5FF';teal='#007B76'
def tx(x,y,s,z=12,f='r',color=navy):
    c.setFillColor(HexColor(color));c.setFont(f,z);c.drawString(x,810-y,s)
    assert x+pdfmetrics.stringWidth(s,f,z)<599,(x,s)
def rect(x,y,w,h,col,r=9):
    c.setFillColor(HexColor(col));c.roundRect(x,810-y-h,w,h,r,fill=1,stroke=0)
def para(y,t,x=42,w=514,z=11.8):
    for line in simpleSplit(t,'r',z,w):
        tx(x,y,line,z,'r',muted);y+=z*1.4
    return y
def heading(n,title,sub):
    tx(42,41,'SketchAhead',16,'b',blue);tx(388,40,'MACHINE LEARNING   /   0'+str(n),9,'m',muted)
    rect(42,58,516,1,'#CDDAF3',0);tx(42,102,title,28,'b');para(129,sub)
    rect(42,756,516,1,'#CDDAF3',0);tx(42,779,'PRIYANSH YADAV    /    SKETCHAHEAD',9,'m',muted);tx(510,779,str(n)+' / 4',10,'m',blue)
def sketch(strokes,x,y,scale,f=1,highlight=False):
    c.setLineWidth(3.8*scale);c.setLineCap(1);c.setLineJoin(1)
    left=f*sum(math.dist(a,b) for s in strokes for a,b in zip(s,s[1:]))
    for j,s in enumerate(strokes):
        p=c.beginPath();p.moveTo(x+s[0][0]*scale,810-y-s[0][1]*scale)
        c.setStrokeColor(HexColor('#DA4620' if highlight and not j else navy))
        for a,b in zip(s,s[1:]):
            h=math.dist(a,b)
            if h>left:
                b=[u+(v-u)*left/h for u,v in zip(a,b)];left=0
            else:left-=h
            p.lineTo(x+b[0]*scale,810-y-b[1]*scale)
            if left<=0:break
        c.drawPath(p)
        if left<=0:break
def link(x,y,txt,url):
    tx(x,y,txt,10,'b',blue);c.linkURL(url,(x,805-y,x+pdfmetrics.stringWidth(txt,'b',10),824-y),relative=0)
heading(1,'When does a sketch become clear?','SketchAhead turns a classification experiment into a drawing game. One person draws a secret object. The other players race a machine learning model to recognise it.')
rect(42,182,516,208,paper)
for i,(name,score) in enumerate([('Fish','61.6%'),('Cat','45.6%'),('Cat','79.4%'),('Cat','93.4%')]):
    x=58+127*i;tx(x,208,str(25*(i+1))+'% INK',10,'m',blue)
    sketch(d,x+5,224,.435,(i+1)/4);tx(x,365,name,16,'b');tx(x+41,364,score,10,'m',muted)
para(414,'One held-out cat sketch. The labels are gradient boosting’s top guesses. Percentages show each winning class score. A model can change its mind as new ink appears.',z=10.8)
tx(42,483,'What the experiment found',20,'b')
para(510,'Gradient boosting had the highest average validation macro F1 across four stages of drawing. On the 240 held-out drawings, it correctly classified 192 finished sketches. Bagging performed best at the first test checkpoint.')
rect(42,583,516,74,navy)
for i,(n,s) in enumerate([('1,600','drawings'),('8','objects'),('3','models'),('80.0%','full test accuracy')]):
    tx(60+125*i,619,n,22,'b','#FFFFFF');tx(60+125*i,639,s,10,'r','#BDCEEA')
para(687,'The eight prompts are bicycle, cat, fish, flower, house, sun, tree and umbrella. The model always picks one of them, even for an unfamiliar drawing. The scores describe this small experiment and may differ for new players.')
c.showPage()
heading(2,'Three ways to read the same lines','Each model receives 58 measurements of the visible sketch. The examples below refer to the full cat drawing on page 1.')
def block(y,number,name,body,example):
    rect(42,y,40,40,paper);tx(52,y+26,number,15,'m',blue);tx(96,y+18,name,18,'b')
    bottom=para(y+42,body,96,455,11.3)
    para(bottom+5,example,96,455,10.7)
block(177,'01','Decision tree  /  follow one path','A tree asks a sequence of yes-or-no questions and ends at a leaf. The class with the largest share of training examples in that leaf wins. We limited the tree to depth 9 and required at least 6 training rows per leaf.','The first question asks whether the middle column contains at most 40.1% of the ink. It contains 37.3%, so the sketch goes left. After nine questions, the model chooses cat.')
block(337,'02','Bagging  /  average 31 opinions','Each tree learns from a different sample of rows drawn with replacement. The trees learn independently. We used 31 trees with maximum depth 13 and at least 3 rows per leaf. The classifier averages their eight class scores.','28 trees rank cat first. Two prefer flower and one prefers sun. Averaging all score vectors gives cat 86.4%. A simple vote count would give a different number.')
block(494,'03','Gradient boosting  /  refine the guess','Each new training round targets remaining errors using the gradient of classification loss. At prediction time, the model adds the learned corrections to raw scores, then normalises them across classes. We used 45 rounds, 8 depth-3 trees per round, a minimum leaf size of 5 and a learning rate of 0.12.','The cat score starts at 12.5% because classes are balanced. It reaches 20.8% after round one and 93.4% at the end. Later rounds can also lower a score.')
rect(42,670,516,65,paper)
para(691,'Inspect it yourself. Open How it works and use the arrows to follow the actual tree path, select a member of the bagged ensemble or inspect a boosting round. The three views use the same visible strokes.',56,487,10.8)
c.showPage()
heading(3,'A fair comparison','Each class contributes 200 drawings. A stratified split with seed 42 assigns 140 per class to training, 30 to validation and 30 to the final test. We split original drawings before generating the four views to keep related examples together.')
tx(42,207,'Selection and evaluation',19,'b')
para(231,'Macro F1 gives each class equal weight. It balances how often a guess is correct with how often that class is found. We chose the highest mean validation macro F1 across the four ink checkpoints, then inspected the test set.')
def table(y,head,rows,cols):
    rect(42,y,516,30,navy,4)
    for j,h in enumerate(head):tx(cols[j],y+19,h,9.3,'m','#FFFFFF')
    for i,row in enumerate(rows):
        yy=y+30+i*32;rect(42,yy,516,31,paper if i!=2 else '#D5E7FF',3)
        for j,s in enumerate(row):tx(cols[j],yy+20,s,10.4,'m' if j else 'b',blue if i==2 else navy)
names={'tree':'Decision tree','bag':'Bagging','boost':'Gradient boosting'}
table(290,['Model','Valid. F1','Test F1','Full correct','Accuracy'],[[n,'%.3f'%R['validation'][k]['mean'],'%.3f'%R['test'][k]['mean'],f"{round(R['test'][k]['accuracy'][3]*240)} / 240",'%.1f%%'%(100*R['test'][k]['accuracy'][3])] for k,n in names.items()],[54,204,296,370,478])
tx(42,440,'F1 averages all four stages. Correct counts and accuracy use complete test drawings.',10,'r',muted)
tx(42,478,'Test macro F1 by visible ink',18,'b')
table(494,['Model','25%','50%','75%','100%'],[[n]+['%.3f'%a for a in R['test'][k]['f1']] for k,n in names.items()],[54,216,302,388,473])
tx(42,654,'Why boosting won',17,'b',teal)
para(679,'It led the validation comparison by 0.018 over bagging and scored 11 more correct answers on full test drawings. Bagging led at 25% ink on the test set, with 122 correct versus 117 for boosting. The game prioritises performance across all stages. A game scored only on first guesses could justify a different choice.',z=11.3)
c.showPage()
heading(4,'Which stroke gave it away?','The lab removes one stroke at a time and repeats inference. It highlights the removal that most reduces the original winner’s score. The drawing below is the same example used on the first page.')
rect(42,180,516,167,paper)
sketch(d,83,194,.53,highlight=True);sketch(d[1:],280,194,.53)
tx(204,266,'Cat',16,'b');tx(204,288,'93.4%',12,'m',blue);tx(409,266,'Sun',16,'b');tx(409,288,'53.7%',12,'m',blue)
para(369,'Removing the orange outline lowers the cat score to 17.8%. The remaining whiskers resemble rays. The edit also changes the bounding box, so this measures sensitivity to the entire edit. It cannot establish why a human recognises a cat.',z=11.3)
tx(42,450,'Data and limitations',18,'b')
para(474,'Pen-down path length defines the four checkpoints. For each one we measure only the visible prefix, including shape, direction, stroke lengths, approximate loops and ink in a 6 × 6 grid. No future coordinates, label or original recognition flag enters the model. The simplified source paths already reflect whole-drawing preprocessing.',z=11.2)
para(552,'The largest full-sketch error for boosting was confusing trees with flowers, affecting 8 of 30 trees. This is one split of a small public subset. We could not ensure different artists across sets. Live touch input, artist skill and network delay can change game outcomes. Offline accuracy does not predict how often the AI beats a player.',z=11.2)
tx(42,639,'Sources and reproducibility',17,'b')
para(660,'Adapted from Google’s Quick, Draw! dataset under CC BY 4.0. We selected eight files, retained IDs and coordinate pairs, and generated partial paths. The repository includes the data, split IDs, training script and full confusion matrices.',z=10.7)
link(42,730,'Original dataset','https://github.com/googlecreativelab/quickdraw-dataset')
link(157,730,'Source subset','https://github.com/dhanoosh2410/FYP-25-S3-11_Picteractive_SourceCode/tree/726abaf834838c6b0807f29688e09f6e36409e96/server/data/sketches/train')
link(266,730,'CC BY 4.0','https://creativecommons.org/licenses/by/4.0/')
link(352,730,'scikit-learn','https://scikit-learn.org/stable/modules/ensemble.html')
link(445,730,'Project repository','https://github.com/priyansh-codeit/SketchAhead')
c.showPage();c.save()
