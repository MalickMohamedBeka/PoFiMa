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
vec3 so;
vec3 ciel(vec3 d,float net){
  float h=max(d.y,0.),k=max(dot(d,so),0.);
  vec3 c=mix(vec3(1.05,.42,.16),vec3(.36,.16,.30),smoothstep(0.,.22,h));c=mix(c,vec3(.045,.055,.17),smoothstep(.12,.75,h));
  c+=vec3(1.1,.42,.12)*pow(k,9.)*.55+vec3(1.3,.62,.25)*pow(k,90.)*.8;
  if(net>.5&&d.y>.004){vec2 q=d.xz/(d.y+.09);float n=smoothstep(.46,.86,fb(q*.62+vec2(T*.006,2.),5)),l=smoothstep(.3,.9,fb(q*.62+so.xz*.12+vec2(T*.006,2.),4));
    vec3 nu=mix(vec3(1.35,.55,.28),vec3(.22,.11,.20),clamp(l*1.1-.1+h*.9,0.,1.));c=mix(c,nu,n*.72*smoothstep(.0,.1,d.y));}
  c+=vec3(5.,3.1,1.5)*smoothstep(.99915,.99945,dot(d,so));
  return c;}
float vague(vec2 p,int n){float a=1.,s=0.,m=0.,f=.9,v=1.,o=0.;for(int i=0;i<n;i++){vec2 d=vec2(sin(o),cos(o));float x=dot(d,p)*f+T*v*.9,w=exp(sin(x)-1.);p-=d*w*cos(x)*a*.3;s+=w*a;m+=a;o+=1232.4;f*=1.2;v*=1.07;a*=.81;}return s/m;}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y,u=(gl_FragCoord.xy/R-.5);float hy=C.y;
  so=normalize(vec3(C.x,.115,1.45));vec3 o=vec3(T*.12,2.1,0.),d=normalize(vec3(p.x,p.y-hy,1.45)),c;
  if(d.y>=-.0015)c=ciel(d,1.);
  else{
    float a=(o.y-.95)/-d.y,b=o.y/-d.y,t=a;b=min(b,a+60.);
    for(int i=0;i<26;i++){float f=float(i)/25.;t=mix(a,b,f);vec3 q=o+d*t;if(q.y<vague(q.xz*.55,9)*.95)break;}
    vec2 q=(o+d*t).xz;float e=.012+.0016*t,h=vague(q*.55,24),hx=vague((q+vec2(e,0.))*.55,24),hz=vague((q+vec2(0.,e))*.55,24);
    vec3 n=normalize(vec3((h-hx)*.95,e,(h-hz)*.95));n=normalize(mix(n,vec3(0,1,0),.86*min(1.,sqrt(t*.011))));
    float F=.02+.98*pow(1.-max(dot(n,-d),0.),5.);vec3 r=reflect(d,n);r.y=abs(r.y);
    vec3 fond=vec3(.012,.03,.055)+vec3(.05,.07,.075)*h*h+vec3(.5,.18,.06)*pow(max(dot(d,so),0.),5.)*h*.16;
    c=mix(fond,ciel(r,0.),F);c+=vec3(3.,1.6,.7)*pow(max(dot(r,so),0.),420.)*1.6;
    c=mix(c,ciel(normalize(vec3(d.x,.004,d.z)),0.)*.92,smoothstep(40.,420.,t));
  }
  // Anneau de souffle autour du soleil
  vec2 z=p-vec2(C.x,hy+.115);float ra=mix(.115,.255,S),l=length(z);ra*=R.x<R.y?.62:1.;float an=smoothstep(.0055,.0,abs(l-ra));c+=vec3(1.,.72,.45)*(an*.85+.20*exp(-abs(l-ra)*26.))*(p.y>hy?1.:.35)+vec3(.6,.28,.12)*smoothstep(ra,0.,l)*.22;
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
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y,u=gl_FragCoord.xy/R-.5;
  so=normalize(vec3(-1.25,mix(.50,.20,A),.42));vec3 o=vec3(0.,0.,T*.05);o.y=du(o.xz)+4.6;
  vec3 d=normalize(vec3(p.x,p.y-C.y-.05,1.35)),c;float t=.6,h;bool ok=false;
  for(int i=0;i<110;i++){vec3 q=o+d*t;h=q.y-du(q.xz);if(h<.0018*t){ok=true;break;}t+=h*.42+.004*t;if(t>330.||q.y>16.)break;}
  if(ok){
    vec3 q=o+d*t;float e=.02+.0022*t,b=du(q.xz)+dl(q.xz,t);vec3 n=normalize(vec3(b-du(q.xz+vec2(e,0.))-dl(q.xz+vec2(e,0.),t),e,b-du(q.xz+vec2(0.,e))-dl(q.xz+vec2(0.,e),t)));
    float om=1.,x=.35;for(int i=0;i<22;i++){vec3 w=q+so*x;float g=w.y-du(w.xz);om=min(om,7.*g/x+.12);x+=max(.25,g*.8);if(om<.02||x>45.)break;}om=clamp(om,0.,1.);
    float L=max(dot(n,so),0.)*om,g=fb(q.xz*9.,3);vec3 s=mix(vec3(.66,.36,.17),vec3(.80,.50,.27),.5*g+.5*br(q.xz*.12));
    vec3 l=vec3(3.1,1.75,.85)*L+vec3(.30,.30,.38)*(.55+.45*n.y)+vec3(.34,.18,.09)*max(-n.x*.4+.35,0.);
    c=s*l;c+=vec3(1.6,.9,.45)*pow(max(dot(reflect(d,n),so),0.),14.)*om*.10;
    float br2=1.-exp(-t*.0050);c=mix(c,ciel(normalize(vec3(d.x,.012,d.z)))*.86,br2);
    c+=vec3(.9,.6,.35)*.05*smoothstep(.55,.9,fb(q.xz*vec2(.25,.9)-vec2(T*.8,0.),3))*smoothstep(60.,8.,t);
  }else c=ciel(d);
  sortie=vec4(fin(c*.66,u),1.);}
