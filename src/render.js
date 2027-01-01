/* Renderer: sky, terrain, grass, plants, water, animals, gun and particles. */
'use strict';
(function () {
  const V = BH.V, M = BH.M;
  const NOISE = `
  float h21(vec2 p){ivec2 i=ivec2(floor(p));uint n=uint(i.x)*374761393u+uint(i.y)*668265263u;n=(n^(n>>13u))*1274126177u;return float((n^(n>>16u))&0xffffffu)/16777215.;}
  float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}`;
  const COMMON = `
  uniform vec3 uCam,uSun,uSunCol,uZen,uHor,uAmb,uGnd;uniform float uFog,uTime;uniform mat4 uVP;` + NOISE + `
  vec3 skyBase(vec3 d){float y=max(d.y,0.);vec3 c=mix(uZen,uHor,pow(1.-y,4.));c*=1.+.25*y;float s=max(dot(d,uSun),0.);c+=uSunCol*(pow(s,5.)*.13+pow(s,40.)*.22);return c;}`;
  const FRAG = COMMON + `
  uniform sampler2DShadow uShadow;uniform mat4 uSM;uniform float uShOn;out vec4 outC;
  float shadow(vec3 w,vec3 n){if(uShOn<.5)return 1.;vec4 q=uSM*vec4(w+n*.06,1.);vec3 p=q.xyz*.5+.5;vec2 e=abs(p.xy-.5);float f=max(e.x,e.y);if(f>.49||p.z>1.)return 1.;float t=uShOn*.9,s=0.;p.z-=.0009;
    s+=texture(uShadow,p+vec3(t,t*.4,0));s+=texture(uShadow,p+vec3(-t*.4,t,0));s+=texture(uShadow,p+vec3(-t,-t*.4,0));s+=texture(uShadow,p+vec3(t*.4,-t,0));return mix(s*.25,1.,smoothstep(.38,.49,f));}
  vec3 amb(vec3 n){return mix(uGnd,uAmb,n.y*.5+.5);}
  vec3 fogit(vec3 c,vec3 w){vec3 d=w-uCam;float l=length(d);d/=l;float f=1.-exp(-pow(l*uFog,1.35));f=max(f,smoothstep(200.,300.,l));vec3 s=skyBase(normalize(vec3(d.x,max(d.y,.015),d.z)));return mix(c,s,f);}
  vec3 tone(vec3 c){c*=.84;float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,.80);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
  const HTEX = `uniform sampler2D uH;uniform float uCell;
  vec4 tx(ivec2 i){return texelFetch(uH,clamp(i,ivec2(0),ivec2(256)),0);}
  vec4 hmap(vec2 p){vec2 q=p/uCell+128.;vec2 i=floor(q),f=q-i;ivec2 k=ivec2(i);return mix(mix(tx(k),tx(k+ivec2(1,0)),f.x),mix(tx(k+ivec2(0,1)),tx(k+ivec2(1,1)),f.x),f.y);}`;
  const ATTR = `in vec3 aPos;in vec4 aNrm;in vec4 aCol;in vec4 aI0;in vec4 aI1;in vec4 aI2;in vec4 aI3;in vec4 aBone;`;
  const WIND = `vec3 wind(vec3 w,float s){float g=.6+.4*sin(uTime*.5+w.x*.03);w.x+=s*g*(.16*sin(uTime*1.3+w.x*.35+w.z*.2)+.05*sin(uTime*4.1+w.y*3.+w.x));w.z+=s*g*.1*sin(uTime*1.1+w.z*.4+w.y);return w;}`;

  const S = {};
  S.sky = [`out vec2 v;void main(){v=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(v,.99999,1);}`, FRAG + `
    in vec2 v;uniform mat4 uIVP;uniform float uClouds;uniform vec3 uRidge,uRidgeCol;
    void main(){vec4 q=uIVP*vec4(v,1,1);vec3 d=normalize(q.xyz/q.w-uCam);vec3 c=skyBase(d);
      float s=max(dot(d,uSun),0.);
      if(d.y>.005){vec2 p=d.xz/(d.y+.10);float n=fbm(p*.75+uTime*.006)*.7+fbm(p*2.6-uTime*.004+9.)*.35;float k=smoothstep(.72-uClouds*.42,1.02-uClouds*.25,n)*smoothstep(.01,.16,d.y);
        vec3 lit=mix(uHor*1.05,vec3(1.),.35)+uSunCol*(.10+.45*pow(s,6.));float dense=smoothstep(.6,1.1,n);c=mix(c,lit*mix(1.,.72,dense*uClouds),k*.85);}
      c+=uSunCol*(smoothstep(.99945,.99975,s)*5.+pow(s,900.)*1.4);
      vec2 a=normalize(d.xz);
      for(int i=0;i<2;i++){float R=i==0?uRidge.y:uRidge.x;if(R<=0.)continue;float fi=float(i);float n=fbm(a*(4.+fi*3.)+fi*7.3+3.)+.18*vn(a*40.+fi*5.)*(1.-uRidge.z);
        if(uRidge.z>.5){n=mix(n,smoothstep(.38,.5,n)*.45+.3*smoothstep(.55,.60,n)+.1*n,.8);}
        float h=R*(n*1.5-.22)+.002;float e=smoothstep(h+.0016,h-.0016,d.y);vec3 rc=mix(uRidgeCol*(.55+.5*uAmb),skyBase(normalize(vec3(d.x,.02,d.z))),i==0?.72:.45);c=mix(c,rc,e);}
      outC=vec4(tone(c),1);}`];
  S.terrain = [COMMON + HTEX + `in vec3 aPos;out vec3 w;out vec3 n;out vec4 m;uniform vec2 uC;
    void main(){vec2 g=sign(aPos.xz)*pow(abs(aPos.xz),vec2(2.3))*330.;vec2 p=uC+g;vec4 h=hmap(p);float e=1.2;float hx=hmap(p+vec2(e,0)).x-hmap(p-vec2(e,0)).x,hz=hmap(p+vec2(0,e)).x-hmap(p-vec2(0,e)).x;n=normalize(vec3(-hx,2.*e,-hz));w=vec3(p.x,h.x,p.y);m=h;gl_Position=uVP*vec4(w,1);}`, FRAG + `
    in vec3 w;in vec3 n;in vec4 m;uniform vec3 uS0,uS1,uS2,uG0,uG1,uG2;uniform float uWater,uRows,uSnow,uLeaves,uGH;
    void main(){float l=length(w-uCam);float a=fbm(w.xz*.05),b=vn(w.xz*.9),c=vn(w.xz*6.),e=vn(w.xz*23.);float fd=exp(-l*.045);
      vec3 s=mix(uS0,uS1,smoothstep(.3,.6,a+b*.2));s=mix(s,uS2,smoothstep(.55,.75,m.z));s*=1.+(c-.5)*.45*max(fd,.25)+(e-.5)*.55*fd+(vn(w.xz*71.)-.5)*.5*exp(-l*.25);
      vec3 g=mix(uG0,mix(uG1,uG2,smoothstep(.3,.7,m.z)),.62+.25*(vn(w.xz*vec2(1.7,.7))-.5));g*=.82+.36*vn(w.xz*.33);
      s=mix(s,g,clamp(m.y*(.45+.55*smoothstep(3.,40.,l)),0.,1.));
      if(uRows>.5)s*=.86+.22*smoothstep(.2,.8,abs(fract(w.x/.7)-.5)*2.)*exp(-l*.03);
      if(uLeaves>.5)for(int i=0;i<2;i++){float fi=float(i);vec2 q=w.xz*(11.+fi*4.3);q=mat2(.8,.6,-.6,.8)*q+fi*31.7;vec2 ci=floor(q);float k=h21(ci+3.);vec2 o=fract(q)-.5+.7*(vec2(h21(ci),h21(ci+9.))-.5);float an=k*40.;o=mat2(cos(an),sin(an),-sin(an),cos(an))*o;float rr=length(o*vec2(1.,1.8));vec3 lc=mix(vec3(.42,.19,.05),vec3(.33,.11,.04),h21(ci+1.));lc=mix(lc,vec3(.48,.33,.09),step(.68,h21(ci+5.)));s=mix(s,lc*(.55+.7*k),smoothstep(.36,.26,rr)*step(.25,k)*fd*.85);}
      vec3 N=normalize(n+vec3(c-.5,0,b-.5)*.35*fd);
      float sn=smoothstep(.02,.16,uSnow-m.w+(b-.5)*.18);s=mix(s,vec3(.86,.9,.97),sn*.92);
      float wet=uWater>-50.?smoothstep(.16,.0,w.y-uWater):0.;s*=1.-.55*wet;
      float sh=shadow(w,n);vec3 v=normalize(uCam-w);float back=pow(max(dot(-v,uSun),0.),3.);
      vec3 k=s*(uSunCol*max(dot(N,uSun),0.)*sh+amb(N)*(.82+.18*sh))+s*uSunCol*back*.22*m.y*sh;
      outC=vec4(tone(fogit(k,w)),1);}`];
  S.grass = [COMMON + HTEX + `in vec3 aPos;in vec4 aNrm;in vec4 aI0;out vec3 w;out vec4 c;out vec3 n;uniform float uL,uWide,uGH,uGW,uBend,uNear,uRows,uHeather,uHeads,uWater;uniform vec3 uG0,uG1,uG2,uClear;
    void main(){vec2 p=mod(aI0.xy*uL-uCam.xz+uL*.5,uL)-uL*.5+uCam.xz;float r=aI0.w,r2=fract(r*57.31+aPos.z*.37);if(uRows>.5)p.x=floor(p.x/.38)*.38+(r2-.5)*.07;
      vec4 h=hmap(p);float d=distance(p,uCam.xz);float k=step(r,h.y)*(1.-smoothstep(.37*uL,.5*uL,d))*smoothstep(uNear*.55,uNear,d+.001);if(uWater>-50.)k*=step(uWater-.62,h.x);
      float an=aI0.z*6.283+aPos.z*2.4+r2*3.;vec2 dir=vec2(cos(an),sin(an)),sd=vec2(-dir.y,dir.x);
      float H=uGH*(.62+.62*r2)*(.75+.5*h.z)*k;H*=mix(.35,1.,smoothstep(.5,2.2,d));if(uClear.z>0.)H*=mix(.16,1.,smoothstep(uClear.z*.5,uClear.z,distance(p,uClear.xy)));float y=aPos.y;
      float wv=sin(uTime*1.6+p.x*.22+p.y*.13)*.5+sin(uTime*.7+p.x*.06-p.y*.09)*.6;vec2 b=dir*uBend*(.35+.5*r2)*y*y*H+vec2(.8,.35)*(.10+.16*wv)*y*y*H;
      float wd=uGW*uWide*(1.+d*.045)*(uHeather>.5?(.5+y)*(1.1-y*.6):(1.-y*.82));
      if(uHeads>.5&&y>.72)wd*=2.2*smoothstep(1.02,.86,y)+.25;
      vec2 q=p+dir*(.03+.30*fract(r2*7.7+aPos.z*.618))*uWide+b+sd*aPos.x*wd;w=vec3(q.x,h.x+y*H*(1.-.25*uBend*y),q.y);
      n=normalize(vec3(dir.x*.5,1.,dir.y*.5));
      vec3 tip=mix(uG1,uG2,smoothstep(.25,.75,h.z+(r2-.5)*.7));if(uHeather>.5)tip=mix(uG2,uG1,smoothstep(.38,.55,h.z+(r2-.5)*.45));
      vec3 cc=mix(uG0*.95,tip,uHeather>.5?smoothstep(.25,.75,y):pow(y,.75));cc*=.8+.4*r2;c=vec4(cc,y);if(k<=0.)w=vec3(0,-99,0);gl_Position=uVP*vec4(w,1);}`, FRAG + `
    in vec3 w;in vec4 c;in vec3 n;void main(){float sh=shadow(w,vec3(0,.3,0));vec3 v=normalize(w-uCam);float back=pow(max(dot(v,uSun),0.),3.);
      float dif=max(dot(n,uSun),0.)*.75+.18;vec3 k=c.rgb*(uSunCol*dif*sh*(.5+.5*c.a)+amb(vec3(0,1,0))*(.62+.38*c.a)*(.8+.2*sh))+c.rgb*uSunCol*back*c.a*.85*sh;outC=vec4(tone(fogit(k,w)),1);}`];
  const FLORA_V = COMMON + WIND + ATTR + `out vec3 w;out vec3 n;out vec4 c;out float mt;
    void main(){float a=aI1.x,cs=cos(a),sn=sin(a);vec4 C=aCol*aCol;vec3 p=aPos*aI0.w;p=vec3(cs*p.x+sn*p.z,p.y,-sn*p.x+cs*p.z);w=wind(p+aI0.xyz,C.a*2.);n=vec3(cs*aNrm.x+sn*aNrm.z,aNrm.y,-sn*aNrm.x+cs*aNrm.z);mt=aNrm.w;float t=.82+.36*aI1.y;c=vec4(C.rgb*mix(vec3(1),vec3(t,mix(1.,t,.6),t*.9),mt),C.a);`;
  S.flora = [FLORA_V + `gl_Position=uVP*vec4(w,1);}`, FRAG + `in vec3 w;in vec3 n;in vec4 c;in float mt;uniform float uClip,uSnowT;
    void main(){if(w.y<uClip)discard;vec3 N=normalize(n);float sh=shadow(w,N);float nl=dot(N,uSun);vec3 v=normalize(w-uCam);float back=pow(max(dot(v,uSun),0.),4.);
      float dif=mix(max(nl,0.),max(nl*.6+.4,0.)*.9,mt);vec3 al=c.rgb;if(mt<.5)al*=.82+.36*vn(vec2(atan(N.x,N.z)*9.,w.y*7.));vec3 k=al*(uSunCol*dif*mix(sh,.25+.75*sh,mt)+amb(N))+al*uSunCol*back*mt*.9*sh;outC=vec4(tone(fogit(k,w)),1);}`];
  S.floraS = [FLORA_V + `gl_Position=uVP*vec4(w,1);}`, `in float mt;void main(){}`];
  const SKIN_V = COMMON + ATTR + `uniform mat4 uB[22];out vec3 w;out vec3 n;out vec4 c;out float mt;out vec3 o;
    void main(){vec4 b=aBone;float t=max(b.z+b.w,1.);mat4 m=uB[int(b.x)]*(b.z/t)+uB[int(b.y)]*(b.w/t);w=(m*vec4(aPos,1)).xyz;n=mat3(m)*aNrm.xyz;c=aCol*aCol;mt=aNrm.w;o=aPos;`;
  S.skin = [SKIN_V + `gl_Position=uVP*vec4(w,1);}`, FRAG + `in vec3 w;in vec3 n;in vec4 c;in float mt;in vec3 o;uniform float uClip,uGun,uEngrave,uWet;
    void main(){if(w.y<uClip)discard;vec3 N=normalize(n),v=normalize(w-uCam);if(dot(N,v)>0.)N=-N;float sh=shadow(w,N);vec3 al=c.rgb;float gl=.0,sp=20.,env=0.;
      if(uGun>.5){if(mt>.85){float e=0.;if(uEngrave>.5&&al.r>.2){float s=sin(o.z*260.+sin(o.y*300.)*2.)*sin(o.y*330.+sin(o.z*210.)*2.);e=smoothstep(.1,.5,s)*smoothstep(.002,-.01,o.z)*step(-.085,o.z);al*=1.-.16*e;}gl=1.6;sp=90.;env=.55;}
        else if(mt>.5){gl=.25;sp=24.;env=.06;al*=.9+.2*vn(o.zy*900.);}
        else if(mt>.2){float g=fbm(vec2(o.z*9.+o.x*20.,o.y*95.+sin(o.z*16.)*2.2+o.x*60.));al*=.55+.95*g;al=mix(al,al*vec3(.45,.38,.34),smoothstep(.55,.72,vn(vec2(o.z*14.,o.y*210.+sin(o.z*22.)*5.))));gl=.55;sp=60.;env=.12;}}
      else{gl=.10+uWet*.5;sp=14.+uWet*30.;al*=(1.-.3*uWet);float rim=pow(1.-max(dot(N,-v),0.),3.);al+=al*rim*.5;}
      float nl=max(dot(N,uSun)*(uGun>.5?1.:.85)+(uGun>.5?0.:.15),0.);vec3 h=normalize(uSun-v);float s=pow(max(dot(N,h),0.),sp)*gl;vec3 r=reflect(v,N);float fr=.25+.75*pow(1.-max(dot(N,-v),0.),4.);
      vec3 k=al*(uSunCol*nl*sh+amb(N))+uSunCol*s*sh*(uGun>.5?mix(vec3(1),al*3.,step(.85,mt)*.3):vec3(.6));
      if(env>0.){vec3 R=r.y>0.?skyBase(r):mix(uGnd*.5,uHor*.6,smoothstep(-.5,0.,r.y));k+=R*env*fr*(mt>.85?mix(vec3(.55),al*2.2,.5):vec3(.5));}
      outC=vec4(tone(uGun>.5?k:fogit(k,w)),1);}`];
  S.skinS = [SKIN_V + `gl_Position=uVP*vec4(w,1);}`, `void main(){}`];
  const BIRD_V = COMMON + ATTR + `uniform vec3 uWing;out vec3 w;out vec3 n;out vec4 c;out float mt;
    void main(){vec3 f=normalize(aI1.xyz),u=aI2.xyz;vec3 r=normalize(cross(f,u));u=cross(r,f);vec3 p=aPos,nn=aNrm.xyz;mt=aNrm.w;
      if(mt>.5){float s=sign(p.x),d=max(abs(p.x)-uWing.x,0.),fo=aI2.w;float in_=min(d,uWing.z),ou=max(d-uWing.z,0.);float a=aI1.w*(1.-fo),b=a+aI3.x*(1.-fo);
        float hx=in_*cos(a)+ou*cos(b),hy=in_*sin(a)+ou*sin(b);
        vec3 fl=vec3(s*(uWing.x+.25*in_*.2+ou*.02+.006),p.y-.25*in_-.02*ou,p.z*.75+ou*.5+in_*.15);vec3 op=vec3(s*(uWing.x+hx*(1.-aI3.y*.25)),p.y+hy,p.z+ou*aI3.y*.55);p=mix(op,fl,fo);float an=d>uWing.z?b:a;nn=mix(vec3(-s*sin(an)*nn.y,cos(an)*nn.y,0),vec3(s*.9,.4,0),fo);}
      p*=aI0.w;w=aI0.xyz+r*p.x+u*p.y-f*p.z;n=r*nn.x+u*nn.y-f*nn.z;c=aCol*aCol;`;
  S.bird = [BIRD_V + `gl_Position=uVP*vec4(w,1);}`, FRAG + `in vec3 w;in vec3 n;in vec4 c;in float mt;uniform float uClip;
    void main(){if(w.y<uClip)discard;vec3 N=normalize(n),v=normalize(w-uCam);float sh=shadow(w,N);float nl=dot(N,uSun);float back=pow(max(dot(v,uSun),0.),3.);vec3 al=c.rgb*(.88+.24*vn(w.xz*160.+w.y*90.));
      vec3 k=al*(uSunCol*max(nl*.85+.15,0.)*sh+amb(N)*1.1)+al*uSunCol*back*mt*.6+uSunCol*pow(max(dot(N,normalize(uSun-v)),0.),30.)*.12*sh;outC=vec4(tone(fogit(k,w)),1);}`];
  S.birdS = [BIRD_V + `gl_Position=uVP*vec4(w,1);}`, `void main(){}`];
  S.water = [COMMON + `in vec3 aPos;out vec3 w;uniform float uWater;void main(){w=vec3(uCam.x+aPos.x*330.,uWater,uCam.z+aPos.z*330.);gl_Position=uVP*vec4(w,1);}`, FRAG + HTEX + `
    in vec3 w;uniform sampler2D uRefl;uniform float uReflOn;uniform vec2 uRes;uniform vec3 uWCol;uniform vec4 uRip[8];
    vec2 grad(vec2 p){float e=.06;float a=fbm(p),b=fbm(p+vec2(e,0)),c=fbm(p+vec2(0,e));return vec2(a-b,a-c)/e;}
    void main(){vec3 v=w-uCam;float l=length(v);v/=l;vec2 g=grad(w.xz*.9+uTime*vec2(.13,.08))*.055+grad(w.xz*2.7-uTime*vec2(.17,-.1))*.025*exp(-l*.05);
      for(int i=0;i<8;i++){vec4 r=uRip[i];if(r.w<=0.)continue;vec2 d=w.xz-r.xy;float q=length(d),t=uTime-r.z,R=t*1.5;float a=r.w*exp(-t*1.1)*exp(-abs(q-R)*2.6)*smoothstep(0.,.3,t)/(1.+q*.25);g+=d/max(q,.05)*sin((q-R)*11.)*a*.28;}
      vec3 n=normalize(vec3(g.x,1,g.y));vec3 r=reflect(v,n);r.y=abs(r.y)+.01;r=normalize(r);vec3 sky=skyBase(r);
      if(uReflOn>.5){vec2 uv=gl_FragCoord.xy/uRes+n.xz*vec2(.10,.16)/(1.+l*.03);vec4 t=texture(uRefl,clamp(uv,.002,.998));vec3 q=pow(t.rgb,vec3(2.2));q=q*(.14+.59*q)/max(vec3(.03),(2.51-2.43*q*.9)*.9);sky=mix(sky,pow(t.rgb,vec3(2.2))*1.15,.92);}
      float f=.05+.95*pow(1.-max(dot(-v,n),0.),4.2);float h=hmap(w.xz).x,dp=clamp((w.y-h)*1.6,0.,1.);vec3 bed=mix(vec3(.16,.13,.08),uWCol,dp);float sh=shadow(w,vec3(0,1,0));
      vec3 k=mix(bed*(uSunCol*.35*sh+uAmb),sky,clamp(f,0.,1.));k+=uSunCol*pow(max(dot(normalize(vec3(r.x,r.y,r.z)),uSun),0.),380.)*3.5*sh;outC=vec4(tone(fogit(k,w)),smoothstep(0.,.07,w.y-h));}`];
  S.part = [COMMON + `in vec3 aPos;in vec4 aI0;in vec4 aI1;in vec4 aI2;out vec2 q;out vec4 c;out float ty;uniform vec3 uRt,uUp;
    void main(){q=aPos.xy;float a=aI2.x,cs=cos(a),sn=sin(a);vec2 p=vec2(cs*q.x-sn*q.y,sn*q.x+cs*q.y);if(aI2.y>.5&&aI2.y<1.5)p=vec2(cs*q.x*.34-sn*q.y,(sn*q.x*.34+cs*q.y)*(.35+.65*abs(cos(a*1.7))));vec3 w=aI0.xyz+(uRt*p.x+uUp*p.y)*aI0.w;c=aI1;ty=aI2.y;gl_Position=uVP*vec4(w,1);}`, FRAG + `
    in vec2 q;in vec4 c;in float ty;void main(){float r=length(q),a;if(ty<.5)a=smoothstep(1.,.0,r)*.8;else if(ty<1.5)a=smoothstep(1.,.8,r);else if(ty<2.5)a=smoothstep(1.,.5,r);else a=pow(max(1.-r,0.),2.);if(ty>2.5){outC=vec4(c.rgb,a*c.a);return;}outC=vec4(tone(c.rgb*(uSunCol*.55+uAmb)),a*c.a);}`];

  BH.Renderer = class {
    constructor(canvas) {
      this.canvas = canvas; this.G = new BH.GL(canvas); const gl = this.gl = this.G.gl; this.P = {};
      for (const k in S) this.P[k] = this.G.program(S[k][0], S[k][1]);
      gl.vertexAttrib4f(7, 0, 0, 255, 0); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const g = this.G, grid = new BH.MB(), N = 128; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) grid.v([i / N * 2 - 1, 0, j / N * 2 - 1], [0, 1, 0], [0, 0, 0]); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; grid.quad(a, a + 1, a + N + 2, a + N + 1); } this.grid = g.mesh(grid);
      const q = new BH.MB(); q.quad(q.v([-1, 0, -1], [0, 1, 0], [0, 0, 0]), q.v([1, 0, -1], [0, 1, 0], [0, 0, 0]), q.v([1, 0, 1], [0, 1, 0], [0, 0, 0]), q.v([-1, 0, 1], [0, 1, 0], [0, 0, 0])); this.plane = g.mesh(q);
      const bb = new BH.MB(); bb.quad(bb.v([-1, -1, 0], [0, 0, 1], [0, 0, 0]), bb.v([1, -1, 0], [0, 0, 1], [0, 0, 0]), bb.v([1, 1, 0], [0, 0, 1], [0, 0, 0]), bb.v([-1, 1, 0], [0, 0, 1], [0, 0, 0])); this.bill = g.mesh(bb, [4, 4, 4]); this.partData = new Float32Array(600 * 12);
      const gr = new BH.MB(); for (let b = 0; b < 10; b++) { const ys = [0, .4, .74, 1]; let pr = null; ys.forEach((y, i) => { if (i === 3) { const t = gr.v([0, y, b], [0, 1, 0], [0, 0, 0]); gr.tri(pr[0], pr[1], t); return; } const a = [gr.v([-1, y, b], [0, 1, 0], [0, 0, 0]), gr.v([1, y, b], [0, 1, 0], [0, 0, 0])]; if (pr) gr.quad(pr[0], pr[1], a[1], a[0]); pr = a; }); } this.grassMB = gr;
      this.htex = gl.createTexture(); this.birdM = {}; this.empty = gl.createVertexArray(); this.setQuality('med');
    }
    setQuality(q) {
      const gl = this.gl, T = this.T = { low: { dpr: 1, sh: 1024, refl: 0, near: 3600, far: 2400, tree: .6, lod: [22, 120] }, med: { dpr: 1.5, sh: 1536, refl: .4, near: 7000, far: 5200, tree: .85, lod: [34, 170] }, high: { dpr: 2, sh: 2048, refl: .5, near: 13000, far: 10000, tree: 1, lod: [52, 240] } }[q]; this.q = q; this.scale = 1;
      if (this.sh) { gl.deleteTexture(this.sh.t); gl.deleteFramebuffer(this.sh.f); }
      const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, T.sh, T.sh); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.sh = { t, f, n: T.sh };
      const r = BH.rng(11), mk = (o, n) => { this.G.free(this[o]); this[o] = this.G.mesh(this.grassMB, [4]); const d = new Float32Array(n * 4); for (let i = 0; i < d.length; i++) d[i] = r(); this.G.inst(this[o], d); }; mk('gNear', T.near); mk('gFar', T.far); this.rw = 0; if (this.world) this.setWorld(this.world);
    }
    resize() {
      const c = this.canvas, d = Math.min(window.devicePixelRatio || 1, this.T.dpr) * this.scale, w = Math.max(2, Math.round(c.clientWidth * d)), h = Math.max(2, Math.round(c.clientHeight * d)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      if (this.T.refl && this.world && this.world.R.water !== undefined) { const gl = this.gl, rw = Math.round(w * this.T.refl), rh = Math.round(h * this.T.refl); if (rw !== this.rw || rh !== this.rh) { this.rw = rw; this.rh = rh; if (this.rf) { gl.deleteFramebuffer(this.rf.f); gl.deleteTexture(this.rf.t); gl.deleteRenderbuffer(this.rf.d); } const t = gl.createTexture(), f = gl.createFramebuffer(), dd = gl.createRenderbuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.bindRenderbuffer(gl.RENDERBUFFER, dd); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dd); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.rf = { t, f, d: dd }; } }
    }
    bird(id) { if (!this.birdM[id]) { const mb = BH.birdMesh(BH.SPECIES[id]), m = this.G.mesh(mb, [4, 4, 4, 4]); m.wing = mb.shoulder; m.data = new Float32Array(90 * 16); this.birdM[id] = m; } return this.birdM[id]; }
    setWorld(w) {
      const gl = this.gl; if (this.world && this.world !== w) for (const f of this.world.flora) for (const v of f.v) { this.G.free(v.near); this.G.free(v.far); }
      if (this.world !== w) for (const f of w.flora) for (const v of f.v) { v.near = this.G.mesh(v.mb, [4, 2]); v.far = this.G.mesh(v.mb.far || v.mb, [4, 2]); v.nb = new Float32Array(v.pos.length / 6 * 6); v.fb = new Float32Array(v.nb.length); delete v.mb; }
      this.world = w; gl.bindTexture(gl.TEXTURE_2D, this.htex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 257, 257, 0, gl.RGBA, gl.FLOAT, w.map); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      this.rw = 0;
    }
    common(pr, cam, vp) { const g = this.G, L = this.light; g.use(pr); g.set('uCam', cam); g.set('uVP', vp); g.set('uSun', L.sun); g.set('uSunCol', L.sunCol); g.set('uZen', L.zen); g.set('uHor', L.hor); g.set('uAmb', L.amb); g.set('uGnd', L.gnd); g.set('uFog', L.fog); g.set('uTime', this.time); g.set('uShadow', 0); g.set('uSM', this.SM); g.set('uShOn', this.shOn); g.set('uH', 1); g.set('uCell', BH.CELL); g.set('uWater', this.world.R.water === undefined ? -99 : this.world.R.water); g.set('uClip', -99); }
    grassU(pr) { const g = this.G, q = this.world.R.grass; g.set('uG0', BH.hex(q.c0)); g.set('uG1', BH.hex(q.c1)); g.set('uG2', BH.hex(q.c2)); g.set('uRows', q.rows ? 1 : 0); g.set('uGH', q.h); g.set('uGW', q.w); g.set('uBend', q.bend); g.set('uHeather', q.heather ? 1 : 0); g.set('uHeads', q.heads ? 1 : 0); }
    cull(cam) {
      const f = [Math.sin(cam.yaw), -Math.cos(cam.yaw)], half = Math.atan(Math.tan(cam.fov / 2) * Math.max(1, this.asp)) + .12, cs = Math.cos(Math.min(half, 1.5)), [a, b] = this.T.lod, keep = this.T.tree;
      for (const F of this.world.flora) for (const v of F.v) { let n = 0, m = 0; const p = v.pos, lim = F.small ? b * .42 : 400, na = F.small ? a * .7 : a; for (let i = 0; i < p.length; i += 6) { const x = p[i] - cam.pos[0], z = p[i + 2] - cam.pos[2], d = Math.hypot(x, z); if (d > lim || (F.small || d > 60) && p[i + 5] > keep) continue; if (d > 16 && (x * f[0] + z * f[1]) / d < cs && d > 34) continue; if (d < na) { v.nb.set(p.subarray(i, i + 6), n); n += 6; } else if (!(d > 16 && (x * f[0] + z * f[1]) / d < cs)) { v.fb.set(p.subarray(i, i + 6), m); m += 6; } } this.G.inst(v.near, v.nb, n / 6); this.G.inst(v.far, v.fb, m / 6); }
    }
    flora(nearOnly) { for (const F of this.world.flora) for (const v of F.v) { this.G.draw(v.near); if (!nearOnly) this.G.draw(v.far); } }
    birdInst(birds) { for (const k in this.birdM) this.birdM[k].count = 0; const by = {}; for (const b of birds) (by[b.sp] = by[b.sp] || []).push(b); for (const k in by) { const m = this.bird(k), D = m.data, L = by[k]; let n = 0; for (const b of L) { if (n >= 90) break; const o = n++ * 16; D[o] = b.p[0]; D[o + 1] = b.p[1]; D[o + 2] = b.p[2]; D[o + 3] = b.s; D[o + 4] = b.f[0]; D[o + 5] = b.f[1]; D[o + 6] = b.f[2]; D[o + 7] = b.flap || 0; D[o + 8] = b.u[0]; D[o + 9] = b.u[1]; D[o + 10] = b.u[2]; D[o + 11] = b.fold || 0; D[o + 12] = b.flap2 || 0; D[o + 13] = b.sweep || 0; } this.G.inst(m, D, n); } }
    birds() { for (const k in this.birdM) { const m = this.birdM[k]; if (!m.count) continue; this.G.set('uWing', m.wing); this.G.draw(m); } }
    skins(list) { for (const s of list) { this.G.set('uB', s.bones); this.G.set('uGun', s.gun ? 1 : 0); this.G.set('uEngrave', s.engrave ? 1 : 0); this.G.set('uWet', s.wet || 0); this.G.draw(s.mesh); } }

    render(sc) {
      const gl = this.gl, g = this.G, w = this.world, R = w.R, cam = sc.cam; if (gl.isContextLost()) return; this.time = sc.time; this.light = sc.light; this.resize();
      const W = this.canvas.width, H = this.canvas.height; this.asp = W / H;
      const cp = Math.cos(cam.pitch), f = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp], r0 = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)], u0 = V.cross(r0, f), rl = cam.roll || 0, up = V.add(V.mul(u0, Math.cos(rl)), V.mul(r0, Math.sin(rl)));
      const view = M.view(cam.pos, f, up), proj = M.persp(cam.fov, this.asp, .08, 700), vp = M.mul(proj, view); this.vp = vp;
      // keep a little sub-pixel view centre shift for menus
      if (sc.shift) { const q = M.id(); q[12] = sc.shift[0]; q[13] = sc.shift[1]; vp.set(M.mul(q, vp)); }
      this.cull(cam); this.birdInst(sc.birds);
      gl.activeTexture(gl.TEXTURE0); gl.disable(gl.BLEND);
      // shadows
      { const s = 46, c = V.mad(cam.pos, [Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)], 24), sf = V.mul(this.light.sun, -1), sv = M.view([0, 0, 0], sf, [0, 1, 0]), q = M.pt(sv, c), tx = 2 * s / this.sh.n; q[0] = Math.round(q[0] / tx) * tx; q[1] = Math.round(q[1] / tx) * tx; const sp = M.ortho(s, -130, 130); this.SM = M.mul(sp, M.mul(M.trans(-q[0], -q[1], -q[2]), sv)); this.shOn = 1 / this.sh.n;
        g.tex(0, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.sh.f); gl.viewport(0, 0, this.sh.n, this.sh.n); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); g.tex(1, this.htex);
        this.common(this.P.floraS, cam.pos, this.SM); this.flora(); this.common(this.P.birdS, cam.pos, this.SM); this.birds(); this.common(this.P.skinS, cam.pos, this.SM); this.skins(sc.skins); gl.disable(gl.POLYGON_OFFSET_FILL); }
      g.tex(1, this.htex); g.tex(0, this.sh.t);
      const sky = (v, c) => { this.common(this.P.sky, c, v); g.set('uIVP', invert(v)); g.set('uClouds', R.clouds); g.set('uRidge', R.ridge); g.set('uRidgeCol', R.ridgeCol); gl.bindVertexArray(this.empty); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true); };
      const refl = R.water !== undefined && this.T.refl && this.rf;
      if (refl) { const mir = M.id(); mir[5] = -1; mir[13] = 2 * R.water; const rv = M.mul(vp, mir), rc = [cam.pos[0], 2 * R.water - cam.pos[1], cam.pos[2]]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.rf.f); gl.viewport(0, 0, this.rw, this.rh); gl.clear(gl.DEPTH_BUFFER_BIT);
        const rvC = M.mul(vp, mir); sky(rvC, rc); const sh = this.shOn; this.shOn = 0; for (const [p, fn] of [[this.P.flora, () => this.flora()], [this.P.bird, () => this.birds()], [this.P.skin, () => this.skins(sc.skins)]]) { this.common(p, rc, rv); g.set('uClip', R.water - .02); fn(); } this.shOn = sh; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(gl.DEPTH_BUFFER_BIT); sky(vp, cam.pos);
      this.common(this.P.skin, cam.pos, vp); this.skins(sc.skins); this.common(this.P.bird, cam.pos, vp); this.birds(); this.common(this.P.flora, cam.pos, vp); this.flora();
      this.common(this.P.terrain, cam.pos, vp); this.grassU(); g.set('uC', [Math.round(cam.pos[0]), Math.round(cam.pos[2])]); R.soil.forEach((c, i) => g.set('uS' + i, BH.hex(c))); g.set('uSnow', R.snow || -1); g.set('uLeaves', R.leaves ? 1 : 0); g.draw(this.grid);
      const nl = R.grass.tile || 33; this.common(this.P.grass, cam.pos, vp); this.grassU(); g.set('uClear', sc.clear || [0, 0, 0]); g.set('uL', nl); g.set('uWide', R.grass.heather ? 1.3 : 1); g.set('uNear', 0); g.draw(this.gNear); g.set('uL', 130); g.set('uWide', 2.7); g.set('uNear', nl * .44); g.draw(this.gFar);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (R.water !== undefined) { this.common(this.P.water, cam.pos, vp); g.tex(2, refl ? this.rf.t : this.htex); g.set('uRefl', 2); g.set('uReflOn', refl ? 1 : 0); g.set('uRes', [W, H]); g.set('uWCol', R.waterCol); g.set('uRip', sc.ripples); g.draw(this.plane); }
      if (sc.parts.length) { const D = this.partData; let n = 0; for (const p of sc.parts) { if (n >= 600) break; const o = n++ * 12; D[o] = p.p[0]; D[o + 1] = p.p[1]; D[o + 2] = p.p[2]; D[o + 3] = p.s; D[o + 4] = p.c[0]; D[o + 5] = p.c[1]; D[o + 6] = p.c[2]; D[o + 7] = p.a; D[o + 8] = p.r || 0; D[o + 9] = p.t || 0; } g.inst(this.bill, D, n); gl.depthMask(false); this.common(this.P.part, cam.pos, vp); g.set('uRt', V.norm(V.cross(f, up))); g.set('uUp', up); g.draw(this.bill); gl.depthMask(true); }
      gl.disable(gl.BLEND);
      if (sc.gun && sc.gun.length) { gl.clear(gl.DEPTH_BUFFER_BIT); const gp = M.persp(sc.gunFov || .95, this.asp, .02, 20); let gv = M.mul(gp, view); if (sc.gunShift) { const q = M.id(); q[12] = sc.gunShift[0]; q[13] = sc.gunShift[1]; gv = M.mul(q, gv); } this.common(this.P.skin, cam.pos, gv); if (sc.gunSun) { g.set('uSun', sc.gunSun); g.set('uShOn', 0); g.set('uAmb', [.75, .78, .84]); } this.skins(sc.gun); }
      gl.bindVertexArray(null);
    }
  };
  function invert(m) { const inv = new Float32Array(16), a = m; const s0 = a[0] * a[5] - a[4] * a[1], s1 = a[0] * a[6] - a[4] * a[2], s2 = a[0] * a[7] - a[4] * a[3], s3 = a[1] * a[6] - a[5] * a[2], s4 = a[1] * a[7] - a[5] * a[3], s5 = a[2] * a[7] - a[6] * a[3], c5 = a[10] * a[15] - a[14] * a[11], c4 = a[9] * a[15] - a[13] * a[11], c3 = a[9] * a[14] - a[13] * a[10], c2 = a[8] * a[15] - a[12] * a[11], c1 = a[8] * a[14] - a[12] * a[10], c0 = a[8] * a[13] - a[12] * a[9], d = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
    inv[0] = (a[5] * c5 - a[6] * c4 + a[7] * c3) * d; inv[1] = (-a[1] * c5 + a[2] * c4 - a[3] * c3) * d; inv[2] = (a[13] * s5 - a[14] * s4 + a[15] * s3) * d; inv[3] = (-a[9] * s5 + a[10] * s4 - a[11] * s3) * d; inv[4] = (-a[4] * c5 + a[6] * c2 - a[7] * c1) * d; inv[5] = (a[0] * c5 - a[2] * c2 + a[3] * c1) * d; inv[6] = (-a[12] * s5 + a[14] * s2 - a[15] * s1) * d; inv[7] = (a[8] * s5 - a[10] * s2 + a[11] * s1) * d; inv[8] = (a[4] * c4 - a[5] * c2 + a[7] * c0) * d; inv[9] = (-a[0] * c4 + a[1] * c2 - a[3] * c0) * d; inv[10] = (a[12] * s4 - a[13] * s2 + a[15] * s0) * d; inv[11] = (-a[8] * s4 + a[9] * s2 - a[11] * s0) * d; inv[12] = (-a[4] * c3 + a[5] * c1 - a[6] * c0) * d; inv[13] = (a[0] * c3 - a[1] * c1 + a[2] * c0) * d; inv[14] = (-a[12] * s3 + a[13] * s1 - a[14] * s0) * d; inv[15] = (a[8] * s3 - a[9] * s1 + a[10] * s0) * d; return inv; }
})();
