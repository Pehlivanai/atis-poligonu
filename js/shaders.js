'use strict';
/* Tüm GLSL kaynakları. Dokular da burada: çelik, ahşap, polimer, kumaş, arazi fragment shader'da hesaplanır. */
const GLSL = {};
GLSL.head = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
`;
GLSL.noise = `
uniform sampler3D uNz;
vec4 n4(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureGrad(uNz,(i+f+.5)/64.,dFdx(p)/64.,dFdy(p)/64.);}
float n3(vec3 p){return n4(p).r;}
vec4 l4(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uNz,(i+f+.5)/64.,0.);}
float fb(vec3 p){return (n3(p)*.5+n3(p*2.03+7.3)*.25+n3(p*4.11+3.1)*.125+n3(p*8.3+1.7)*.0625)/.9375;}
float lb(vec3 p){return (l4(p).r*.5+l4(p*2.03+7.3).r*.25+l4(p*4.11+3.1).r*.125+l4(p*8.3+1.7).r*.0625)/.9375;}
`;
GLSL.sky = `
uniform vec3 uSunD,uSunC; uniform float uTime;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.),m=max(dot(d,uSunD),0.);
  vec3 zen=vec3(.115,.25,.56),mid=vec3(.33,.52,.82),hor=vec3(.80,.86,.90);
  vec3 c=mix(hor,mid,1.-exp(-h*7.)); c=mix(c,zen,1.-exp(-h*1.9));
  c+=vec3(1.,.78,.48)*(pow(m,6.)*.16+pow(m,48.)*.35+pow(m,600.)*1.4);
  c*=mix(vec3(1.),vec3(1.08,1.,.9),exp(-h*5.)); return c;
}
vec3 fogCol(vec3 d){d.y=max(d.y,.015);float m=max(dot(d,uSunD),0.);return vec3(.66,.75,.83)*.92+vec3(1.,.8,.52)*(pow(m,5.)*.2);}
vec3 sky(vec3 d,bool full){
  vec3 c=skyBase(d);
  if(d.y>.0){
    vec2 p=d.xz/(d.y+.16)*1.5+uTime*.0035; float w=l4(vec3(p*1.3,4.)).r;
    float n=lb(vec3(p*vec2(1.,1.5)+w*.55,1.+uTime*.004)); float n2=full?lb(vec3((p+uSunD.xz*.16)*vec2(1.,1.5)+w*.55,1.+uTime*.004)):n;
    float cv=smoothstep(.50,.74,n)*smoothstep(.015,.22,d.y); float sh=clamp(.62+(n-n2)*3.2,.28,1.);
    vec3 cc=mix(vec3(.60,.67,.78),vec3(1.5,1.42,1.3),sh); c=mix(c,cc,cv*.88);
  }
  return c;
}
float ridge(float a,float s,float o){return lb(vec3(a*s,o,2.))*.75+lb(vec3(a*s*3.7,o+5.,2.))*.25;}
vec3 mountains(vec3 d,vec3 c){
  float a=atan(d.x,-d.z)+3.2,e=d.y/length(d.xz);
  float h1=.10+.17*ridge(a,2.1,3.),h2=.055+.13*ridge(a,3.3,11.),px=fwidth(e)+.0006;
  vec3 k1=mix(vec3(.30,.40,.52),fogCol(d),.62-e*1.1),k2=mix(vec3(.13,.20,.20),fogCol(d),.50-e*1.4);
  k1*=.92+.16*lb(vec3(a*30.,e*60.,1.)); k2*=.84+.34*lb(vec3(a*70.,e*150.,1.));
  c=mix(c,k1,smoothstep(h1+px,h1-px,e)); c=mix(c,k2,smoothstep(h2+px,h2-px,e)); return c;
}
`;
GLSL.vert = `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aCol; layout(location=4) in vec4 aPar;
layout(location=5) in vec4 iPos; layout(location=6) in vec4 iRot; layout(location=7) in vec4 iCol;
#ifdef SKIN
layout(location=8) in vec4 aBn; layout(location=9) in vec4 aWt; uniform mat4 uBn[17];
#endif
uniform mat4 uVP,uM; uniform float uT; uniform vec3 uWind;
out vec3 vW,vN,vL; out vec2 vUV; out vec4 vC; out vec3 vQ; flat out float vPt; out vec4 vI;
vec3 qr(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
void main(){
  vec3 p=aPos,n=aNor; vL=p; float pt=floor(aPar.y*255.+.5);
  #ifdef SKIN
  mat4 b=uBn[int(aBn.x)]*aWt.x+uBn[int(aBn.y)]*aWt.y+uBn[int(aBn.z)]*aWt.z+uBn[int(aBn.w)]*aWt.w; p=(b*vec4(p,1.)).xyz; n=mat3(b)*n;
  #endif
  if(pt==14.){float k=aPos.y*aPos.y*5.;p.xz+=uWind.xz*k*(.5+.5*sin(uT*2.6+iPos.x*.9+iPos.z*.7))*.5+k*.25*vec2(sin(uT*3.7+iPos.x*5.),cos(uT*3.1+iPos.z*4.));}
  p=qr(iRot,p*iPos.w)+iPos.xyz; n=qr(iRot,n);
  if(pt==13.){float k=aPos.y*aPos.y*.0009;p.xz+=uWind.xz*k*(1.+.6*sin(uT*1.1+iPos.x));}
  vec4 w=uM*vec4(p,1.); vW=w.xyz; vN=mat3(uM)*n; vUV=aUV; vC=vec4(aCol.rgb*aCol.rgb*iCol.rgb,aCol.a); vQ=vec3(aPar.x,aPar.z,aPar.w); vPt=pt; vI=vec4(iPos.xyz,iCol.a);
  gl_Position=uVP*w;
}`;
GLSL.light = `
uniform vec3 uEye; uniform mat4 uS0m,uS1m,uS2m; uniform sampler2DShadow uS0,uS1,uS2; uniform samplerCube uEnv,uIrr; uniform vec4 uFlash; uniform float uFog;
float pcf(sampler2DShadow s,vec3 p,float r){float a=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(s,vec3(p.xy+vec2(x,y)*r,p.z));return a/9.;}
bool ins(vec3 p){return all(greaterThan(p,vec3(.004)))&&all(lessThan(p,vec3(.996)));}
float shadow(vec3 w,vec3 n){
  vec3 p=(uS0m*vec4(w+n*.0022,1.)).xyz; if(ins(p))return pcf(uS0,p,1./2048.);
  p=(uS1m*vec4(w+n*.025,1.)).xyz; if(ins(p))return pcf(uS1,p,1./2048.);
  p=(uS2m*vec4(w+n*.18,1.)).xyz; if(ins(p))return pcf(uS2,p,1./2048.);
  return 1.;
}
vec3 envSpec(vec3 F0,float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),t=r*c0+c1;float a=min(t.x*t.x,exp2(-9.28*nv))*t.x+t.y;vec2 k=vec2(-1.04,1.04)*a+t.zw;return F0*k.x+k.y;}
vec3 shade(vec3 P,vec3 N,vec3 V,vec3 base,float ro,float me,float ao,float sh){
  ro=clamp(ro,.06,1.); vec3 dnx=dFdx(N),dny=dFdy(N); float a=ro*ro,a2=min(1.,a*a+min(.5*(dot(dnx,dnx)+dot(dny,dny)),.30)); a=sqrt(a2); ro=sqrt(a); vec3 F0=mix(vec3(.04),base,me),df=base*(1.-me); float nv=max(dot(N,V),.02);
  vec3 L=uSunD,H=normalize(L+V); float nl=max(dot(N,L),0.),nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
  float d=nh*nh*(a2-1.)+1.,D=a2/(d*d),G=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-4); vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
  vec3 c=(df+min(D*G,24.)*F)*uSunC*nl*sh;
  vec3 R=reflect(-V,N); float so=clamp(pow(nv+ao,exp2(-16.*ro-1.))-1.+ao,0.,1.);
  c+=df*texture(uIrr,N).rgb*ao; float se=mix(1.,.50,smoothstep(.20,.85,dot(R,V))*step(distance(P,uEye),1.6)); vec3 er=textureLod(uEnv,R,ro*5.).rgb; er=mix(er,vec3(dot(er,vec3(.30,.59,.11))),.42*step(distance(P,uEye),1.6)); c+=er*envSpec(F0,ro,nv)*so*se; // eldeki silah atıcının koyu gövdesini yansıtır
  if(uFlash.w>0.){vec3 l=uFlash.xyz-P;float r2=dot(l,l);l/=sqrt(r2);float k=max(dot(N,l),0.)*uFlash.w/(r2+.02);vec3 h=normalize(l+V);float q=max(dot(N,h),0.);c+=vec3(1.,.66,.32)*k*(df+F0*pow(q,2./(a2+.01))*.6);}
  return c;
}
vec3 fogged(vec3 c,vec3 P){vec3 d=P-uEye;float l=length(d);d/=l;return mix(c,fogCol(d),(1.-exp(-l*uFog*1.0))*.96);}
`;
GLSL.frag = `
in vec3 vW,vN,vL; in vec2 vUV; in vec4 vC; in vec3 vQ; flat in float vPt; in vec4 vI; out vec4 oC;
uniform sampler2D uTex; uniform float uWet;
const float PI2=6.2831853; const vec4 GF[4]=vec4[4](vec4(-0.0265,0.0010,-0.0900,0.12217),vec4(-0.0040,0.0030,-0.0940,0.01745),vec4(0.0175,0.0010,-0.0890,-0.08727),vec4(0.0370,-0.0040,-0.0790,-0.22689)); const vec3 GL[4]=vec3[4](vec3(0.0455,0.0270,0.0095),vec3(0.0500,0.0315,0.0098),vec3(0.0465,0.0295,0.0094),vec3(0.0370,0.0215,0.0085));
vec3 bump(vec3 N,vec3 P,float h,float k){vec3 x=dFdx(P),y=dFdy(P);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(y,N),r2=cross(N,x);float d=dot(x,r1);vec3 g=sign(d)*(hx*r1+hy*r2);return normalize(abs(d)*N-k*g);}
void main(){
  vec3 N=normalize(vN),V=normalize(uEye-vW),b=vC.rgb,q=vL; float ro=vC.a,me=vQ.x,ed=vQ.y,ao=vQ.z,sh=-1.; int pt=int(vPt+.5); vec3 em=vec3(0.);
  #ifndef SKIN
  if(pt==1||(pt>=23&&pt<=26)){ // metaller. 1 genel çelik · 23 fosfat/nitrür mat · 24 parlatılmış mavileme · 25 fırçalanmış paslanmaz · 26 eloksal alüminyum
    float s=fb(q*55.),sm=fb(q*19.+4.),g=n3(q*2300.),w=n3(q*310.),px=length(fwidth(q)),fine=smoothstep(.0011,.00025,px);
    // işleme izi: namlu eksenine paralel ince çizgiler; çizik: rastgele yönlü kıl çizgiler
    float ez=1.-smoothstep(.45,.85,abs(normalize(cross(dFdx(q),dFdy(q))).z)),ln=mix(.5,n3(vec3(q.x*2600.,q.y*2600.,q.z*24.)),ez),l2=mix(.5,n3(vec3(q.x*900.+7.,q.y*900.,q.z*9.)),ez); vec3 r1=vec3(dot(q,vec3(.31,.55,.77)),dot(q,vec3(-.80,.58,-.10)),dot(q,vec3(-.52,-.60,.63)));
    float sc=smoothstep(.030,.0,abs(n3(vec3(r1.x*42.,r1.y*640.,r1.z*640.))-.5))*smoothstep(.52,.72,n3(q*70.+2.)); sc=max(sc,smoothstep(.026,.0,abs(n3(vec3(r1.y*36.+5.,r1.z*560.,r1.x*560.))-.5))*smoothstep(.55,.74,n3(q*62.+9.)))*fine;
    float hb=0.,wear=.45,wr=.30; vec3 wc=vec3(.36,.355,.345);
    if(pt==23){ float cr=n3(q*3600.),c2=n3(q*1300.); b*=.80+.24*s+.22*(cr-.5)*fine; b=mix(b,b*vec3(.96,1.,1.05),sm); ro+=(s-.5)*.16+(sm-.5)*.14; hb=(cr*.7+c2*.5)*.000022*fine; wear=.62; wr=.34; sc*=.5; }
    else if(pt==24){ b*=.86+.24*sm; b=mix(b,b*vec3(.95,.98,1.07),smoothstep(.35,.7,sm)); ro+=(s-.5)*.12+(ln-.5)*.16*fine+(sm-.5)*.10; hb=(ln*.6+l2*.4)*.0000075*fine; wear=.75; wr=.24; }
    else if(pt==25){ b*=.90+.14*s; ro+=(ln-.5)*.22*fine+(s-.5)*.16+(sm-.5)*.12; hb=(ln*.7+l2*.5)*.000011*fine; wear=.25; wr=.18; wc=vec3(.74,.73,.71); sc*=.8; }
    else if(pt==26){ float cr=n3(q*2800.); b*=.84+.22*s+.12*(cr-.5)*fine; ro+=(s-.5)*.14+(sm-.5)*.12; hb=cr*.000020*fine; wear=.55; wr=.38; wc=vec3(.42,.42,.43); sc*=.7; }
    else { ro+=(s-.5)*.22+(g-.5)*.08; b*=.84+.30*s; hb=g*.000010*fine; }
    float fw=n3(q*2600.),k=smoothstep(.50,.96,ed*(.42+.52*w+.26*fw)*(.74+.5*s)); k*=.55+.45*fw; k*=.30+.70*smoothstep(.36,.62,fb(q*21.));
    k=max(k*wear,sc*wear*.55); b=mix(b,wc,k); me=mix(me,1.,k); ro=mix(ro,wr,k); // yağ ve parmak izi: pürüz düşer, yansıma koyulaşır
    float oil=smoothstep(.56,.70,fb(q*31.+11.))*(1.-k); ro-=oil*.09; b*=1.-.12*oil; N=bump(N,vW,hb-sc*.000010,1.);
  } else if(pt==2){ // polimer: ince erozyon dokusu, temas yerleri parlak
    float px=length(fwidth(q)),fine=smoothstep(.0011,.00028,px),g=n3(q*2100.),g2=n3(q*980.+3.),s=fb(q*40.),sm=fb(q*17.+2.); b*=.86+.26*s; b*=1.+.18*(g-.5)*fine; ro+=(s-.5)*.14+(sm-.5)*.16; float k=ed*smoothstep(.35,.7,n3(q*160.)*.6+s*.5); ro=mix(ro,.36,k*.7); b=mix(b,b*1.5+.006,k*.5);
    float sc=smoothstep(.026,.0,abs(n3(vec3(dot(q,vec3(.4,.5,.77))*40.,dot(q,vec3(-.8,.6,0.))*600.,dot(q,vec3(-.45,-.6,.63))*600.))-.5))*smoothstep(.56,.74,n3(q*66.))*fine; b+=sc*.012; ro-=sc*.08; N=bump(N,vW,(g*.65+g2*.5)*.000034*fine,1.);
  } else if(pt==3){ // pütürlü kabza: sık kesik piramitler
    float px=length(fwidth(q)),fine=smoothstep(.0009,.00022,px),s=fb(q*44.); vec2 c=vec2(q.y+q.z*.36,abs(N.x)>.55?q.z-q.y*.36:q.x)*(1./.00165); c=mat2(.7071,-.7071,.7071,.7071)*c; vec2 f=abs(fract(c)-.5)*2.; float h=smoothstep(.98,.42,max(f.x,f.y)); h=mix(.55,h,fine); b*=(.62+.55*h)*(.86+.28*s); ro+=.12*(1.-h)-.06*h+(s-.5)*.12; ao*=.62+.38*h; N=bump(N,vW,h*.00016*fine+n3(q*2100.)*.000014,1.); b=mix(b,b*1.4+.004,ed*.3);
  } else if(pt==4||pt==27||pt==28){ // ahşap: yıllık halka, damar ipliği, gözenek, yağlı cila. 27 = kesme baklava desenli
    vec3 c=q; c.x+=.010*(lb(q*vec3(9.,9.,5.))-.5); c.y+=.016*(lb(q*vec3(7.,7.,4.)+3.)-.5); float px=length(fwidth(q)),fine=smoothstep(.0012,.0003,px);
    float rd=length(vec2(c.x*1.15+.021,c.y*.72-.050))*620.+fb(vec3(q.xy*46.,q.z*5.))*5.; float rg=.5+.5*sin(rd); rg=mix(rg*rg,smoothstep(.15,1.,rg),.5); float fig=fb(vec3(q.x*30.,q.y*30.,q.z*13.)+2.);
    if(pt==28){float ly=(q.x+.0016*(fb(vec3(q.xy*20.,q.z*7.))-.5))/.00125,li=floor(ly),lf=abs(fract(ly)-.5)*2.; float tn=fract(sin(li*127.1)*43758.5); rg=mix(.5,tn,smoothstep(.0011,.0003,px))*.9; rg=mix(rg,0.,smoothstep(.86,.98,lf)*.8*smoothstep(.0008,.0002,px)); } // katmanlı huş: 1,25 mm kaplama tabakaları
    float fi=n3(vec3(q.xy*2300.,q.z*34.)),f2=n3(vec3(q.xy*820.+5.,q.z*15.)),po=smoothstep(.69,.82,n3(vec3(q.xy*1700.+3.,q.z*70.)))*fine;
    b*=mix(vec3(.60,.53,.46),vec3(1.12,1.08,1.02),rg*.45+fig*.55); b*=.80+.24*fi+.18*f2; b*=1.-.55*po; float ch=1.-abs(dot(normalize(vec3(.2,.3,1.)),V)); b*=.90+.22*fig*ch;
    ro+=(f2-.5)*.10+po*.25+(fb(q*26.)-.5)*.16; float h=(fi*.5-po*1.4)*.000022*fine; b=mix(b,b*1.7+.02,ed*.25*f2);
    if(pt==27){ vec2 w=vec2(q.y*.92+q.z*.5,q.y*.92-q.z*.5)*(1./.0021); vec2 t=abs(fract(w)-.5)*2.; float d=(1.-max(t.x,t.y)); float dk=smoothstep(.0,.55,d); b*=mix(.42,1.04,dk); ro=mix(.62,ro+.05,dk); ao*=.6+.4*dk; h=dk*.00022*smoothstep(.0011,.0003,px); }
    N=bump(N,vW,h,1.);
  } else if(pt==5){ // beton
    float s=fb(vW*2.2),g=n3(vW*46.),f=n3(vW*170.); b*=.72+.45*s; b*=.9+.2*g; b*=1.-.20*smoothstep(.48,.95,fb(vW*5.+4.)); ro=.86+.1*g; N=bump(N,vW,g*.6+f*.4,.0011);
    if(vN.y>.5){float jx=abs(fract(vW.x/1.6+.5)-.5)*1.6,jz=abs(fract(vW.z/1.6+.1)-.5)*1.6; b*=1.-.55*(smoothstep(.007,.003,min(jx,jz)));}
  } else if(pt==6){ // arazi: renk köşeden, ayrıntı buradan. vQ.x = ot oranı
    float d=length(uEye-vW),m1=fb(vW*.11),m2=fb(vW*.9+3.),m3=n3(vW*vec3(9.,3.,9.)),gr=me; me=0.;
    b*=.62+.55*m1; b*=.70+.6*m2; vec3 dry=vec3(.30,.245,.12); b=mix(b,mix(b,dry,.62),gr*smoothstep(.38,.72,fb(vW*.06+9.)*.6+m2*.4));
    float pb=n3(vW*31.),pc=n3(vW*88.); b*=mix(.70+.6*pb,.80+.4*m3,gr); b*=.86+.28*pc; ro=.95; N=bump(N,vW,mix(pb*.7+pc*.3,m3+pc*.4,gr),mix(.016,.03,gr)*smoothstep(60.,2.,d)+.001);
    float fr=smoothstep(.55,.75,ed); if(fr>0.){float t=n3(vW*vec3(.32,.1,.32)),u=n3(vW*vec3(.9,.3,.9)); b=mix(b,vec3(.030,.052,.024)*(.45+1.1*t*u*2.),fr); N=normalize(mix(N,vec3(0.,1.,0.),.3)+vec3(t-.5,0.,u-.5)*fr);}
  } else
  #endif
  if(pt==7){ // eldiven / kumaş
    vec2 w=vec2(dot(q,vec3(.8,.6,.2)),dot(q,vec3(-.2,.5,.85)))*3400.; float h=sin(w.x)*sin(w.y),s=fb(q*48.),g=n3(q*700.); N=bump(N,vW,h*.35+g*.9,.00009); b*=.70+.55*s; b*=.93+.12*h; ro=.86; float fz=pow(1.-max(dot(N,V),0.),3.); b+=b*fz*1.6;
  } else if(pt==8){ // deri
    float g=n3(q*420.),s=fb(q*70.),c=smoothstep(.47,.5,g)*smoothstep(.56,.52,g); N=bump(N,vW,g*.6+n3(q*1200.)*.25,.00016); b*=.72+.5*s; b*=1.-.25*c; ro+=(s-.5)*.22;
  }
  #ifdef SKIN
  else if(pt==21){ // atış eldiveni: dinlenme konumundan (q) parmak, dikiş, avuç, bilek bandı
    float bs=1.,ft=0.,fl=0.,fu=0.,L0=.05,L1=.03,rr=.01; bool th=false;
    for(int i=0;i<4;i++){vec3 r=q-GF[i].xyz; float sn=sin(GF[i].w),cs=cos(GF[i].w),t=-(r.x*sn+r.z*cs),l=r.x*cs-r.z*sn; if(t>-.004&&abs(l)<bs){bs=abs(l);ft=t;fl=l;fu=r.y;L0=GL[i].x;L1=GL[i].y;rr=GL[i].z;}}
    {vec3 r=q-vec3(-.0245,-.010,-.027); float t=dot(r,vec3(-.6474,-.1253,-.7518)),l=dot(r,vec3(.5055,.6676,-.5466)),u=dot(r,vec3(-.5704,.7339,.3688)); if(t>.030&&length(vec2(l,u))<.019&&length(vec2(l,u))<length(vec2(bs,fu))+.004){th=true;ft=t;fl=l;fu=u;L0=.046;L1=.034;rr=.012;}}
    bool fg=ft>0.&&(th||q.z<-.082);
    float an=fg?atan(fu,abs(fl)):0.,arc=an*rr,mm=.001,px=length(fwidth(q))*.7+.00005; float h=0.,sew=0.,dst=0.;
    float s1=fb(q*52.),s2=n3(q*900.),cu=step(.004,q.z);
    // bölge: 0 sırt kumaşı, 1 avuç derisi
    float side=fg?smoothstep(-.10,-.32,an):smoothstep(.001,-.0045,q.y+.0035*sin(q.z*38.)-(th?.004:0.));
    if(th)side=smoothstep(.25,.05,an);
    vec3 fab=b,lea=vec3(.040,.037,.034),pad=vec3(.026,.027,.028);
    // kumaş: ince örgü
    vec2 w=vec2(q.x*.94+q.y*.34,q.z+q.y*.4)*(PI2/.00115); float wf=smoothstep(.0011,.0003,px),kn=sin(w.x)*sin(w.y)*wf; vec3 c0=fab*(.74+.5*s1)*(1.+.16*kn); float h0=kn*.00006+s2*.00004;
    // deri: gözenek + kırışık
    float g=n3(q*640.),cr=0.; if(fg){float a0=abs(ft-L0),a1=abs(ft-L0-L1); cr=exp(-pow(a0/.0011,2.))+exp(-pow(a1/.0010,2.))+.6*exp(-pow((a0-.0032)/.0009,2.))+.5*exp(-pow((a1-.003)/.0009,2.));} else {float k1=abs(q.z+.066+.010*sin(q.x*42.)-.10*q.x),k2=abs(q.z+.048-.35*q.x+.004*sin(q.x*60.)),k3=length(vec2(q.x+.040,q.z+.030))-.036; cr=.8*exp(-pow(k1/.0013,2.))+.7*exp(-pow(k2/.0013,2.))+.9*exp(-pow(k3/.0014,2.));}
    float wr=smoothstep(.62,.40,fb(q*vec3(150.,150.,110.)+2.)); vec3 c1=lea*(.72+.6*s1)*(1.-.45*cr)*(1.-.18*wr); c1=mix(c1,c1*1.9+.006,smoothstep(.55,.85,s1)*.35); float h1=g*.00010-cr*.00050-wr*.00012;
    // parmak ucu ve başparmak kemeri takviyesi
    float tip=fg?smoothstep(.0003,-.0003,L0+L1+.002-ft)*side:0.; c1=mix(c1,c1*1.35+.004,tip); if(fg)sew=max(sew,side*smoothstep(.00045+px,.0002,abs(ft-L0-L1-.002)));
    b=mix(c0,c1,side); h=mix(h0,h1,side); ro=mix(.88,.60+.12*s1,side);
    // sırt/avuç birleşimi: biye ve dikiş
    float ln=fg?(th?(an-.15)*rr:(an+.21)*rr):(q.y+.0035*sin(q.z*38.)+.0018); float al=fg?ft:q.z; float pipe=smoothstep(.0011,.0002,abs(ln)); h-=smoothstep(.0007,.0001,abs(ln))*.00035; b*=1.-.55*smoothstep(.0008+px,.0002,abs(ln));
    float st1=smoothstep(.00038+px*.6,.00012,abs(abs(ln-.0016)-.0))*step(.28,fract(al/.0021)); b=mix(b,vec3(.30,.27,.21),st1*.62*smoothstep(.0014,.0004,px)); h+=st1*.00018;
    // parmak sırtı esneme körükleri
    if(fg&&!th){float e=exp(-pow((ft-L0)/.0072,2.))*(1.-side); float rb_=sin(ft*PI2/.0026); b*=1.-e*.35*(.5-.5*rb_)*smoothstep(.0014,.0005,px); h+=e*rb_*.00022; b=mix(b,b*.72,e*.5);}
    // boğum koruması: kauçuk
    float k=smoothstep(.0098,.0070,abs(q.z+.0865+.10*abs(q.x-.002)))*smoothstep(.0072,.0092,q.y)*smoothstep(.050,.046,abs(q.x-.005)); if(k>0.){float rbk=smoothstep(.25,.75,abs(fract(q.z/.0044)-.5)*2.); b=mix(b,pad*(.8+.5*s1)*(.75+.25*rbk),k); ro=mix(ro,.52,k); h=mix(h,rbk*.00035+s2*.00003,k); float ke=smoothstep(.0,.25,k)*smoothstep(1.,.75,k); b*=1.-.5*ke;}
    // bilek bandı
    float bd_=smoothstep(.0122,.0114,abs(q.z-.0205)); if(bd_>0.){float wv=sin(q.z*PI2/.0016)*.5+.5; vec3 cb=vec3(.030,.031,.031)*(.8+.4*s1)*(.85+.25*wv); float ov=smoothstep(.0004,-.0004,q.x+.004)*step(0.,q.y); cb=mix(cb,vec3(.060,.058,.052)*(.8+.4*s1),ov*.85); b=mix(b,cb,bd_); ro=mix(ro,.72,bd_); h=mix(h,wv*.00014+ov*.0006,bd_); float eb=smoothstep(.0006+px,.0002,abs(abs(q.z-.0205)-.0098))*step(.3,fract((q.x+q.y)/.0022)); b=mix(b,vec3(.24,.22,.18),eb*.5*bd_*smoothstep(.0014,.0004,px));}
    if(q.z>.034){float rb2=sin(atan(q.y,q.x)*52.); b=mix(fab*.55,fab*.8,rb2*.5+.5)*(.8+.4*s1); ro=.9; h=rb2*.00025;}
    ao*=1.-.25*cr*side; N=bump(N,vW,h,1.); float fz=pow(1.-max(dot(N,V),0.),3.); b+=b*fz*(1.-side)*1.2;
  }
  #else
  else if(pt==22){ // ceket kolu: sıkı dokuma
    float an=atan(q.y,q.x),px=length(fwidth(q)),s=fb(q*46.),g=n3(q*820.); vec2 w=vec2(an*.036,q.z)*(PI2/.0013); float tw=sin(w.x+w.y)*smoothstep(.0011,.0003,px); b*=.76+.46*s; b*=1.+.10*tw; float h=tw*.00005+g*.00004+(fb(q*vec3(120.,120.,60.))-.5)*.0009;
    float hm=abs(q.z-.052),st=smoothstep(.0005+px,.0002,min(hm,abs(q.z-.0555)))*step(.3,fract(an*.036/.0026)); b=mix(b,b*2.1+.01,st*.6*smoothstep(.0014,.0004,px)); h-=smoothstep(.0012,.0003,hm)*.0003; float sm=abs(an+1.35)*.036; b*=1.-.4*smoothstep(.0010+px,.0002,sm); h-=smoothstep(.0014,.0003,sm)*.0004;
    N=bump(N,vW,h,1.); ro=.86; float fz=pow(1.-max(dot(N,V),0.),3.); b+=b*fz*1.1;
  } else if(pt==9){ // kaba kereste
    vec3 c=vL; float ax=step(.5,abs(vN.y)); float g=n3(c*vec3(5.,140.,90.)),w=fb(c*vec3(1.3,22.,22.)),k=n3(c*vec3(26.,600.,500.)); b*=.55+.65*w; b*=.78+.38*g; b*=.9+.2*k; ro=.82; N=bump(N,vW,g+k*.4,.0009);
  } else if(pt==10||pt==11){ // kâğıt / boyalı çelik hedef (tuval dokusu)
    vec4 t=texture(uTex,vUV); if(pt==10){if(t.a<.5)discard; b=t.rgb*t.rgb; ro=.85; float bk=max(dot(-N,uSunD),0.); if(!gl_FrontFacing)b*=.92; N=dot(N,V)<0.?-N:N; em=b*uSunC*bk*.12;}
    else {b=t.rgb*t.rgb; ro=mix(.32,.55,t.a); me=1.-t.a; float g=n3(q*60.); ro+=(g-.5)*.15; N=bump(N,vW,g,.0012);}
  } else if(pt==12){ vec4 t=texture(uTex,vUV); if(t.a<.35)discard; b=t.rgb*t.rgb; float s=fb(vW*3.); b*=.84+.28*s;
  } else if(pt==13){ // çam
    if(!gl_FrontFacing)N=-N; float g=n3(vW*vec3(7.,4.,7.)),f=n3(vW*vec3(26.,15.,26.)); float cut=vUV.y*1.05-.35; if(f*.7+g*.3<cut)discard; b*=.45+1.1*g; b*=.7+.6*f; N=normalize(N+vec3(g-.5,f-.4,f-.5)*1.1); em=b*uSunC*pow(max(dot(-V,uSunD),0.),2.)*.25; ro=.85;
  } else if(pt==14){ // ot
    float up=vUV.y; N=normalize(mix(N,vec3(0.,1.,0.),.72)); b*=.35+.95*up; ao*=.35+.65*up; em=b*uSunC*.28*pow(max(dot(-V,uSunD)*.5+.5,0.),2.)*up; ro=.75;
  } else if(pt==16){ // pirinç
    float s=fb(q*150.); ro+=(s-.5)*.2; b*=.78+.36*s; b=mix(b,b*vec3(.8,.62,.5),smoothstep(.55,.8,s)*.5);
  } else if(pt==17){ em=b*vC.a*6.; b=vec3(0.);
  } else if(pt==18){ // kauçuk mat
    float g=n3(vW*330.),s=fb(vW*8.); b*=.75+.45*s; b+=smoothstep(.80,.9,n3(vW*240.+5.))*.035; N=bump(N,vW,g,.00035); ro=.88;
  } else if(pt==20){ // boyalı sac
    float s=fb(vW*6.),r=smoothstep(.66,.78,fb(vW*11.+3.)*.75+ed*.28); b*=.84+.3*s; b=mix(b,vec3(.16,.065,.025)*(.6+.8*s),r); ro=mix(ro+(s-.5)*.2,.9,r); N=bump(N,vW,n3(vW*160.)*r,.001);
  }
  #endif
  if(sh<0.)sh=dot(N,uSunD)>-.2?shadow(vW,normalize(vN)*sign(dot(vN,V)+1e-5)):0.;
  vec3 c=shade(vW,N,V,b,ro,me,ao,sh)+em*(pt==17?1.:mix(.4,1.,sh));
  oC=vec4(fogged(c,vW),1.);
}`;
GLSL.depthFrag = `in vec2 vUV; flat in float vPt; in vec3 vW; uniform sampler2D uTex; void main(){int p=int(vPt+.5);if(p==10&&texture(uTex,vUV).a<.5)discard;if(p==13&&l4(vW*vec3(9.,6.,9.)).r<vUV.y*.9-.3)discard;}`;
GLSL.full = `out vec2 vUV; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUV=p;gl_Position=vec4(p*2.-1.,uZ,1.);}`;
GLSL.skyFrag = `in vec2 vUV; out vec4 oC; uniform mat4 uIVP; uniform vec3 uEye;
void main(){vec4 a=uIVP*vec4(vUV*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uEye);vec3 c=sky(d,true);float m=dot(d,uSunD);c+=vec3(1.,.93,.8)*smoothstep(.99990,.99996,m)*60.;c=mountains(d,c);oC=vec4(c,1.);}`;
/* yansıma küpü: gökyüzü + basitleştirilmiş çevre */
GLSL.envFrag = `in vec2 vUV; out vec4 oC; uniform mat3 uF;
void main(){vec3 d=normalize(uF*vec3(vUV*2.-1.,1.));vec3 c=sky(normalize(vec3(d.x,max(d.y,.001),d.z)),false);c=mountains(d,c);
 float a=atan(d.x,-d.z),e=d.y/length(d.xz); float th=.07+.07*l4(vec3(a*9.,1.,1.)).r+.05*l4(vec3(a*40.,1.,1.)).r; th*=smoothstep(.12,.42,abs(a)); c=mix(c,vec3(.030,.045,.026),smoothstep(th+.01,th-.01,e)*step(.0,e+.02));
 if(d.y<0.){vec2 p=d.xz/(-d.y)*1.6; float sl=(1.-smoothstep(2.2,3.6,-p.y))*smoothstep(-6.,-5.,-p.y); vec3 g=mix(vec3(.205,.200,.125),vec3(.40,.38,.34),sl)*(1.7+.5*l4(vec3(p*.8,1.)).r); g=mix(g,fogCol(d),smoothstep(.06,.0,-d.y)*.6); c=mix(c,g,smoothstep(.0,.02,-d.y));}
 if(d.z>.25&&d.y>.05&&d.y<.75*d.z+.1&&abs(d.x)<d.z*1.4)c=mix(c,vec3(.11,.085,.06),.85); // arkadaki sundurma
 oC=vec4(c,1.);}`;
GLSL.preFrag = `in vec2 vUV; out vec4 oC; uniform mat3 uF; uniform samplerCube uSrc; uniform float uR; uniform int uMode;
float ri(uint b){b=(b<<16u)|(b>>16u);b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u);b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u);b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u);b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u);return float(b)*2.3283064365386963e-10;}
void main(){vec3 N=normalize(uF*vec3(vUV*2.-1.,1.)),u=abs(N.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.),T=normalize(cross(u,N)),B=cross(N,T);vec3 s=vec3(0.);float w=0.;const uint K=160u;
 for(uint i=0u;i<K;i++){float a=(float(i)+.5)/float(K),p=6.2831853*ri(i);vec3 L;float l;
  if(uMode==1){float c=sqrt(1.-a),q=sqrt(a);L=T*cos(p)*q+B*sin(p)*q+N*c;s+=textureLod(uSrc,L,4.).rgb;w+=1.;}
  else{float r=uR*uR,c=sqrt((1.-a)/(1.+(r*r-1.)*a)),q=sqrt(1.-c*c);vec3 H=T*cos(p)*q+B*sin(p)*q+N*c;L=2.*dot(N,H)*H-N;l=dot(N,L);if(l>0.){s+=min(textureLod(uSrc,L,uR*4.).rgb,vec3(12.))*l;w+=l;}}}
 oC=vec4(s/max(w,1e-3),1.);}`;
GLSL.partVert = `
layout(location=0) in vec3 aPos; layout(location=5) in vec4 iPos; layout(location=6) in vec4 iRot; layout(location=7) in vec4 iCol;
uniform mat4 uVP; uniform vec3 uCx,uCy; out vec2 vU; out vec4 vC; flat out vec3 vK; out vec3 vW;
void main(){vec2 a=aPos.xy;float c=cos(iRot.x),s=sin(iRot.x);vec2 p=vec2(c*a.x-s*a.y*iRot.w,s*a.x+c*a.y*iRot.w)*iPos.w;vec3 w=iPos.xyz+uCx*p.x+uCy*p.y;vU=a;vC=iCol;vK=iRot.yzw;vW=w;gl_Position=uVP*vec4(w,1.);}`;
GLSL.partFrag = `in vec2 vU; in vec4 vC; flat in vec3 vK; in vec3 vW; out vec4 oC; uniform vec3 uEye;
void main(){int k=int(vK.y+.5);float r=length(vU),a=0.;vec3 c=vC.rgb;
 if(k==0){float n=lb(vec3(vU*2.1+vK.x*9.,vK.x*31.));a=smoothstep(1.,.15,r+(n-.5)*1.1)*vC.a;c*=.75+.55*n;}
 else if(k==1){a=smoothstep(1.,.2,r)*vC.a;oC=vec4(c*a*8.,0.);return;}
 else if(k==2){float t=atan(vU.y,vU.x),s=l4(vec3(t*1.9+vK.x*40.,vK.x*17.,3.)).r*.6+l4(vec3(t*5.+vK.x*20.,vK.x*7.,3.)).r*.4;float n=vC.r,pt=n>.5?pow(abs(cos(t*n*.5)),5.):1.,f=smoothstep((.20+.95*s*s)*mix(.42,1.12,pt),.0,r),h=exp(-r*r*vC.g);vec3 o=mix(vec3(1.,.56,.20),vec3(1.,.36,.08),vC.b);oC=vec4((o*f*f*1.5+vec3(1.,.80,.46)*h*1.5)*vC.a*2.1,0.);return;}
 else {a=step(max(abs(vU.x),abs(vU.y)),.7)*vC.a;}
 vec3 d=vW-uEye;float l=length(d);c=mix(c,fogCol(d/l),1.-exp(-l*.0011)); oC=vec4(c*a,a);}`;
/* cam: şişe, kırmızı nokta ve dürbün merceği */
GLSL.glassFrag = `in vec3 vW,vN,vL; in vec2 vUV; in vec4 vC; in vec3 vQ; flat in float vPt; in vec4 vI; out vec4 oC;
uniform int uMode; uniform sampler2D uTex; uniform vec3 uAx,uAy,uAz,uOc; uniform vec4 uSc; // Sc: büyütme, tan(fov/2), mercek yarıçapı, karartma
void main(){vec3 N=normalize(vN),V=normalize(uEye-vW);if(dot(N,V)<0.)N=-N;float f=pow(1.-max(dot(N,V),0.),5.);
 if(uMode==0){vec3 R=textureLod(uEnv,reflect(-V,N),.4).rgb,H=normalize(uSunD+V);float s=pow(max(dot(N,H),0.),900.)*40.*shadow(vW,N);float a=mix(.30,.85,pow(1.-max(dot(N,V),0.),1.6));vec3 c=vC.rgb*(.55+.9*texture(uIrr,-N).rgb)*a+R*(.04+.96*f)+s;oC=vec4(fogged(c,vW),a);return;}
 vec3 d=-V;vec2 t=vec2(dot(d,uAx),dot(d,uAy))/max(-dot(d,uAz),.01);
 if(uMode==1){float r=length(t),px=fwidth(t.x)+1e-6;float w=max(.0012,px*1.9);float a=1.-smoothstep(w*.55,w*1.25,r);vec3 R=textureLod(uEnv,reflect(-V,N),1.).rgb;a*=uSc.w;float gl=exp(-r*r*90000.)*.5*uSc.w;vec3 c=vec3(1.,.015,.01)*(a*7.+gl*.8)+R*(.03+.6*f)*vec3(.7,.8,1.2);oC=vec4(c,max(a,.055+.4*f+gl*.5));return;}
 vec2 m=t/uSc.x,uv=.5+m/(2.*uSc.y); vec3 o=uEye-uOc;vec2 e=vec2(dot(o,uAx),dot(o,uAy)),lp=vec2(dot(vW-uOc,uAx),dot(vW-uOc,uAy))/uSc.z;
 vec3 c=texture(uTex,clamp(uv,0.,1.)).rgb*.94; float fr=length(m)/uSc.y; c*=smoothstep(1.,.965,fr);
 // mil-dot artıkıl
 vec2 mr=m*1000.,am=abs(mr);vec2 fw=fwidth(mr)*.75+1e-4; float L=0.; float th=.028; L=max(L,smoothstep(th+fw.x,th,am.x)*step(am.y,5.2)); L=max(L,smoothstep(th+fw.y,th,am.y)*step(am.x,5.2));
 float tk=.16; if(am.y>5.&&am.y<400.)L=max(L,smoothstep(tk+fw.x,tk,am.x)); if(am.x>5.&&am.x<400.)L=max(L,smoothstep(tk+fw.y,tk,am.y));
 vec2 nr=round(mr);if(abs(nr.x)<5.5&&abs(nr.y)<5.5&&(nr.x==0.||nr.y==0.)&&abs(nr.x)+abs(nr.y)>.5){L=max(L,smoothstep(.11+fw.x,.11,length(mr-nr)));}
 vec2 hf=floor(mr)+.5;if(abs(hf.y)<5.&&am.x<.22)L=max(L,smoothstep(th+fw.y,th,abs(mr.y-hf.y)));if(abs(hf.x)<5.&&am.y<.22)L=max(L,smoothstep(th+fw.x,th,abs(mr.x-hf.x)));
 c*=1.-L; float ec=length(lp+e*uSc.w); c*=smoothstep(1.02,.86,ec); c*=smoothstep(1.,.955,length(lp)); vec3 R=textureLod(uEnv,reflect(-V,N),1.).rgb; c+=R*(.012+.5*f)*vec3(.5,.7,1.1); oC=vec4(c,1.);}`;
GLSL.aoFrag = `in vec2 vUV; out vec4 oC; uniform sampler2D uD; uniform vec4 uPr; uniform vec2 uPx;
float Z(vec2 u){float d=textureLod(uD,u,0.).r*2.-1.;return uPr.w/(d+uPr.z);} vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.)*uPr.xy*z,-z);}
void main(){vec3 p=P(vUV);float z=-p.z;if(z>140.){oC=vec4(1.);return;}
 vec3 a=P(vUV+vec2(uPx.x,0.))-p,b=p-P(vUV-vec2(uPx.x,0.)),c=P(vUV+vec2(0.,uPx.y))-p,d=p-P(vUV-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
 float R=clamp(z*.11,.012,.6),ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853,s=0.;const int K=14;
 for(int i=0;i<K;i++){float t=(float(i)+.5)/float(K),q=ph+float(i)*2.39996;vec2 o=vec2(cos(q),sin(q))*sqrt(t)*R/(z*uPr.xy)*.5;vec3 v=P(vUV+o)-p;float vv=dot(v,v),vn=dot(v,n)-z*.0022;s+=max(vn,0.)/(vv+R*R*.02)*R*max(0.,1.-vv/(R*R));}
 oC=vec4(clamp(1.-s*1.7/float(K),0.,1.),z,0.,1.);}`;
GLSL.aoBlur = `in vec2 vUV; out vec4 oC; uniform sampler2D uA; uniform vec2 uPx; void main(){vec2 c=textureLod(uA,vUV,0.).rg;float s=0.,w=0.;for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 t=textureLod(uA,vUV+(vec2(x,y)+.5)*uPx,0.).rg;float k=exp(-abs(t.g-c.g)/(c.g*.03+.002));s+=t.r*k;w+=k;}oC=vec4(s/max(w,.001),c.g,0.,1.);}`;
/* AO uygulaması + nişan alırken yakın alan bulanıklığı */
GLSL.combFrag = `in vec2 vUV; out vec4 oC; uniform sampler2D uH,uA,uD; uniform vec4 uPr; uniform vec2 uPx; uniform vec3 uDof;
float Z(vec2 u){float d=textureLod(uD,u,0.).r*2.-1.;return uPr.w/(d+uPr.z);} vec3 S(vec2 u){return textureLod(uH,u,0.).rgb*mix(1.,textureLod(uA,u,0.).r,.85);}
void main(){vec3 c=S(vUV);if(uDof.x>.01){float R=uDof.z*uDof.x,w=1.,cc=clamp((uDof.y/Z(vUV)-1.)*.9,0.,1.);vec3 s=c;const int K=40;for(int i=1;i<=K;i++){float t=float(i)/float(K),r=sqrt(t)*R,a=float(i)*2.39996;vec2 u=vUV+vec2(cos(a),sin(a))*r*uPx;float k=clamp((uDof.y/Z(u)-1.)*.9,0.,1.)*R;float g=smoothstep(r-1.,r+1.,k)*step(.6,k);s+=S(u)*g;w+=g;}c=s/w;}oC=vec4(min(c,vec3(80.)),1.);}`;
GLSL.downFrag = `in vec2 vUV; out vec4 oC; uniform sampler2D uH; uniform vec2 uPx; uniform float uK; void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 t=textureLod(uH,vUV+vec2(x,y)*uPx,0.).rgb;if(uK>0.)t/=1.+max(t.r,max(t.g,t.b))*.12;s+=t*(x==0?2.:1.)*(y==0?2.:1.);}oC=vec4(s/16.,1.);}`;
GLSL.upFrag = `in vec2 vUV; out vec4 oC; uniform sampler2D uH,uL; uniform vec2 uPx; void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=textureLod(uL,vUV+vec2(x,y)*uPx,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.);oC=vec4(textureLod(uH,vUV,0.).rgb*.5+s/16.*.6,1.);}`;
GLSL.postFrag = `in vec2 vUV; out vec4 oC; uniform sampler2D uH,uB; uniform float uTime,uExp,uSup; uniform vec2 uRes;
vec3 aces(vec3 c){c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*1.7)*43758.5453);}
void main(){vec3 c=textureLod(uH,vUV,0.).rgb;c=mix(c,textureLod(uB,vUV,0.).rgb,.055);vec2 q=vUV-.5;float v=1.-dot(q,q)*(.42+uSup*1.1);c*=v;c=aces(c*uExp);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.06-uSup*.35);c+=(h(gl_FragCoord.xy)-.5)*.018;oC=vec4(c,1.);}`;
