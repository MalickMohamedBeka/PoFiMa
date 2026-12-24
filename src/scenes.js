// Trois scènes calculées par la carte graphique : mer, dunes, café. Aucune image ni vidéo à télécharger.
const COMMUN = `#version 300 es
precision highp float;
uniform vec2 R, C; uniform float T, A, S; out vec4 sortie;
float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float br(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*br(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}
vec3 fin(vec3 c,vec2 u){c*=1.-.32*dot(u,u);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));return c+(hs(gl_FragCoord.xy+fract(T))-.5)/160.;}
`;
const MER = COMMUN + `
uniform vec4 V[24]; // une vague par ligne : direction, fréquence, phase (calculée en double précision côté JavaScript)
uniform vec2 H;     // phases des deux longues houles
vec3 so;
vec3 ciel(vec3 d,float net){
  float h=max(d.y,0.),k=max(dot(d,so),0.);
  vec3 c=mix(vec3(1.05,.42,.16),vec3(.36,.16,.30),smoothstep(0.,.22,h));c=mix(c,vec3(.045,.055,.17),smoothstep(.12,.75,h));
  c+=vec3(1.1,.42,.12)*pow(k,9.)*.55+vec3(1.3,.62,.25)*pow(k,90.)*.8;
  if(net>.5&&d.y>.004){vec2 q=d.xz/(d.y+.09)*.62+vec2(T*.010,2.);q+=.42*vec2(br(q*.8+vec2(T*.017,3.)),br(q*.9+vec2(8.,-T*.013)))-.21; // les nuages dérivent et changent de forme
    float n=smoothstep(.46,.86,fb(q+vec2(0.,T*.0035),5)),l=smoothstep(.3,.9,fb(q+so.xz*.12+vec2(0.,T*.0035),4));
    vec3 nu=mix(vec3(1.35,.55,.28),vec3(.22,.11,.20),clamp(l*1.1-.1+h*.9,0.,1.));c=mix(c,nu,n*.72*smoothstep(.0,.1,d.y));}
  c+=vec3(5.,3.1,1.5)*smoothstep(.99915,.99945,dot(d,so));
  return c;}
float vague(vec2 p,int n){float a=1.,s=0.,m=0.,g=.10*sin(dot(p,vec2(.10,.27))+H.x)+.06*sin(dot(p,vec2(-.31,.29))+H.y);
  for(int i=0;i<n;i++){vec4 v=V[i];float x=dot(v.xy,p)*v.z+v.w,w=exp(sin(x)-1.);p-=v.xy*w*cos(x)*a*.3;s+=w*a;m+=a;a*=.81;}return s/m+g;}
float aile(vec2 q,float b){q.x=abs(q.x);float y=b*q.x*(1.7-q.x)-.12*q.x;return max(abs(q.y-y)-.075*(1.-q.x*.8),q.x-1.);}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y,u=(gl_FragCoord.xy/R-.5);float hy=C.y;
  so=normalize(vec3(C.x,.115,1.45));vec3 o=vec3(0.,2.1,0.),d=normalize(vec3(p.x,p.y-hy,1.45)),c;
  if(d.y>=-.0015){c=ciel(d,1.);
    // Quelques oiseaux au loin, un passage de temps en temps
    float k=floor(T/140.),e=fract(T/140.)*2.76-.2,se=hs(vec2(k,5.))<.5?-1.:1.;vec2 v=vec2(C.x+se*(e-.5)*1.1,hy+.33+.07*hs(vec2(k,8.))+.03*sin(e*4.));
    if(abs(p.x-v.x)<.12&&abs(p.y-v.y)<.06)for(int i=0;i<5;i++){float f=float(i),j=hs(vec2(f,k));vec2 b=v+vec2(-se*.021*abs(f-1.6)+.010*sin(T*.21+f*2.),.011*(f-2.)+.005*sin(T*.29+f*1.7))*vec2(1.6,1.);float ta=.0062+.0018*j;
      float vol=smoothstep(-.2,.6,sin(T*.43+f*1.9+j*5.)),ba=.30+.42*vol*sin(T*(4.6+j)+f*2.3),l=aile((p-b)/ta,ba)*ta;c=mix(c,c*vec3(.34,.27,.36),.8*smoothstep(1.2,-.4,l*R.y)*smoothstep(-.2,-.02,u.x+(R.x<R.y?.6:0.))*smoothstep(0.,.12,e)*smoothstep(1.,.88,e));}
  }else{
    float a=(o.y-1.1)/-d.y,b=(o.y+.16)/-d.y,t=a,ta=a,ha=1.,hb=1.;b=min(b,a+60.);
    for(int i=0;i<26;i++){t=mix(a,b,float(i)/25.);vec3 q=o+d*t;hb=q.y-vague(q.xz*.55,9)*.95;if(hb<0.)break;ta=t;ha=hb;}
    if(hb<0.)t=mix(ta,t,ha/(ha-hb+1e-4)); // point exact entre deux pas : plus de marches sur les crêtes
    vec2 q=(o+d*t).xz;float e=.012+.0016*t,h=vague(q*.55,24),hx=vague((q+vec2(e,0.))*.55,24),hz=vague((q+vec2(0.,e))*.55,24);
    vec3 n=normalize(vec3((h-hx)*.95,e,(h-hz)*.95));n=normalize(mix(n,vec3(0,1,0),.86*min(1.,sqrt(t*.011))));
    float F=.02+.98*pow(1.-max(dot(n,-d),0.),5.);vec3 r=reflect(d,n);r.y=abs(r.y);
    vec3 fond=vec3(.012,.03,.055)+vec3(.05,.07,.075)*h*h+vec3(.5,.18,.06)*pow(max(dot(d,so),0.),5.)*h*.16;
    c=mix(fond,ciel(r,0.),F);c+=vec3(3.,1.6,.7)*pow(max(dot(r,so),0.),420.)*1.6;
    // Scintillement : de petits éclats qui s'allument et s'éteignent dans la traînée du soleil
    vec2 g=vec2(p.x*88.,(p.y+h*.035)*210.);float ec=br(g+vec2(T*.42,-T*.61))*br(g*1.37+vec2(-T*.53,T*.37));
    c+=vec3(2.4,1.45,.7)*smoothstep(.26,.85,ec)*pow(max(dot(r,so),0.),84.)*smoothstep(0.,.06,hy-p.y);
    c=mix(c,ciel(normalize(vec3(d.x,.004,d.z)),0.)*.92,smoothstep(40.,420.,t));
  }
  // Anneau de souffle autour du soleil
  vec2 z=p-vec2(C.x,hy+.115);float ra=mix(.115,.255,S),l=length(z);ra*=R.x<R.y?.62:1.;float an=smoothstep(.0055,.0,abs(l-ra));c+=smoothstep(40.,43.,T)*(vec3(1.,.72,.45)*(an*.85+.20*exp(-abs(l-ra)*26.))*(p.y>hy?1.:.35)+vec3(.6,.28,.12)*smoothstep(ra,0.,l)*.22);
  sortie=vec4(fin(c*.74,u),1.);}
`;
const DUNES = COMMUN + `
float du(vec2 p){
  vec2 q=p*.052+vec2(3.1,1.7);q+=.55*vec2(br(q*1.1),br(q*1.1+9.));
  float a=q.x*1.05+q.y*.55,s=fract(a+.35*br(q*.9+4.)),k=s<.72?s/.72:(1.-s)/.28;k=k*k*(3.-2.*k)*.35+k*.65;
  float h=k*6.2*(.45+.8*br(q*.7+2.));h+=1.5*fb(p*.035,3);return h;}
float dl(vec2 p,float t){return t<70.?.022*sin(p.x*7.5+p.y*3.2+5.*br(p*.8))*smoothstep(70.,4.,t):0.;}
vec3 so;
vec3 ciel(vec3 d){float h=max(d.y,0.),k=max(dot(d,so),0.);vec3 c=mix(vec3(1.05,.60,.32),vec3(.42,.48,.64),smoothstep(0.,.20,h));c=mix(c,vec3(.13,.24,.47),smoothstep(.12,.72,h));
  c+=vec3(1.1,.55,.2)*pow(k,7.)*.45+vec3(1.4,.9,.5)*pow(k,120.)*.8+vec3(6.,4.2,2.4)*smoothstep(.9992,.9996,dot(d,so));
  if(d.y>.01){vec2 q=d.xz/(d.y+.16);c=mix(c,vec3(1.25,.82,.62),.42*smoothstep(.52,.92,fb(q*vec2(.35,1.3)+vec2(T*.004,0.),5))*smoothstep(.01,.12,d.y));}return c;}
float crete(vec2 p){vec2 q=p*.052+vec2(3.1,1.7);q+=.55*vec2(br(q*1.1),br(q*1.1+9.));float s=fract(q.x*1.05+q.y*.55+.35*br(q*.9+4.));return smoothstep(.40,.70,s)*smoothstep(.86,.74,s);}
// Sable porté par le vent : deux nappes de vitesses différentes, étirées dans le sens du vent, qui se font et se défont
float sable(vec2 p){vec2 w=vec2(dot(p,vec2(.886,.464)),dot(p,vec2(-.464,.886)));w.y+=.5*br(vec2(w.x*.22-T*.21,w.y*.5));
  return smoothstep(.22,.62,br(vec2(w.x*.42-T*.62,w.y*4.6))*br(vec2(w.x*.23-T*.24,w.y*1.7+T*.05))*1.5)*(.55+.45*br(vec2(T*.13,w.y*.06)));}
vec3 sol(vec3 o,vec3 d,float t){
  vec3 q=o+d*t;float e=.02+.0022*t,b=du(q.xz)+dl(q.xz,t);vec3 n=normalize(vec3(du(q.xz-vec2(e,0.))+dl(q.xz-vec2(e,0.),t)-b,e,du(q.xz-vec2(0.,e))+dl(q.xz-vec2(0.,e),t)-b)); // pente prise côté vent : pas de liseré noir sur les crêtes
  float om=1.,x=.35;for(int i=0;i<22;i++){vec3 w=q+so*x;if(w.y>9.1)break;float g=w.y-du(w.xz);om=min(om,7.*g/x+.12);x+=max(.25,g*.8);if(om<.02||x>45.)break;}om=clamp(om,0.,1.);
  float nu=smoothstep(.40,.66,br(q.xz*.021+vec2(-T*.024,T*.006))*.72+.28*br(q.xz*.055+vec2(-T*.047,4.))); // ombre des nuages
  float L=max(dot(n,so),0.)*om*(1.-.46*nu),g=fb(q.xz*9.,3);vec3 s=mix(vec3(.66,.36,.17),vec3(.80,.50,.27),.5*g+.5*br(q.xz*.12));
  vec3 l=vec3(3.1,1.75,.85)*(1.+.05*sin(T*.071)+.03*sin(T*.113+1.))*L+vec3(.30,.30,.38)*(.55+.45*n.y)+vec3(.34,.18,.09)*max(-n.x*.4+.35,0.),c=s*l;
  c+=vec3(1.6,.9,.45)*pow(max(dot(reflect(d,n),so),0.),14.)*om*.10;
  if(t<90.)c+=vec3(1.,.70,.42)*.17*sable(q.xz)*(.12+.88*crete(q.xz))*smoothstep(90.,14.,t)*smoothstep(3.,22.,t)*om;
  return mix(c,ciel(normalize(vec3(d.x,.012,d.z)))*.86,1.-exp(-t*.0050));}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y,u=gl_FragCoord.xy/R-.5;
  so=normalize(vec3(-1.25,mix(.50,.20,A),.42));vec3 o=vec3(0.,0.,T*.05);o.y=du(o.xz)+4.6;
  float y=p.y-C.y-.05,ch=(y+.045)*17.;y+=.0034*exp(-ch*ch)*(br(vec2(p.x*13.+T*.10,y*70.-T*.85))+br(vec2(p.x*29.-T*.16,y*46.-T*1.27))-1.); // air chaud près de l'horizon
  vec3 d=normalize(vec3(p.x,y,1.35)),c;float t=.6,h=9.,hp=9.,tp=.6,tc=0.,cv=0.,px=.75/R.y,vm=9.,tv=0.;bool ok=false;
  for(int i=0;i<110;i++){vec3 q=o+d*t;h=q.y-du(q.xz);if(h<.0004*t){ok=true;if(h<0.)t=mix(tp,t,hp/(hp-h));break;}
    if(h>hp&&tp>2.){if(hp<vm){vm=hp;tv=tp;}float k=1.-(hp/tp-.0004)/px;if(k>cv){cv=k;tc=tp;}} // le rayon frôle une crête : bord adouci, sable soulevé
    hp=h;tp=t;t+=h*.42+.0035*t;if(t>330.||(q.y>9.1&&d.y>0.))break;}
  c=ciel(d);if(ok)c=mix(sol(o,d,t),c,smoothstep(150.,310.,t));
  if(cv>0.)c=mix(c,mix(sol(o,d,tc*.985),ciel(d),smoothstep(150.,310.,tc)),min(cv,1.));
  if(vm<1.2&&tv<120.){vec2 q=(o+d*tv).xz;c=mix(c,vec3(.98,.68,.40),.50*exp(-vm*3.6)*smoothstep(.30,.80,br(q*.55-vec2(.886,.464)*T*.40)*.6+.4*br(q*1.3+vec2(vm*2.-T*.75,-T*.3)))*crete(q)*smoothstep(120.,20.,tv));}
  sortie=vec4(fin(c*.66,u),1.);}
`;
const CAFE = COMMUN + `
float cy(vec3 p,float r,float h,float a){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r-a,h-a);return min(max(d.x,d.y),0.)+length(max(d,0.))-a;}
float niv(){return mix(.86,.34,A);}
float tasse(vec3 p){
  float k=.80+.20*smoothstep(-.05,1.,p.y),e=cy(p-vec3(0,.52,0),.62*k,.50,.05),i=cy(p-vec3(0,.66,0),.555*k,.56,.12),c=max(e,-i);
  vec3 q=p-vec3(.60*k,.52,.0);q.x*=.86;float an=length(vec2(length(q.xy)-.235,q.z*.75))-.048;an=max(an,-(length(p.xz)-.57*k));
  return min(c-.004,an)*.85;}
float sou(vec3 p){float r=length(p.xz),y=.045+.10*smoothstep(.45,1.08,r)*smoothstep(.45,1.08,r);vec2 b=vec2(abs(p.y-y)-.004,r-1.046);return (length(max(b,0.))+min(max(b.x,b.y),0.)-.014)*.8;}
float mo(vec3 p){return min(tasse(p-vec3(0,.05,0)),sou(p));}
vec3 nor(vec3 p){vec2 e=vec2(.004,0.);return normalize(vec3(mo(p+e.xyy)-mo(p-e.xyy),mo(p+e.yxy)-mo(p-e.yxy),mo(p+e.yyx)-mo(p-e.yyx)));}
vec3 fondu(vec3 d){ // pièce floue derrière la table : fenêtre et lampes
  vec2 q=vec2(atan(d.x,-d.z),d.y);vec3 c=mix(vec3(.055,.030,.020),vec3(.15,.082,.045),smoothstep(-.5,.7,q.y));
  float f=smoothstep(.62,.25,abs(q.x+1.05))*smoothstep(.75,.30,abs(q.y-.35));c+=vec3(1.5,1.05,.70)*f*.95;
  for(int i=0;i<14;i++){float k=float(i);vec2 z=vec2(hs(vec2(k,1.))*2.8-1.1,hs(vec2(k,2.))*.75-.12);float r=.045+.06*hs(vec2(k,3.)),l=length(q-z);
    c+=mix(vec3(1.2,.52,.17),vec3(1.2,.82,.45),hs(vec2(k,4.)))*smoothstep(r,r*.86,l)*(.16+.12*smoothstep(r*.6,r,l))*(.75+.25*sin(T*(.17+.23*hs(vec2(k,5.)))+k*2.));}
  return c;}
const vec3 la=vec3(-.7107,.6823,.1706),ce=vec3(.1,.5,0.); // lumière ; centre de la boule qui enferme la tasse
vec3 teinte(vec3 q,vec3 d,float m){ // m : 1 table, 2 porcelaine, 3 café
  vec3 n=m<1.5||m>2.5?vec3(0,1,0):nor(q);float om=1.,k=.03,z0=dot(ce-q,la),ao=0.,s=1.,ra=length(q.xz);
  if(z0>-1.24&&(sqrt(max(dot(ce-q,ce-q)-z0*z0,0.))-1.24)*5.5<max(z0,0.)+1.24)for(int i=0;i<30;i++){float h=mo(q+n*.004+la*k);om=min(om,5.5*h/k);k+=clamp(h,.02,.2);if(om<.01||k>4.)break;}om=clamp(om,0.,1.);om=om*om*(3.-2.*om);
  if(ra<1.6)for(int i=1;i<5;i++){float h=.05*float(i*i)*.5;vec3 w=q+n*h;ao+=(h-min(w.y,mo(w)))*s;s*=.72;}ao=clamp(1.-1.5*ao,0.,1.);
  vec3 al;float bri=0.,ru=40.;
  if(m<1.5){vec2 z=q.xz*mat2(.96,.28,-.28,.96);float pl=floor(z.y*.85),jo=abs(fract(z.y*.85)-.5);z.x+=pl*3.7;
    float ve=fb(vec2(z.x*.55,z.y*7.+pl*5.)+.5*fb(z*vec2(.8,3.),3),5),fi=fb(vec2(z.x*3.,z.y*70.),3);al=mix(vec3(.085,.034,.016),vec3(.33,.155,.070),smoothstep(.25,.78,ve))*(.72+.5*fi)*(.85+.3*hs(vec2(pl,3.)));al*=1.-.75*smoothstep(.485,.5,jo);
    bri=.05+.05*fi;ru=26.;n=normalize(n+.05*vec3(fi-.5,0.,ve-.5));}
  else if(m<2.5){al=vec3(.86,.82,.75);bri=.05;ru=160.;al*=1.-.05*fb(q.xz*24.+q.y*17.,2);}
  else{float a=T*.021;vec2 z=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;float e=fb(z*7.+.35*vec2(br(z*5.+T*.06),br(z*5.-T*.05+7.)),4); // la mousse tourne et se déforme lentement
    al=mix(vec3(.040,.014,.006),vec3(.36,.17,.065),smoothstep(.30,.52,ra)*.75+.35*smoothstep(.55,.8,e));bri=.03;ru=220.;
    float fr=.010*(.5+br(vec2(T*.23,2.)));n=normalize(n+fr*vec3(sin(q.x*23.+q.z*9.+T*1.13)+.8*sin(q.z*31.-T*.83)+.5*cos(ra*52.-T*1.9),0.,cos(q.z*25.-q.x*7.-T*.97)+.8*sin(q.x*34.+T*.71)));} // surface qui frémit
  float F=bri+(1.-bri)*pow(1.-max(dot(n,-d),0.),5.)*(m<1.5?.35:.8);vec3 r=reflect(d,n);
  om*=1.-.17*smoothstep(.40,.78,br(q.xz*.55+vec2(T*.045,-T*.028))); // un voile passe devant la fenêtre
  vec3 cl=vec3(2.9,2.25,1.6)*(1.+.055*sin(T*.17)*sin(T*.061+1.)+vec3(.02,0.,-.025)*sin(T*.093));
  vec3 c=al*(cl*max(dot(n,la),0.)*om+vec3(.30,.22,.17)*(.6+.4*n.y)*ao+vec3(.35,.16,.07)*max(dot(n,normalize(vec3(.8,.25,-.4))),0.)*ao);
  return c+fondu(r)*F*ao*1.25+vec3(2.6,2.2,1.7)*pow(max(dot(r,la),0.),ru)*om*(m<1.5?.06:.75);}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y-vec2(C.x,C.y),u=gl_FragCoord.xy/R-.5;float px=.55/R.y;if(R.x<R.y){p*=1.75;px*=1.75;}
  vec3 o=vec3(.35,3.55,3.75),v=vec3(0.,.55,0.),w=normalize(v-o),x=normalize(cross(w,vec3(0,1,0))),y=cross(x,w),d=normalize(p.x*x+p.y*y+2.15*w),c;
  // Table et café sont des plans, donnés directement ; seule la boule de la tasse demande une marche
  float t=d.y<-.01?-o.y/d.y:40.,m=1.,tl=(.144+niv()-o.y)/d.y,tc=0.,cv=0.,b=dot(ce-o,d),h2=dot(ce-o,ce-o)-b*b;
  if(tl>0.&&length((o+d*tl).xz)<.55){t=tl;m=3.;}
  if(h2<1.5376){float s=b-sqrt(1.5376-h2),sp=s,h=9.,hp=9.;bool pris=false;
    for(int i=0;i<110;i++){h=mo(o+d*s);if(h<.0002*s||i>108){pris=true;break;}
      if(h>hp){float g=1.-(hp/sp-.0002)/px;if(g>cv){cv=g;tc=sp;}} // le rayon frôle un bord : on garde de quoi l'adoucir
      hp=h;sp=s;s+=max(h*.9,.4*px*s);if(s>t)break;}
    if(pris){t=s;m=2.;}else{float g=1.-(hp/sp-.0002)/px;if(g>cv){cv=g;tc=sp;}}cv=min(cv,1.);}
  if(t<24.)c=mix(teinte(o+d*t,d,m),vec3(.07,.038,.024),smoothstep(6.5,17.,t));else c=fondu(d);
  if(cv>0.)c=mix(c,teinte(o+d*tc,d,2.),cv);
  // Vapeur : des volutes montent, s'étirent, s'enroulent et se dissipent
  vec3 bv=vec3(0.,1.02,0.)-o;vec2 q=p-vec2(dot(bv,x),dot(bv,y))/dot(bv,w)*2.15;float hh=q.y/.62;
  if(hh>-.10&&hh<1.3&&abs(q.x)<.34){float e=sqrt(hh+.12),mt=T*.34; // e : l'espacement grandit avec la hauteur, donc la volute s'étire en montant
    q.x-=hh*(.050*sin(e*4.6-T*.41)+.034*sin(e*8.3-T*.67+1.)+.05*(br(vec2(T*.09,e*1.4-T*.12))-.5));
    float la2=.072+.115*hh;vec2 z=vec2(q.x/la2,e*4.2);
    vec2 g=vec2(br(vec2(z.x*.8+3.,z.y*.9-mt)),br(vec2(z.x*.9-T*.05,z.y*1.1-mt*1.3+5.)))-.5;z+=g*vec2(1.7,1.1);
    g=vec2(br(z*vec2(1.5,1.)+vec2(T*.07,-mt*1.55)),br(z*vec2(1.6,1.1)+vec2(9.,-mt*1.8)))-.5;z+=g*vec2(.95,.8);
    float f1=1.-abs(2.*br(vec2(z.x*1.25,z.y*.55-mt*.85))-1.),f2=1.-abs(2.*br(vec2(z.x*2.1+4.,z.y*.8-mt*1.2))-1.),co=br(vec2(z.x*.6,z.y*.7-mt));
    float vo=(.62*f1*f1*f1+.38*f2*f2*f2*f2+.15)*smoothstep(.05,.75,co)*exp(-q.x*q.x/(la2*la2)*.9)*smoothstep(-.10,.16,hh)*pow(max(1.-hh/1.3,0.),1.5);
    c+=vec3(.95,.82,.70)*vo*.80*mix(1.,.14,A);}
  // Poussières dans la lumière, rares et du côté de la tasse
  float ou=R.x<R.y?smoothstep(.08,-.2,u.y):smoothstep(.0,.25,u.x);
  if(ou>0.)for(int i=0;i<2;i++){float f=float(i);vec2 z=p*(5.+3.*f)+vec2(-T*.021,T*(.013+.008*f))+f*7.,k=floor(z);float a=hs(k+f*3.1),e=hs(k+9.7);
    vec2 g=fract(z)-.5-.30*vec2(sin(T*(.11+.13*a)+e*6.3),cos(T*(.09+.12*e)+a*6.3));float tw=.5+.5*sin(T*(.23+.3*a)+e*9.);c+=vec3(1.,.78,.5)*.13*ou*step(.45,e)*tw*exp(-dot(g,g)*(900.+700.*a));}
  sortie=vec4(fin(c*1.05,u),1.);}
`;
const TEXTES = { souffle: MER, loin: DUNES, cafe: CAFE };

