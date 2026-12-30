/* Santiago a Bordo · GeoIAN · efectos visuales: 12 técnicas con interruptor propio y tres niveles de calidad.
   Todo se genera por código: no hay fotos ni texturas de terceros. */
import * as THREE from '../lib/three.module.min.js';
export const EF = [
  ['Ruido procedural', 'Procedural noise', 'Manchas y grano en suelo, asfalto y muros'],
  ['Relieve de superficie', 'Normal mapping', 'Marcos de ventana, ladrillo, hojas y laderas'],
  ['Mapa de rugosidad', 'Roughness map', 'Vidrio y carrocería brillan; el muro queda mate'],
  ['Oclusión ambiental', 'Ambient occlusion', 'Oscurece rincones y la base de los edificios'],
  ['Sombras suaves del sol', 'Soft directional shadows', 'Apoya cada objeto en el suelo'],
  ['Luz a través de las hojas', 'Subsurface scattering', 'Aproximación: follaje encendido a contraluz'],
  ['Reflejo en el agua', 'Planar reflection', 'Lagunas y río reflejan el cielo; en nivel alto, también la ciudad'],
  ['Cáusticas', 'Water caustics', 'Líneas de luz en el fondo de aguas bajas'],
  ['Filo de luz', 'Fresnel rim light', 'Separa tu vehículo del fondo'],
  ['Bruma del valle', 'Volumetric fog', 'Más densa abajo y encendida hacia el sol'],
  ['Resplandor', 'Emissive bloom', 'Ventanas, focos y semáforos de noche'],
  ['Color de cine', 'ACES filmic tone mapping', 'Equilibra luces fuertes y sombras']];
export const NIVEL = { alto: { post: 1, msaa: 4, ssao: 1, plano: 1, rayos: 1, pr: 1.75 }, medio: { post: 1, msaa: 2, ssao: 0, plano: 0, rayos: 1, pr: 1.25 }, celular: { post: 0, msaa: 0, ssao: 0, plano: 0, rayos: 0, pr: 1.5 } };

