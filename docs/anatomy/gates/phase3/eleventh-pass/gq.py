import re,sys
t=open(sys.argv[1]).read()
pats=[r"Pectoralis minor[^.]{0,200}\.", r"Subclavius\)? is a[^.]{0,200}\.", r"beneath the (Trapezius|Glut\S* maximus|Pectoralis major|Latissimus)[^.]{0,120}",
r"covered by the (Trapezius|Glut\S* maximus|Pectoralis major|Latissimus)[^.]{0,120}", r"Levator scapul\S* \(Fig[^.]{0,200}\.", r"Piriformis is a[^.]{0,200}\.",
r"Serratus anterior \(Fig[^.]{0,200}\.", r"Supraspinatus \(Fig[^.]{0,200}\.", r"Teres major \(Fig[^.]{0,200}\.", r"axilla[^.]{0,40}bounded[^.]{0,300}\."]
for p in pats:
  for m in list(re.finditer(p,t))[:4]: print(p[:25],'|',t[max(0,m.start()-60):m.end()].replace('\n',' '),'\n')