`;
const CAFE = COMMUN + `
float cy(vec3 p,float r,float h,float a){vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r-a,h-a);return min(max(d.x,d.y),0.)+length(max(d,0.))-a;}
float niv(){return mix(.86,.34,A);}
float tasse(vec3 p){
  float k=.80+.20*smoothstep(-.05,1.,p.y),e=cy(p-vec3(0,.52,0),.62*k,.50,.05),i=cy(p-vec3(0,.66,0),.555*k,.56,.12),c=max(e,-i);
  vec3 q=p-vec3(.60*k,.52,.0);q.x*=.86;float an=length(vec2(length(q.xy)-.235,q.z*.75))-.048;an=max(an,-(length(p.xz)-.57*k));
  return min(c-.004,an)*.85;}
float sou(vec3 p){float r=length(p.xz),y=.045+.10*smoothstep(.45,1.08,r)*smoothstep(.45,1.08,r);return max(abs(p.y-y)-.018,r-1.06)*.8;}
vec2 mo(vec3 p){vec2 m=vec2(p.y,1.);float t=tasse(p-vec3(0,.05,0));if(t<m.x)m=vec2(t,2.);t=sou(p);if(t<m.x)m=vec2(t,2.);
  t=max(abs(p.y-.05-niv()-.09)-.004,length(p.xz)-.55);if(t<m.x)m=vec2(t,3.);return m;}