// ruido de 256 × 256 que se repite sin costura: R manchas, G grano, BA pendiente (para el relieve)
export function texRuido() {
  const N = 256, h = (x, y, s) => { let t = Math.imul(x * 374761393 + y * 668265263 + s * 1274126177, 1103515245); t ^= t >>> 13; t = Math.imul(t, 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const ru = (x, y, c, s) => { const u = x / N * c, v = y / N * c, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const q = (m, n) => h(m % c, n % c, s); return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const A = new Float32Array(N * N), B = new Float32Array(N * N), d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x; A[k] = ru(x, y, 6, 1) * .5 + ru(x, y, 13, 2) * .27 + ru(x, y, 29, 3) * .15 + ru(x, y, 61, 4) * .08; B[k] = ru(x, y, 64, 5) * .45 + ru(x, y, 128, 6) * .3 + h(x, y, 7) * .25; }
  const H = (x, y) => { const k = (y & 255) * N + (x & 255); return A[k] * 1.6 + B[k] * .35; }; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x; d[4 * k] = Math.max(0, Math.min(255, (A[k] - .5) * 420 + 128)); d[4 * k + 1] = Math.max(0, Math.min(255, (B[k] - .5) * 330 + 128)); d[4 * k + 2] = Math.max(0, Math.min(255, 128 + (H(x - 1, y) - H(x + 1, y)) * 420)); d[4 * k + 3] = Math.max(0, Math.min(255, 128 + (H(x, y - 1) - H(x, y + 1)) * 420)); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// ---- trozos de sombreador compartidos
const PV = 'varying vec3 vP;', PV2 = `{vec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
wq=instanceMatrix*wq;
#endif
vP=(modelMatrix*wq).xyz;}`;
export const PF = `uniform vec4 uLam[20];uniform float uMoj,uCi;uniform sampler2D uRu;uniform vec3 uSol,uSolC,uCa,uCb,uFaroD;uniform float uE[12],uT,uNoche;uniform vec4 uFaro;varying vec3 vP;
vec4 ru(vec2 p){return texture2D(uRu,p);}
vec3 cielo(vec3 r){vec3 k=mix(uCb,uCa,pow(clamp(r.y,0.,1.),.55));return r.y<0.?mix(uCb,vec3(.17,.16,.15)*(1.-uNoche*.85),smoothstep(0.,.14,-r.y)):k;}
float faro(vec3 p){if(uFaro.w<.01)return 0.;vec3 d=p-uFaro.xyz;float l=length(d);return smoothstep(.84,.99,dot(d/l,uFaroD))*exp(-l*.035)*smoothstep(1.,6.,l)*uFaro.w;}
vec3 lamp(vec3 p){float s=0.;if(uMoj<.5)return vec3(0.);for(int i=0;i<20;i++){vec3 d=p-uLam[i].xyz;d.y*=.55;s+=uLam[i].w/(1.+dot(d,d)*.085)*smoothstep(15.,5.,length(d));}return vec3(1.,.66,.32)*s;}
vec3 haMundo(vec3 n){return normalize((vec4(n,0.)*viewMatrix).xyz);}
vec3 haVista(vec3 n){return normalize((viewMatrix*vec4(n,0.)).xyz);}
`;
const comun = (s, U) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PV).replace('#include <project_vertex>', PV2 + '\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PF); };
const pon = (s, a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('sombreador: falta ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
const FARO = 'outgoingLight+=diffuseColor.rgb*(vec3(1.,.93,.78)*faro(vP)*2.6+lamp(vP)*3.2);';

export function matSuelo(s, U, mk, nat = 0) {                         // relieve lejano y suelo de cada tesela
  comun(s, U); const ag = !!mk; if (ag) { s.uniforms.uMk = { value: mk }; s.uniforms.uNat = { value: nat }; }
  pon(s, '#include <common>', `#include <common>\nfloat hh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nuniform sampler2D uMando,uRef,uDet;uniform float uMandoA,uRefA;uniform vec4 uDetE;uniform vec4 uExt;uniform mat4 uRefM;${ag ? 'uniform sampler2D uMk;uniform vec4 uNat;' : ''}`);
  pon(s, '#include <map_fragment>', `#include <map_fragment>
vec2 vW=vec2(vP.x,-vP.z);float di=distance(cameraPosition,vP),ag=0.;vec3 on=vec3(0.,1.,0.);
{vec2 du=(vW-uDetE.xy)*uDetE.z,de=smoothstep(vec2(0.),vec2(.02),du)*smoothstep(vec2(0.),vec2(.02),1.-du);float dw=de.x*de.y*uDetE.w;vec3 dn=normalize(cross(dFdx(vP),dFdy(vP)));float pe=1.-abs(dn.y);
${ag ? 'dw*=(1.-texture2D(uMk,vMapUv).b)*clamp(mix(mix(uNat.x,uNat.y,vMapUv.x),mix(uNat.z,uNat.w,vMapUv.x),vMapUv.y)+smoothstep(.012,.05,pe),0.,1.);' : ''}
if(dw>.003){vec3 dt=texture2D(uDet,du).rgb;if(uE[0]>.5&&di<2600.){float cer=1.-smoothstep(500.,2600.,di),ve=smoothstep(.0,.05,dt.g-dt.r*.86);float q1=ru(vW/29.).r-.5,q2=ru(vW.yx/7.3).g-.5,q3=ru(vW/1.7).g-.5;dt*=1.+cer*(q1*.55+q2*.4+q3*.3);dt=mix(dt,dt*mix(vec3(1.2,1.12,.86),vec3(.62,.78,.5),step(.5,ru(vW/11.).r)),cer*ve*.5);}diffuseColor.rgb=mix(diffuseColor.rgb,dt,dw);}}
if(uE[0]>.5){float k=(1.-uMandoA)*${ag ? '1.' : '.35'},a=ru(vW/610.).r-.5,b=ru(vW.yx/97.+.31).r-.5,c=ru(vW/13.).r-.5,g=ru(vW/2.3).g-.5;diffuseColor.rgb*=1.+k*(a*.34+b*.26+c*.2+g*.3);diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.94,1.03,.93),vec3(1.07,.99,.90),clamp(.5+a*1.2+b,0.,1.)),k);}
${ag ? `vec4 mk=texture2D(uMk,vMapUv);if(uE[0]>.5&&uMandoA<.5){vec3 dc=diffuseColor.rgb;float se=smoothstep(.0,.03,dc.r-dc.g*.98)*mk.b;float lu=dot(dc,vec3(.33));vec2 ba=fract(vW/1.6);float ju=(1.-smoothstep(.0,.03,min(min(ba.x,1.-ba.x),min(ba.y,1.-ba.y))))*(1.-smoothstep(18.,70.,di)),lo=(hh2(floor(vW/1.6))-.5)*(1.-smoothstep(40.,150.,di));diffuseColor.rgb=mix(dc,mix(dc,vec3(lu)*vec3(.98,.95,.9),.6)*(.86+lo*.16-ju*.3),se);}if(uE[3]>.5)diffuseColor.rgb*=1.-mk.g*.62*(1.-uMandoA);ag=smoothstep(.3,.62,mk.r)*step(.5,uE[6])*(1.-uMandoA);
if(ag>0.){float f=1.-smoothstep(120.,700.,di);vec2 q=vP.xz;vec2 w=(ru(q/9.+uT*vec2(.011,.006)).ba+ru(q.yx/4.1-uT*vec2(.013,.019)).ba-1.004)*.34*f;on=normalize(vec3(w.x,1.,w.y));float ho=smoothstep(.5,1.,mk.r);vec3 fo=mix(vec3(.30,.27,.18),vec3(.045,.10,.105),ho);if(uE[7]>.5){float a1=ru(q/6.3+uT*vec2(.021,-.012)+w*.2).r,b1=ru(q/5.1-uT*vec2(.017,.02)+.37).r;fo+=pow(1.-min(1.,abs(a1-b1)*2.4),14.)*uSolC*vec3(.8,1.,.85)*.34*f*(1.-ho*.75);}diffuseColor.rgb=mix(diffuseColor.rgb,fo,ag);}` : ''}
if(uMandoA>0.){vec2 q=(vW-uExt.xy)/(uExt.zw-uExt.xy);vec4 o=texture2D(uMando,q);diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.62,uMandoA),o.rgb,o.a*uMandoA);}`);
  pon(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(uE[1]>.5&&uMandoA<.5){vec3 nw=haMundo(normal);float pe=1.-nw.y;vec2 w=(ru(vW/3.7).ba-.502)*.5*(1.-smoothstep(30.,140.,di))+(ru(vW/260.).ba+ru(vW.yx/83.).ba-1.004)*(.12+pe*3.2);normal=haVista(nw+vec3(w.x,0.,-w.y)*(1.-ag));}`);
  pon(s, '#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.74,.48)*uNoche*.16*(1.-ag);');
  pon(s, '#include <opaque_fragment>', `${FARO}
if(ag>0.){vec3 V=normalize(cameraPosition-vP),R=reflect(-V,on);R.y=abs(R.y);float F=.035+.965*pow(1.-max(dot(on,V),0.),5.);vec3 rf=cielo(R);if(uRefA>.5){vec4 p=uRefM*vec4(vP,1.);vec2 u=p.xy/p.w+on.xz*.09;vec2 e=smoothstep(vec2(0.),vec2(.05),u)*smoothstep(vec2(0.),vec2(.05),1.-u);rf=mix(rf,texture2D(uRef,u).rgb,e.x*e.y);}
rf+=uSolC*pow(max(dot(R,uSol),0.),420.)*5.;outgoingLight=mix(outgoingLight,rf,ag*clamp(F*1.5+.06,0.,1.));}
#include <opaque_fragment>`);
}
export function matMuro(s, U) {                              // edificios
  comun(s, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 muro;varying vec2 vM;varying float vK;').replace('#include <color_vertex>', 'vColor=pow(color.rgb,vec3(2.2));vK=color.a*255.;vM=muro;').replace('#include <color_pars_vertex>', 'varying vec3 vColor;');
  pon(s, '#include <common>', `#include <common>
varying vec2 vM;varying float vK;uniform float uCal;float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float caja(vec2 f,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return q.x*q.y;}`);
  pon(s, '#include <color_pars_fragment>', 'varying vec3 vColor;');
  pon(s, '#include <color_fragment>', `vec3 mc=vColor,luz=vec3(0.),shopL=vec3(0.);float n=0.,lejos=1.,r=0.,k=floor(vK+.5),loc=0.;if(k>4.5){loc=1.;k=3.;}float dCam=distance(cameraPosition,vP);vec3 tgw=normalize(vec3(1e-5)+cross(vec3(0.,1.,0.),normalize(cross(dFdx(vP),dFdy(vP)))));vec2 rel=vec2(0.);bool muro=vK>.5&&vM.y>-1.;
if(uE[0]>.5){if(muro){float a=ru(vM/vec2(23.,17.)).r-.5,b=ru(vec2(vM.x/5.,vM.y/47.)).r-.5,g=ru(vM/1.9).g-.5;mc*=1.+a*.22+b*.2+g*.13;}else{float a=ru(vP.xz/19.).r-.5,g=ru(vP.xz/2.9).g-.5;mc*=1.+a*.42+g*.24;}}
if(muro){vec2 paso,A,B;if(k<1.5){paso=vec2(6.,4.5);A=vec2(.2,.62);B=vec2(.8,.8);}else if(k<2.5){paso=vec2(3.6,2.8);A=vec2(.3,.34);B=vec2(.7,.78);}else if(k<3.5){paso=vec2(3.1,3.);A=vec2(.18,.3);B=vec2(.82,.8);}else{paso=vec2(1.6,3.6);A=vec2(.05,.12);B=vec2(.95,.94);}
vec2 g=vM/paso,f=fract(g),id=floor(g),w=fwidth(g)*.7;n=caja(f,A,B,w);lejos=clamp(max(w.x,w.y)*1.6,0.,1.);float med=k<1.5?.11:k<2.5?.18:k<3.5?.32:.7;r=hh(id+floor(vColor.rg*91.));
if(uE[1]>.5&&k<3.5){float ce=1.-smoothstep(25.,75.,distance(cameraPosition,vP));if(vColor.r>vColor.b*2.1){vec2 q=vM/vec2(.42,.16);q.x+=step(1.,mod(q.y,2.))*.5;vec2 z=fract(q);float ju=1.-smoothstep(.0,.12,min(min(z.x,1.-z.x)*2.6,min(z.y,1.-z.y)));mc*=1.+((hh(floor(q))-.5)*.3-ju*.28)*ce;rel+=vec2(0.,(step(.86,z.y)-step(z.y,.14))*.35)*ce;}vec2 d=(f-A)*paso,e=(B-f)*paso;float in1=step(0.,d.x)*step(0.,d.y)*step(0.,e.x)*step(0.,e.y);rel=rel*(1.-in1)+(ru(vM/1.3).ba-.502)*.55*ce*(1.-in1);rel+=vec2(1.-smoothstep(.0,.13,d.x)-(1.-smoothstep(.0,.13,e.x)),1.-smoothstep(.0,.13,d.y)-(1.-smoothstep(.0,.13,e.y)))*in1*1.1*(1.-lejos);}
n=mix(n,med,lejos);vec3 v=mix(vec3(.05,.075,.1),vec3(.2,.29,.37),r*.6);if(k>3.5)v=vColor*.55+vec3(.02,.05,.08)*r;
float det=(1.-smoothstep(45.*uCal,120.*uCal,dCam))*(1.-lejos),hz2=hh(id*1.31+7.);
if(det>.01&&k>1.5){vec3 dw=normalize(vP-cameraPosition),nn=cross(tgw,vec3(0.,1.,0.));float dz=abs(dot(dw,nn));vec3 rd=vec3(dot(dw,tgw)*sign(dot(dFdx(vP),tgw)*dFdx(vM.x)+dot(dFdy(vP),tgw)*dFdy(vM.x)),dw.y,max(dz,.05)),ro=vec3(f*paso,0.),bx=vec3(paso,k>3.5?6.:3.6);vec3 tt=(step(0.,rd)*bx-ro)/(rd+vec3(1e-4));float tm=min(tt.x,min(tt.y,tt.z));vec3 hp=ro+rd*tm;
vec3 pa=mix(vec3(.62,.55,.44),mix(vec3(.45,.5,.55),vec3(.6,.42,.33),hz2),step(.5,r)),c3=tm==tt.z?pa*(.8+.2*step(.5,fract(hp.x*.7+r))):tm==tt.x?pa*.72:rd.y>0.?vec3(.7):vec3(.26,.18,.12);if(tm==tt.z){vec2 mu=abs(hp.xy-vec2(paso.x*(.3+.4*r),paso.y*.28))-vec2(.55,.42);if(max(mu.x,mu.y)<0.)c3=mix(vec3(.3,.18,.12),vec3(.2,.3,.36),hz2);}
c3*=.20*exp(-hp.z*.2)*(1.-uNoche*.75);float cu=step(.45,hz2)*max(step(B.y-(B.y-A.y)*(.15+.7*fract(r*5.3))*step(.6,r),f.y),step(.5,abs(f.x-(A.x+B.x)*.5)/(B.x-A.x)*(1.4+r)));vec3 co=mix(vec3(.62,.6,.55),vec3(.5,.42,.36),step(.75,r))*(.42+.12*sin(vM.x*34.))*(1.-uNoche*.7);c3=mix(c3,co,cu*step(k,3.5));v=mix(v,c3+vec3(.012,.018,.024),det);
vec2 ce2=abs(f-(A+B)*.5)*paso;float mar=max(1.-smoothstep(.02,.05,ce2.x),step(k,2.5)*(1.-smoothstep(.02,.045,abs(f.y-mix(A.y,B.y,.68))*paso.y)));if(k>3.5)mar=max(1.-smoothstep(.03,.06,min(f.x,1.-f.x)*paso.x),1.-smoothstep(.03,.06,min(f.y,1.-f.y)*paso.y));vec2 bo=min(f-A,B-f)*paso;mar=max(mar,1.-smoothstep(.04,.07,min(bo.x,bo.y)));vec3 mc2=k>3.5?vec3(.2,.22,.24):mix(vec3(.72,.7,.66),vec3(.16,.13,.11),step(.55,fract(vColor.r*37.)));v=mix(v,mc2,mar*det*n);
if(k<2.5){float re=max(1.-smoothstep(.008,.02,abs(fract(vM.x*7.)-.5)/7.),1.-smoothstep(.012,.028,abs(f.y-.5)*paso.y));v=mix(v,vec3(.07),re*det*n*step(.35,fract(vColor.g*53.)));}}
if(k<2.5&&k>1.5&&vM.y<2.5&&vM.y>0.&&r<.24){vec2 pu=abs(f-vec2(.5,0.))*paso;if(pu.x<.52&&vM.y<2.15){vec3 pc=mix(vec3(.23,.11,.055),mix(vec3(.08,.16,.13),vec3(.3,.07,.05),hz2),step(.5,hz2));pc*=.8+.35*step(.06,abs(fract(vM.y*1.35)-.5))*step(.1,abs(pu.x-.26));v=mix(v,pc,1.-lejos);n=max(n,1.-lejos);}}
if(k>2.5&&k<3.5){float pl=step(.55,fract(vColor.b*41.));float ant=smoothstep(.0,.03,f.y)*(1.-smoothstep(.2,.24,f.y));mc=mix(mc,mc*vec3(.80,.83,.88),ant*pl*(1.-lejos));if(uE[1]>.5&&hz2>.8&&f.x<.13&&f.x>.03&&f.y>.32&&f.y<.52)mc=mix(mc,vec3(.55)*(.7+.3*step(.5,fract(f.y*60.))),det);}
if(loc>.5&&vM.y<4.1&&vM.y>-.5){float bw=4.3,ix=floor(vM.x/bw),h1=hh(vec2(ix,floor(vColor.r*83.))),h2=hh(vec2(ix+9.,3.)),fx=fract(vM.x/bw)*bw,ab=step(.62-.5*(1.-uNoche),h1);vec3 s1=mix(vec3(.72,.1,.08),vec3(.06,.2,.5),step(.25,h2));s1=mix(s1,vec3(.85,.55,.07),step(.45,h2));s1=mix(s1,vec3(.07,.33,.2),step(.62,h2));s1=mix(s1,vec3(.8),step(.78,h2));float w2=fwidth(vM.y)+.01,le=smoothstep(2.95-w2,2.95+w2,vM.y)*(1.-smoothstep(3.7-w2,3.7+w2,vM.y)),lt=step(.32,fract(vM.x*1.9))*step(3.14,vM.y)*step(vM.y,3.5)*step(.7,fx)*step(fx,bw-.7)*step(.35,hh(vec2(floor(vM.x*1.9),ix)));vec2 q8=vM*vec2(3.3,1.9),i8=floor(q8),f8=fract(q8);float h8=hh(i8),fi8=clamp(1.-max(fwidth(q8.x),fwidth(q8.y))*1.4,0.,1.);
vec3 vit=mix(vec3(.05,.042,.035),vec3(.15,.12,.085),clamp(vM.y/2.9,0.,1.)),me8=.05+.26*vec3(h8,hh(i8+3.),hh(i8+5.));vit=mix(vit,me8,step(f8.y,.3+.45*h8)*step(.1,f8.x)*step(.28,h1*.4+h8)*fi8*.8);vit=mix(vit,vec3(.16,.13,.1),step(.93,f8.y)*fi8);
float pu8=step(abs(fx-2.55),.5),ma8=max(max(smoothstep(.05,.02,abs(fx-1.99)),smoothstep(.05,.02,abs(fx-3.1))),smoothstep(.05,.02,abs(vM.y-2.3)));vit=mix(vit,vec3(.045,.05,.055),pu8*step(vM.y,2.3)*.75);vit=mix(vit,vec3(.42,.43,.44),ma8*fi8);vit=mix(vit,mc*.55,step(vM.y,.42)*(1.-pu8));
vec3 co=mix(vec3(.3,.31,.33)*(.72+.28*step(.35,fract(vM.y*7.))),vit,ab);float pi=step(fx,.28)+step(bw-.12,fx);vec3 b1=mix(co,s1*(1.-.0*lt),le);b1=mix(b1,mix(vec3(.9),vec3(.08),step(.78,h2)),le*lt*(1.-smoothstep(40.,130.,dCam)));b1=mix(b1,mc*.8,clamp(pi,0.,1.));b1=mix(b1,mc*.9,smoothstep(3.7-w2,3.7+w2,vM.y));float ce3=1.-smoothstep(240.,520.,dCam);mc=mix(mc,b1,ce3);n=mix(n,ab*(1.-le)*(1.-clamp(pi,0.,1.))*step(vM.y,2.95)*step(.42,vM.y)*.75,ce3);v=mc;rel*=1.-ce3;luz=vec3(0.);shopL=(ab*(1.-le)*.5+le*(.35+lt))*(1.-clamp(pi,0.,1.))*step(vM.y,3.7)*ce3*step(.3,h1)*mix(vec3(1.,.8,.55),s1*2.,le*.7);}
if(uE[3]>.5){float t=(B.y-f.y)*paso.y;v*=1.-.55*(1.-smoothstep(0.,.55,t))*(1.-lejos);mc*=1.-.35*(1.-lejos)*(1.-n)*smoothstep(-.22,-.02,(f.y-B.y)*0.-abs(f.y-A.y)*paso.y)*step(A.x,f.x)*step(f.x,B.x);}
mc=mix(mc,v,n);if(k>2.5&&k<3.5){float b=smoothstep(.0,.05+w.y,f.y)*(1.-smoothstep(.06,.1+w.y,f.y));mc*=1.-b*.16*(1.-lejos);}
if(uE[3]>.5)mc*=mix(.58,1.,smoothstep(-.5,3.6,vM.y));luz=mix(vec3(1.,.62,.27),vec3(1.,.80,.52),hh(id*1.7))*mix(n*step(k<2.5?.72:.62,r)*(.35+.8*hh(id+3.))*(1.+1.3*uE[10]),med*.42*step(.5,hh(floor(g/vec2(5.,3.))+7.)),lejos)*uNoche*(k<1.5?.25:1.);if(loc>.5&&vM.y<4.1)luz=vec3(0.);luz+=shopL*uNoche*1.5;}
diffuseColor.rgb*=mc;`);
  pon(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 nw=haMundo(normal);if(uE[1]>.5&&muro){vec3 tg=normalize(vec3(nw.z,0.,-nw.x)+1e-5);nw=normalize(nw+tg*rel.x+vec3(0.,rel.y,0.));normal=haVista(nw);}`);
  pon(s, '#include <emissivemap_fragment>', 'totalEmissiveRadiance+=luz;');
  pon(s, '#include <opaque_fragment>', `${FARO}
if(uE[2]>.5&&muro&&k>1.5){vec3 V=normalize(cameraPosition-vP),N=nw;N.xz+=(vec2(r,fract(r*7.3))-.5)*.05*(1.-lejos);N=normalize(N);vec3 R=reflect(-V,N);float F=(k>3.5?.24:.09)+.76*pow(1.-max(dot(N,V),0.),5.),as=fract(r*13.7);vec3 rf=cielo(R)*(R.y<.12?mix(.55,1.,smoothstep(-.05,.12,R.y)):1.);rf+=uSolC*(pow(max(dot(R,uSol),0.),mix(900.,120.,as))*7.+pow(max(dot(R,uSol),0.),14.)*.25);outgoingLight=mix(outgoingLight,rf,n*F);}
#include <opaque_fragment>`);
}
export function matCalle(s, U) {                             // calzada, veredas y demarcación
  comun(s, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 muro;varying vec2 vM;varying float vK;').replace('#include <color_vertex>', 'vColor=pow(color.rgb,vec3(2.2));vK=color.a*255.;vM=muro;').replace('#include <color_pars_vertex>', 'varying vec3 vColor;');
  pon(s, '#include <common>', '#include <common>\nvarying vec2 vM;varying float vK;'); pon(s, '#include <color_pars_fragment>', 'varying vec3 vColor;');
  pon(s, '#include <color_fragment>', `if(vK>.5&&fract(vM.x/8.)>.42)discard;vec3 mc=vColor;vec2 q=vP.xz;float asf=1.-smoothstep(.13,.24,vColor.r),pin=smoothstep(.55,.7,vColor.r),gr=.5;
if(uE[0]>.5){float a=ru(q/71.).r-.5,b=ru(q.yx/17.+.2).r-.5,c=ru(q/3.3).g-.5;gr=ru(q/1.1).g;mc*=1.+a*.3+b*.26+c*.26+(gr-.5)*.3;float gt=ru(q/17.+.6).r;mc*=1.-asf*.3*(1.-smoothstep(.0,.012,abs(gt-.5)))*smoothstep(.62,.7,ru(q/83.).r)*(1.-smoothstep(25.,60.,distance(cameraPosition,vP)));mc=mix(mc,vec3(.13),pin*.6*smoothstep(.56,.8,ru(q/2.1).r*.6+gr*.4));if(asf<.5&&pin<.5){vec2 z=abs(fract(q/1.6)-.5);mc*=1.-.16*smoothstep(.475,.495,max(z.x,z.y))*(1.-smoothstep(20.,60.,distance(cameraPosition,vP)));}}
float cer=uMoj*(1.-smoothstep(45.,110.,distance(cameraPosition,vP))),charco=0.;vec2 ado=vec2(0.);if(uMoj>.5){vec2 g=q/vec2(.24,.17);g.x+=.5*mod(floor(g.y),2.);vec2 z=fract(g)-.5;float h1=fract(sin(dot(floor(g),vec2(127.1,311.7)))*43758.5453);float ju=smoothstep(.34,.49,max(abs(z.x),abs(z.y)));mc=mix(mc,vec3(.16,.15,.14)*(.6+h1*.8)*(1.-ju*.75),cer*(1.-pin));ado=z*(1.-ju)*cer*(1.-pin);charco=smoothstep(.56,.72,ru(q/9.).r);mc*=mix(.62,.4,charco);}
diffuseColor.rgb*=mc;`);
  pon(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec2 w=vec2(0.);if(uE[1]>.5){w=(ru(q/.9).ba+ru(q.yx/2.7).ba-1.004)*.36*(1.-smoothstep(18.,70.,distance(cameraPosition,vP)));normal=haVista(haMundo(normal)+vec3(w.x,0.,w.y));}
if(uMoj>.5){w=mix(w+ado*1.3,w*.08,charco);normal=haVista(haMundo(normal)+vec3(w.x,0.,w.y));}`);
  pon(s, '#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.70,.40)*uNoche*.36;');
  pon(s, '#include <opaque_fragment>', `${FARO}
if(uE[2]>.5){vec3 V=normalize(cameraPosition-vP),N=normalize(vec3(w.x*.22,1.,w.y*.22)),R=reflect(-V,N);float li=mix(.12,.36,asf)*(.55+.9*smoothstep(.45,.75,ru(q/23.).r)),F=pow(1.-max(dot(N,V),0.),4.);outgoingLight+=cielo(R)*F*li*.55+uSolC*pow(max(dot(R,uSol),0.),22.)*li*.55*F;}
if(uMoj>.5){vec3 V=normalize(cameraPosition-vP),N=normalize(vec3(w.x*.5,1.,w.y*.5)),R=reflect(-V,N);float F=.05+.95*pow(1.-max(dot(N,V),0.),4.),br=0.;for(int i=0;i<20;i++){vec3 d=uLam[i].xyz-vP;float l=length(d);br+=uLam[i].w*pow(max(dot(R,d/l),0.),mix(90.,900.,charco))*smoothstep(60.,6.,l);}outgoingLight+=cielo(R)*F*(.35+charco*.6)+vec3(1.,.6,.25)*br*(.5+charco*1.6);}
#include <opaque_fragment>`);
}
export function matArbol(s, U, cerca) {
  comun(s, U);
  pon(s, '#include <color_fragment>', `#include <color_fragment>
float hoja=step(vColor.r,vColor.g*1.12);${cerca ? 'if(hoja>.5&&uE[3]>.5){vec3 vd=cameraPosition-vP;float ds=length(vd);vec4 h1=ru(vec2(vP.x*.7+vP.z*.6,vP.y+vP.z*.3)*.62);float bo=abs(dot(normalize(vNormal),normalize(vViewPosition)));if(bo<(h1.g*.5+h1.b*.62-.12)*(1.-smoothstep(45.,130.,ds)))discard;}' : ''}if(uE[0]>.5){float a=ru(vP.xz/1.7+vP.y*.31).g,b=ru(vec2(vP.x+vP.z,vP.y)/2.9).r;diffuseColor.rgb*=mix(1.,.42+a*.7+b*.5,hoja);}if(uE[3]>.5)diffuseColor.rgb*=mix(1.,.62+.38*smoothstep(-.5,.6,vNormal.y*.5+.5),hoja);`);
  pon(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(uE[1]>.5&&hoja>.5){vec4 g=ru(vec2(vP.x+vP.z*.7,vP.y+vP.z*.4)/2.1);normal=normalize(normal+vec3(g.b-.5,g.a-.5,0.)*.9);}`);
  pon(s, '#include <opaque_fragment>', `${FARO}
if(uE[5]>.5){vec3 V=normalize(cameraPosition-vP);float c=pow(max(dot(-V,uSol),0.),3.);outgoingLight+=hoja*diffuseColor.rgb*vec3(1.25,1.15,.45)*uSolC*(c*.9+.07)*(1.-uNoche);}
#include <opaque_fragment>`);
}
export function matPiedra(s, U, vid = 1) {                            // maquetas de hitos y mobiliario
  comun(s, U);
  pon(s, '#include <color_fragment>', `#include <color_fragment>
vec3 aN=abs(normalize(cross(dFdx(vP),dFdy(vP))));vec2 pq=aN.y>.6?vP.xz:aN.x>aN.z?vP.zy:vP.xy;if(uE[0]>.5){diffuseColor.rgb*=1.+(ru(pq/27.).r-.5)*.26+(ru(vec2(pq.x/6.,pq.y/39.)).r-.5)*.2+(ru(pq/2.3).g-.5)*.16;}`);
  pon(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(uE[1]>.5){vec4 g=ru(pq/1.9);normal=normalize(normal+vec3(g.b-.502,g.a-.502,0.)*.5*(1.-smoothstep(25.,90.,distance(cameraPosition,vP))));}`);
  pon(s, '#include <opaque_fragment>', `${FARO}
${vid ? 'float vi=1.-smoothstep(.002,.006,distance(vColor.rgb,vec3(.0203,.0343,.0497)));if(vi>.5&&uNoche>0.)outgoingLight+=vec3(1.,.66,.33)*uNoche*(.45+.9*fract(sin(dot(floor(vP/3.1),vec3(12.9,78.2,37.7)))*43758.5))*vi;' : ''}
if(uE[2]>.5){vec3 V=normalize(cameraPosition-vP),N=haMundo(normal),R=reflect(-V,N);float os=1.-smoothstep(.02,.09,dot(diffuseColor.rgb,vec3(.33)));outgoingLight+=cielo(R)*(.03+.35*os)*pow(1.-max(dot(N,V),0.),3.);}
#include <opaque_fragment>`);
}
export function matAuto(s, U) {                              // vehículos: MeshStandardMaterial con entorno
  comun(s, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBorde;');
  pon(s, '#include <roughnessmap_fragment>', `float roughnessFactor=roughness;float lu=dot(diffuseColor.rgb,vec3(.3,.5,.2));if(uE[2]>.5){if(roughness<.6)roughnessFactor=mix(.07,.3,smoothstep(.012,.05,lu))+(uE[0]>.5?(ru(vP.xz/3.+vP.y).g-.5)*.05:0.);else roughnessFactor=mix(.88,.3,smoothstep(.05,.3,lu));}else roughnessFactor=1.;`);
  pon(s, '#include <opaque_fragment>', `if(uE[2]<.5)outgoingLight=totalDiffuse;outgoingLight*=.72;
outgoingLight+=diffuseColor.rgb*(lamp(vP)*1.6+uMoj*.1);
if(uE[3]>.5)outgoingLight*=.62+.38*smoothstep(-1.,.25,haMundo(normal).y);
if(uE[8]>.5&&uBorde>.5){vec3 N=haMundo(normal),V=normalize(cameraPosition-vP);outgoingLight+=uSolC*pow(1.-max(dot(N,V),0.),4.)*(.10+.55*max(dot(N,uSol),0.)+.35*pow(max(dot(-V,uSol),0.),2.))*mix(1.,.5,uNoche);}
#include <opaque_fragment>`);
}

// ---- posproceso propio: oclusión, bruma con el sol, resplandor y color
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r, U) {
    this.r = r; this.U = U; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.es = new THREE.Scene(); this.es.add(this.q); this.ca = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const u = this.u = { tC: { value: null }, tD: { value: null }, tA: { value: null }, tB: { value: null }, tG: { value: null }, uIP: { value: new THREE.Matrix4() }, uIV: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector3() }, uRo: { value: 0 }, uY0: { value: 0 }, uAo: { value: 0 }, uBl: { value: 0 }, uGr: { value: 0 }, uSolC: U.uSolC, uSol: U.uSol, uCb: U.uCb, uRu: U.uRu, uT: U.uT, uNoche: U.uNoche, uCi: U.uCi };
    const M = f => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 v;uniform sampler2D tC,tD,tA,tB,tG,uRu;uniform mat4 uIP,uIV,uP;uniform vec2 uPx;uniform vec3 uS,uSolC,uSol,uCb;uniform float uRo,uY0,uAo,uBl,uGr,uT,uNoche,uCi;vec3 vis(vec2 p,float d){vec4 q=uIP*vec4(vec3(p,d)*2.-1.,1.);return q.xyz/q.w;}\n' + f, depthTest: false, depthWrite: false, toneMapped: false });
    this.mAO = M(`void main(){float d=texture2D(tD,v).r;if(d>=1.){gl_FragColor=vec4(1.);return;}vec3 p=vis(v,d);float z=-p.z;if(z>420.){gl_FragColor=vec4(1.);return;}
vec3 a=vis(v+vec2(uPx.x,0.),texture2D(tD,v+vec2(uPx.x,0.)).r)-p,b=p-vis(v-vec2(uPx.x,0.),texture2D(tD,v-vec2(uPx.x,0.)).r),c=vis(v+vec2(0.,uPx.y),texture2D(tD,v+vec2(0.,uPx.y)).r)-p,e=p-vis(v-vec2(0.,uPx.y),texture2D(tD,v-vec2(0.,uPx.y)).r);
vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));float R=clamp(z*.05,.5,5.),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),o=0.;vec2 k=vec2(uP[0][0],uP[1][1])*.5*R/z;k=min(k,vec2(.12));
for(int i=0;i<9;i++){float f=(float(i)+j)/9.,t=(float(i)+j)*2.39996+j*6.2832;vec2 s=v+vec2(cos(t),sin(t))*k*sqrt(f);vec3 q=vis(s,texture2D(tD,s).r)-p;float l=length(q);o+=max(0.,dot(n,q)/(l+.001)-.12-z*.0006)*smoothstep(1.8*R,.4*R,l);}
gl_FragColor=vec4(vec3(mix(clamp(1.-o/9.*2.1,0.,1.),1.,smoothstep(200.,420.,z))),1.);}`);
    this.mBr = M(`void main(){vec3 s=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i%2,i/2)*2.-1.)*uPx;vec2 p=v+o;vec3 c=min(texture2D(tC,p).rgb,vec3(12.));if(texture2D(tD,p).r>=1.)c*=0.;float l=max(c.r,max(c.g,c.b)),k=max(0.,l-1.35)/max(l,.001);k/=1.+l*.25;s+=c*k;w+=1.;}gl_FragColor=vec4(s/w,1.);}`);
    this.mBa = M('void main(){vec4 s=texture2D(tB,v)*4.;for(int i=0;i<4;i++)s+=texture2D(tB,v+(vec2(i%2,i/2)*2.-1.)*uPx);gl_FragColor=s/8.;}');
    this.mSu = M('void main(){vec4 s=vec4(0.);s+=texture2D(tB,v+vec2(-2.,0.)*uPx)+texture2D(tB,v+vec2(2.,0.)*uPx)+texture2D(tB,v+vec2(0.,2.)*uPx)+texture2D(tB,v+vec2(0.,-2.)*uPx);s+=2.*(texture2D(tB,v+uPx)+texture2D(tB,v-uPx)+texture2D(tB,v+vec2(uPx.x,-uPx.y))+texture2D(tB,v+vec2(-uPx.x,uPx.y)));gl_FragColor=s/12.;}'); this.mSu.blending = THREE.AdditiveBlending; this.mSu.transparent = true;
    this.mRa = M('void main(){vec2 d=(uS.xy-v);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),s=0.;for(int i=0;i<14;i++){float f=(float(i)+j)/14.;s+=step(1.,texture2D(tD,v+d*f*.9).r)*(1.-f*.35);}vec2 r=d*vec2(uP[1][1]/uP[0][0],1.);s=s/14.*exp(-dot(r,r)*2.2);gl_FragColor=vec4(vec3(s*s),1.);}');
    this.mFi = M(`void main(){vec3 c=texture2D(tC,v).rgb;float d=texture2D(tD,v).r;
if(uAo>.5){vec2 h=uPx;float a=texture2D(tA,v+vec2(h.x,h.y)).r+texture2D(tA,v+vec2(-h.x,h.y)).r+texture2D(tA,v+vec2(h.x,-h.y)).r+texture2D(tA,v-h).r;c*=mix(vec3(.10,.09,.10),vec3(1.),a*.25);}
vec3 p=vis(v,min(d,.99999994)),w=normalize((uIV*vec4(p,0.)).xyz),C=uIV[3].xyz;float so=max(dot(w,uSol),0.);
if(uRo>0.&&d<1.){float L=length(p),y=C.y-uY0,dy=w.y*L,H=420.,x=dy/H;float t=uRo*L*exp(-max(y,-200.)/H)*(abs(x)<.001?1.:(1.-exp(-x))/x);vec2 q=C.xz+w.xz*min(L,2600.);t*=.62+.8*texture2D(uRu,q/2900.+uT*vec2(.0006,.0003)).r;float f=1.-exp(-t);vec3 k=mix(uCb,uCb*.5+uSolC*.62,pow(so,5.)*.75*(1.-uNoche*.7));c=mix(c,k,f);}
if(uGr>0.)c+=uSolC*texture2D(tG,v).r*uGr;
if(uBl>.5)c+=texture2D(tB,v).rgb*.5;
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
if(uCi>.5){vec3 k=gl_FragColor.rgb;float l=dot(k,vec3(.299,.587,.114));k=mix(k,k*k*(3.-2.*k),.35);k*=mix(vec3(.90,1.,1.08),vec3(1.08,1.,.90),smoothstep(.15,.75,l));vec2 e=v-.5;gl_FragColor.rgb=k*(1.-dot(e,e)*.55);}
gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;}`); this.mFi.toneMapped = true;
  }
  talla(w, h, ms) {
    this.suelta(); const HF = { type: THREE.HalfFloatType, depthBuffer: false }; w = Math.max(16, w | 0); h = Math.max(16, h | 0); this.w = w; this.h = h; this.ms = ms;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: ms, depthTexture: new THREE.DepthTexture(w, h) }); this.a = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false }); this.g = new THREE.WebGLRenderTarget(w >> 2, h >> 2, { depthBuffer: false }); this.b = [2, 3, 4, 5].map(k => new THREE.WebGLRenderTarget(Math.max(4, w >> k), Math.max(4, h >> k), HF));
  }
  suelta() { if (this.rt) { this.rt.depthTexture.dispose(); [this.rt, this.a, this.g, ...this.b].forEach(t => t.dispose()); this.rt = null; } }
  pasa(m, d, x, y) { this.u.uPx.value.set(x, y); this.q.material = m; this.r.setRenderTarget(d); this.r.render(this.es, this.ca); }
  dibuja(s, c, o) {                                          // o: { ao, bruma, y0, bloom, rayos }
    const r = this.r, u = this.u, w = this.w, h = this.h; r.setRenderTarget(this.rt); r.render(s, c); const ac = r.autoClear; r.autoClear = false; const at = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;
    u.tC.value = this.rt.texture; u.tD.value = this.rt.depthTexture; u.uIP.value.copy(c.projectionMatrixInverse); u.uP.value.copy(c.projectionMatrix); u.uIV.value.copy(c.matrixWorld); u.uRo.value = o.bruma; u.uY0.value = o.y0; u.uAo.value = o.ao ? 1 : 0; u.uBl.value = o.bloom ? 1 : 0;
    if (o.ao) this.pasa(this.mAO, this.a, 2 / w, 2 / h);
    const S = u.uS.value.copy(this.U.uSol.value).multiplyScalar(1e4).add(c.position).project(c); const fr = this.U.uSol.value.dot(c.getWorldDirection(new THREE.Vector3())); S.x = S.x * .5 + .5; S.y = S.y * .5 + .5; u.uGr.value = o.rayos && fr > .1 && Math.abs(S.x - .5) < 1.1 && Math.abs(S.y - .5) < 1.1 ? .34 * Math.min(1, (fr - .1) * 4) * (1 - this.U.uNoche.value) : 0; if (u.uGr.value) this.pasa(this.mRa, this.g, 0, 0); u.tG.value = this.g.texture;
    if (o.bloom) { const b = this.b; this.pasa(this.mBr, b[0], 1 / w, 1 / h); for (let i = 1; i < 4; i++) { u.tB.value = b[i - 1].texture; this.pasa(this.mBa, b[i], .5 / b[i - 1].width, .5 / b[i - 1].height); } for (let i = 2; i >= 0; i--) { u.tB.value = b[i + 1].texture; this.pasa(this.mSu, b[i], .5 / b[i + 1].width, .5 / b[i + 1].height); } u.tB.value = b[0].texture; }
    u.tA.value = this.a.texture; this.pasa(this.mFi, null, 1 / w, 1 / h); r.autoClear = ac;
  }
}
// reflejo plano: dibuja la escena desde la cámara espejada respecto del nivel del agua
export class Espejo {
  constructor(r, U) { this.r = r; this.U = U; this.c = new THREE.PerspectiveCamera(); this.rt = new THREE.WebGLRenderTarget(640, 360, { type: THREE.HalfFloatType, samples: 0 }); U.uRef.value = this.rt.texture; }
  dibuja(s, cam, y) {
    const c = this.c, d = cam.getWorldDirection(new THREE.Vector3()), p = cam.position, up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); c.position.set(p.x, 2 * y - p.y, p.z); c.up.set(up.x, -up.y, up.z); c.lookAt(p.x + d.x, 2 * y - p.y - d.y, p.z + d.z); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    this.U.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y - .05).applyMatrix4(c.matrixWorldInverse), k = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(k.x) + P[8]) / P[0], (Math.sign(k.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); k.multiplyScalar(2 / k.dot(q)); P[2] = k.x; P[6] = k.y; P[10] = k.z + 1; P[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const n = this.r.shadowMap.needsUpdate; this.r.shadowMap.needsUpdate = false; this.U.uRefA.value = 0; const t = this.U.uRef.value; this.U.uRef.value = null; this.r.setRenderTarget(this.rt); this.r.render(s, c); this.r.setRenderTarget(null); this.U.uRef.value = t; this.r.shadowMap.needsUpdate = n;
  }
}
