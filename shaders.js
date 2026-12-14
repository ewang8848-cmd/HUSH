export const vertexShader=`
attribute vec4 matInfo;
varying vec2 coords;
varying vec3 pos,N;
varying vec4 info;
void main(){
  coords=uv;
  pos=position;
  N=normal;
  info=matInfo;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`;
export const fragmentShader=`
uniform sampler2D atlas, moon, contacts, spills, smears;
uniform vec3 aim, beast, crawler, item;
uniform float time, torch, level, enabled, pulse, bulbPower, flare;
uniform vec4 light0, light1;
uniform vec4 walls;
uniform vec2 center;
varying vec2 coords;
varying vec3 pos,N;
varying vec4 info;
vec3 sampleLighting(vec4 lamp,vec3 diffuse,vec3 n,vec3 V,float shine){
 vec3 L=lamp.xyz-pos;
 float dist=length(L);
 L/=max(.001,dist);
 float d=max(dot(n,L),0.);
 float spec=pow(max(dot(n,normalize(L+V)),0.),shine);

 vec3 color=lamp.w>0.?vec3(1.,.474,.211):vec3(.225,.595,.75);
 float power=abs(lamp.w)/(dist*dist+1.);
 if(shine>100.){
  vec2 dir=normalize(V.xz);
  float alignment=dot(L.xz,-dir);
  float side=dot(L.xz,vec2(dir.y,-dir.x));
  float wet=clamp(diffuse.r*5.,.03,1.);
  float streak=exp(-abs(side)*19.)*smoothstep(.0,.52,alignment)*wet;
  spec+=streak*(1.2+1.9*wet);
 }
 return color*power*(diffuse*(d*.79+.19)+spec*mix(.07,.34,step(55.,shine))*(.3+.7*d));
}
void main(){
 vec2 uv=coords;
 float kind=info.w;
 bool floorBoard=kind>.5&&kind<1.5;
 bool glass=kind>5.5;
 bool bulb=kind>4.5&&kind<5.5;
 bool gold=kind>3.5&&kind<4.5;
 vec2 sheet=kind<.5?vec2(0.,.5):floorBoard?vec2(.5):kind>2.5&&kind<3.5?vec2(.5,0.):vec2(0.);
 vec3 map=texture2D(atlas,sheet+.003+clamp(uv,0.,1.)*.494).rgb;
 float grain=dot(map,vec3(.35,.5,.15));
 vec3 V=cameraPosition-pos;
 float range=length(V);
 V/=max(.01,range);
 vec3 n=normalize(N);
 // Height derivatives in the tangent plane
 vec3 dx=dFdx(pos),dy=dFdy(pos);
 vec3 A=cross(dy,n),B=cross(n,dx);
 float det=dot(dx,A);
 vec3 grad=(dFdx(grain)*A+dFdy(grain)*B)*sign(det);
 n=normalize(n-grad/max(abs(det),.000001)*(floorBoard?.011:.005));
 vec3 surface=mix(map,vec3(grain),kind<.5?.18:kind<2.5?.45:.05);
 vec3 diffuse=info.rgb*(gold?vec3(.68+grain):surface);
 float shine=floorBoard?110.:gold?63.:kind<.5?13.:27.;
 float blood=0.;
 if(floorBoard){
   blood=texture2D(spills,pos.xz/45.5).r;
 }else if(!glass&&!bulb&&abs(N.y)<.6&&pos.y<3.25){
   vec2 rel=pos.xz-center;
   bool along=abs(N.x)>.64;
   vec2 horizontal=along?rel.yx:rel.xy;
   float seed=fract(dot(center/3.5,vec2(.234,.327))+(along?.683:.024)+step(.0,horizontal.y)*.138);
   if(seed<.48&&abs(horizontal.y)>1.32){
    vec2 st=vec2(horizontal.x/3.5+.5,1.-pos.y/3.25);
    if(seed<.18)st.x=1.-st.x;
    vec2 origin=vec2(step(.24,seed),step(.12,mod(seed,.24)));
    blood=texture2D(smears,clamp(st,.005,.995)*.5+origin*.5).r;
   }
 }
 blood=smoothstep(.07,.86,blood*(.86+grain*1.26));
 diffuse=mix(diffuse,vec3(.196,.002,.004)*(.45+1.4*grain),blood);
 shine=mix(shine,90.,blood);
 
 vec2 c=pos.xz-center;
 vec4 dist=vec4(1.75-c.x,1.75+c.x,1.75-c.y,1.75+c.y);
 dist+=vec4(abs(N.x),abs(N.x),abs(N.z),abs(N.z))*3.+(1.-walls)*8.;
 float nearWall=max(0.,min(min(dist.x,dist.y),min(dist.z,dist.w)));
 float ao=(.26+.74*smoothstep(0.,.72,nearWall))*(.25+.75*smoothstep(0.,.43,pos.y+abs(N.y)))*(.32+.68*smoothstep(0.,.46,3.65-pos.y+abs(N.y)));
 if(kind<.5)ao*=.4+.6*smoothstep(.92,1.43,pos.y);
 if(floorBoard){
  ao*=.12+.88*texture2D(contacts,pos.xz/45.5).r;
  ao*=1.-.96*exp(-pow(length(beast.xz-pos.xz)*1.52,2.));
 }
 // The crawler's contact shadow follows it up the wall and over the cornice.
 vec3 delta=crawler-pos;
 float gap=abs(dot(delta,N));
 float along2=max(0.,dot(delta,delta)-gap*gap);
 ao*=1.-.92*exp(-along2*1.19-gap*1.86);
 vec3 light=diffuse*vec3(.0055,.0164,.034)*(.49+.26*pos.y);
 light+=sampleLighting(light0,diffuse,n,V,shine);
 light+=sampleLighting(light1,diffuse,n,V,shine);
 vec3 it=item-pos;
 light+=vec3(1.,.5,.12)*enabled*.38*(diffuse+.047)*(.35+.65*max(dot(n,normalize(it)),0.))/(dot(it,it)+.23);
 float cone=1.-max(0.,dot(-V,aim));
 float pen=.11*exp(-cone*16.)+.89*(1.-smoothstep(.009,.067,cone))+.057*exp(-abs(cone-.035)*160.);
 float face=max(0.,dot(V,n));
 float lamp=(torch*(pen+.005)*26.+pulse*77.)/(5.2+range*range);
 vec3 block=beast+vec3(0.,1.45,0.)-cameraPosition;
 float projection=dot(block,-V);
 vec3 toRay=block+V*projection;
 toRay.y*=.36;
 float shadow=(1.-smoothstep(.43,.83,length(toRay)))*smoothstep(.1,1.7,projection)*(1.-smoothstep(range-1.,range,projection));
 lamp*=1.-.98*shadow;
 light+=lamp*(diffuse*(.15+.85*face)+pow(face,23.)*.023)*vec3(.885,.958,1.);
 light+=vec3(1.,.53,.22)*flare*43.*(diffuse*(.28+.72*face)+.036)/(2.3+range*range);
 light*=ao*(1.-.44*shadow);
 light+=blood*vec3(.035,.0008,.0008)*(.17+lamp);
 light+=blood*pow(face,18.)*vec3(.047,.027,.02)*lamp;
 if(glass)light=texture2D(moon,uv).rgb*(.295+lamp*.08);
 if(bulb){
  if(pos.y>2.59)light=info.rgb*pow(bulbPower,1.65)*(.67+.64*grain)+.085*light;
  else light=info.rgb*.82;
 }
 float fog=1.-exp(-.00295*range*range);
 vec3 haze=vec3(.0013,.0044,.0073)*(1.+.45*max(0.,1.-abs(pos.y-1.4)));
 vec3 col=mix(light*level,haze,fog);
 col+=torch*pen*vec3(.004,.006,.008)*smoothstep(1.,12.,range);
 col*=vec3(.9,.925,.94);col=col*(1.+col*.09)/(col+.92);
 gl_FragColor=vec4(pow(max(col,vec3(0.)),vec3(.562)),1.);
}`