vec3 nor(vec3 p){vec2 e=vec2(.0012,0.);return normalize(vec3(mo(p+e.xyy).x-mo(p-e.xyy).x,mo(p+e.yxy).x-mo(p-e.yxy).x,mo(p+e.yyx).x-mo(p-e.yyx).x));}
vec3 fondu(vec3 d){ // pièce floue derrière la table : fenêtre et lampes
  vec2 q=vec2(atan(d.x,-d.z),d.y);vec3 c=mix(vec3(.055,.030,.020),vec3(.15,.082,.045),smoothstep(-.5,.7,q.y));
  float f=smoothstep(.62,.25,abs(q.x+1.05))*smoothstep(.75,.30,abs(q.y-.35));c+=vec3(1.5,1.05,.70)*f*.95;
  for(int i=0;i<14;i++){float k=float(i);vec2 z=vec2(hs(vec2(k,1.))*2.8-1.1,hs(vec2(k,2.))*.75-.12);float r=.045+.06*hs(vec2(k,3.)),l=length(q-z);
    c+=mix(vec3(1.2,.52,.17),vec3(1.2,.82,.45),hs(vec2(k,4.)))*smoothstep(r,r*.86,l)*(.16+.12*smoothstep(r*.6,r,l))*(.75+.25*sin(T*.5+k*2.));}
  return c;}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y-vec2(C.x,C.y),u=gl_FragCoord.xy/R-.5;if(R.x<R.y)p*=1.75;
  vec3 o=vec3(.35,3.55,3.75),v=vec3(0.,.55,0.),w=normalize(v-o),x=normalize(cross(w,vec3(0,1,0))),y=cross(x,w),d=normalize(p.x*x+p.y*y+2.15*w),c;
  vec3 la=normalize(vec3(-.75,.72,.18));float t=1.5;vec2 m=vec2(0.);
  for(int i=0;i<96;i++){m=mo(o+d*t);if(m.x<.0007*t||t>24.)break;t+=m.x*.9;}
  if(t<24.){
    vec3 q=o+d*t,n=nor(q);float om=1.,k=.03;for(int i=0;i<30;i++){float h=mo(q+n*.004+la*k).x;om=min(om,5.5*h/k);k+=clamp(h,.02,.2);if(om<.01||k>4.)break;}om=clamp(om,0.,1.);om=om*om*(3.-2.*om);
    float ao=0.,s=1.;for(int i=1;i<5;i++){float h=.05*float(i*i)*.5;ao+=(h-mo(q+n*h).x)*s;s*=.72;}ao=clamp(1.-1.5*ao,0.,1.);
    vec3 al;float bri=0.,ru=40.;
    if(m.y<1.5){vec2 z=q.xz*mat2(.96,.28,-.28,.96);float pl=floor(z.y*.85),jo=abs(fract(z.y*.85)-.5);z.x+=pl*3.7;
      float ve=fb(vec2(z.x*.55,z.y*7.+pl*5.)+.5*fb(z*vec2(.8,3.),3),5),fi=fb(vec2(z.x*3.,z.y*70.),3);al=mix(vec3(.085,.034,.016),vec3(.33,.155,.070),smoothstep(.25,.78,ve))*(.72+.5*fi)*(.85+.3*hs(vec2(pl,3.)));al*=1.-.75*smoothstep(.485,.5,jo);
      bri=.05+.05*fi;ru=26.;n=normalize(n+.05*vec3(fi-.5,0.,ve-.5));}
    else if(m.y<2.5){al=vec3(.86,.82,.75);bri=.05;ru=160.;float tr=length(q.xz);al*=1.-.05*fb(q.xz*24.+q.y*17.,2);}
    else{float r=length(q.xz),e=fb(q.xz*7.+.25*vec2(sin(T*.12),cos(T*.1)),4);al=mix(vec3(.040,.014,.006),vec3(.36,.17,.065),smoothstep(.30,.52,r)*.75+.35*smoothstep(.55,.8,e));bri=.03;ru=220.;n=normalize(n+.012*vec3(sin(q.x*30.+T*1.3),0.,cos(q.z*28.-T)));}
    float F=bri+(1.-bri)*pow(1.-max(dot(n,-d),0.),5.)*(m.y<1.5?.35:.8);vec3 r=reflect(d,n);
    c=al*(vec3(2.9,2.25,1.6)*max(dot(n,la),0.)*om+vec3(.30,.22,.17)*(.6+.4*n.y)*ao+vec3(.35,.16,.07)*max(dot(n,normalize(vec3(.8,.25,-.4))),0.)*ao);
    c+=fondu(r)*F*ao*1.25+vec3(2.6,2.2,1.7)*pow(max(dot(r,la),0.),ru)*om*(m.y<1.5?.06:.75);
    c=mix(c,vec3(.07,.038,.024),smoothstep(6.5,17.,t));
  }else c=fondu(d);
  // Vapeur : une brume qui monte et se défait
  vec3 b=vec3(0.,1.05,0.)-o;vec2 z=vec2(dot(b,x),dot(b,y))/dot(b,w)*2.15;vec2 q=p-z;float hh=q.y/.62;
  if(hh>-.06&&hh<1.25){float l=.085+.10*hh;q.x+=.05*sin(q.y*9.-T*.7)*hh+.03*sin(q.y*21.-T*1.3)*hh;float n=fb(vec2(q.x*9.,q.y*5.-T*.42)+1.4*fb(vec2(q.x*6.,q.y*4.-T*.25),3),5);
    float g=smoothstep(.40,.86,n)*exp(-q.x*q.x/(l*l))*smoothstep(-.06,.12,hh)*smoothstep(1.25,.25,hh);c+=vec3(.95,.82,.70)*g*.62*mix(1.,.12,A);}
  sortie=vec4(fin(c*1.05,u),1.);}