// Lance une scène ; rend une fonction d'arrêt, ou null si la carte graphique ne suit pas
export function lancer(toile, id, avance, pret, perdu) {
  const g = toile.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!g) return null;
  const pro = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"], [g.FRAGMENT_SHADER, TEXTES[id]]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); g.attachShader(pro, o); }
  g.linkProgram(pro);
  const u = {}; let mort = false, boucle = 0, vu = false, dernier = 0, lent = 0, echelle = 1, debut = 0, a = 0;
  // Vagues : 24 trains de directions et de périodes propres, tous à des rythmes sans rapport simple. Phases ramenées à un tour, donc exactes même après des heures
  const mer = id === "souffle", V = new Float32Array(96), tour = 2 * Math.PI, hasard = (i) => { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); };
  const W = Array.from({ length: 24 }, (_, i) => { const o = 1232.4 * i, f = 0.9 * 1.2 ** i; return [Math.sin(o), Math.cos(o), f, 0.86 * 1.075 ** i * (0.92 + 0.16 * hasard(i)), tour * hasard(i + 40)]; });
  W.forEach((w, i) => V.set(w.slice(0, 3), i * 4));
  const lien = g.getExtension("KHR_parallel_shader_compile");
  const tailler = () => { // image volontairement douce : assez fine pour l'œil, légère pour la machine
    const w = toile.clientWidth, h = toile.clientHeight, k = Math.min(1, Math.sqrt({ souffle: 620e3, loin: 460e3, cafe: 780e3 }[id] / Math.max(1, w * h))) * echelle; const a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k));
    if (toile.width !== a || toile.height !== b) { toile.width = a; toile.height = b; g.viewport(0, 0, a, b); }
  };
  const dessiner = (n) => {
    if (mort) return; boucle = requestAnimationFrame(dessiner);
    if (document.hidden || n - dernier < 32) return;
    if (!vu) {
      if (lien && !g.getProgramParameter(pro, lien.COMPLETION_STATUS_KHR)) return;
      if (!g.getProgramParameter(pro, g.LINK_STATUS)) { console.warn(g.getAttachedShaders(pro).map((s) => g.getShaderInfoLog(s)).join("")); return arreter(); }
      g.useProgram(pro); debut = n; a = Math.min(1, avance()); for (const k of ["R", "C", "T", "A", "S", "V", "H"]) u[k] = g.getUniformLocation(pro, k);
    }
    // Machine lente : on réduit la finesse plutôt que la fluidité ; vraiment trop lente, on garde l'image fixe
    if (vu && dernier && n - dernier < 1000) { lent = lent * 0.9 + (n - dernier) * 0.1; if (lent > 62 && n - debut > 1500) { if (echelle > 0.5) { echelle *= 0.78; lent = 40; } else if (lent > 160) return cancelAnimationFrame(boucle); } }
    a += (Math.min(1, avance()) - a) * (1 - Math.exp(-Math.min(1000, dernier ? n - dernier : 0) / 900)); // l'avancée arrive par à-coups d'une seconde : on la lisse
    dernier = n; tailler();
    const haut = toile.clientHeight > toile.clientWidth, t = (n - debut) / 1000, c = t % 10, x = c < 4 ? c / 4 : (10 - c) / 6, s = 0.35 * (0.5 - 0.5 * Math.cos(x * Math.PI)) + 0.65 * x * x * x * (x * (6 * x - 15) + 10); // 4 s pour inspirer, 6 s pour expirer, départs et arrivées amortis
    const l = toile.clientWidth / toile.clientHeight;
    g.uniform2f(u.R, toile.width, toile.height); g.uniform2f(u.C, haut ? 0 : Math.min(0.46, l * 0.24), id === "cafe" ? (haut ? -0.27 : -0.09) : haut ? -0.27 : -0.1); g.uniform1f(u.T, t + 40); g.uniform1f(u.A, a); g.uniform1f(u.S, s);
    if (mer) { const q = t + 40; for (let i = 0; i < 24; i++) { const w = W[i]; V[i * 4 + 3] = (w[4] + q * (w[3] + 0.066 * w[0] * w[2])) % tour; } g.uniform4fv(u.V, V); g.uniform2f(u.H, (q * 0.53) % tour, (q * 0.71 + 2) % tour); }
    g.drawArrays(g.TRIANGLES, 0, 3); if (!vu) { vu = true; pret(); }
  };
  const arreter = () => { mort = true; cancelAnimationFrame(boucle); g.getExtension("WEBGL_lose_context")?.loseContext(); };
  toile.addEventListener("webglcontextlost", () => { if (mort) return; mort = true; cancelAnimationFrame(boucle); perdu?.(); }); // carte graphique perdue : retour au décor dessiné
  boucle = requestAnimationFrame(dessiner); return arreter;
}