`;
const TEXTES = { souffle: MER, loin: DUNES, cafe: CAFE };

// Lance une scène ; rend une fonction d'arrêt, ou null si la carte graphique ne suit pas
export function lancer(toile, id, avance, pret) {
  const g = toile.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!g) return null;
  const pro = g.createProgram();
  for (const [t, s] of [[g.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"], [g.FRAGMENT_SHADER, TEXTES[id]]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); g.attachShader(pro, o); }
  g.linkProgram(pro);
  const u = {}; let mort = false, boucle = 0, vu = false, dernier = 0, lent = 0, echelle = 1; const debut = performance.now();
  const lien = g.getExtension("KHR_parallel_shader_compile");
  const tailler = () => { // image volontairement douce : assez fine pour l'œil, légère pour la machine
    const w = toile.clientWidth, h = toile.clientHeight, k = Math.min(1, Math.sqrt((id === "souffle" ? 620e3 : 460e3) / Math.max(1, w * h))) * echelle; const a = Math.max(2, Math.round(w * k)), b = Math.max(2, Math.round(h * k));
    if (toile.width !== a || toile.height !== b) { toile.width = a; toile.height = b; g.viewport(0, 0, a, b); }
  };
  const dessiner = (n) => {
    if (mort) return; boucle = requestAnimationFrame(dessiner);
    if (document.hidden || n - dernier < 32) return;
    if (!vu) {
      if (lien && !g.getProgramParameter(pro, lien.COMPLETION_STATUS_KHR)) return;
      if (!g.getProgramParameter(pro, g.LINK_STATUS)) { console.warn(g.getAttachedShaders(pro).map((s) => g.getShaderInfoLog(s)).join("")); return arreter(); }
      g.useProgram(pro); for (const k of ["R", "C", "T", "A", "S"]) u[k] = g.getUniformLocation(pro, k);
    }
    // Machine lente : on réduit la finesse plutôt que la fluidité ; vraiment trop lente, on garde l'image fixe
    if (vu && dernier && n - dernier < 1000) { lent = lent * 0.9 + (n - dernier) * 0.1; if (lent > 62 && n - debut > 1500) { if (echelle > 0.5) { echelle *= 0.78; lent = 40; } else if (lent > 160) return cancelAnimationFrame(boucle); } }
    dernier = n; tailler();
    const haut = toile.clientHeight > toile.clientWidth, t = (n - debut) / 1000, c = t % 10, s = c < 4 ? 0.5 - 0.5 * Math.cos((c / 4) * Math.PI) : 0.5 + 0.5 * Math.cos(((c - 4) / 6) * Math.PI);
    const l = toile.clientWidth / toile.clientHeight;
    g.uniform2f(u.R, toile.width, toile.height); g.uniform2f(u.C, haut ? 0 : Math.min(0.46, l * 0.24), id === "cafe" ? (haut ? -0.27 : -0.09) : haut ? -0.27 : -0.1); g.uniform1f(u.T, t + 40); g.uniform1f(u.A, Math.min(1, avance())); g.uniform1f(u.S, s);
    g.drawArrays(g.TRIANGLES, 0, 3); if (!vu) { vu = true; pret(); }
  };
  const arreter = () => { mort = true; cancelAnimationFrame(boucle); g.getExtension("WEBGL_lose_context")?.loseContext(); };
  boucle = requestAnimationFrame(dessiner); return arreter;
}
