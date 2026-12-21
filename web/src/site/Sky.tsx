import type { RefObject } from 'react'
import Backdrop from './Backdrop'

// The sky, through the day and the night, as a camera left running on it would see it. T is the time of day, 0 for full day and 1 for deep night, and
// everything follows it together: the blue deepens as the evening comes, the clouds cool from white to blue-grey and then go dark, the blue hour comes, the stars come out one by one, and now and then a shooting
// star crosses. The clouds are the same ones all along (domain-warped fractal noise, stretched wide, drifting slowly); while T is changing they are
// made to run faster (see Backdrop), which is what makes it a time-lapse. To change the day sky, change SKY_TOP and SKY_LOW.
// (highp: on Apple's GPUs mediump is half precision, and a hash made of sin() of big numbers turns to noise or NaN in it)
const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define SKY_TOP vec3(.64,.80,.96)
#define SKY_LOW vec3(.90,.95,1.)
#define NIGHT_TOP vec3(.012,.022,.07)
#define NIGHT_LOW vec3(.06,.10,.22)
uniform vec2 r;uniform float t;uniform float n;uniform float a;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*nz(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
float cloud(vec2 uv,float k){
  vec2 q=vec2(fbm(uv*vec2(.9,1.6)+vec2(k,0.)),fbm(uv*vec2(.9,1.6)+vec2(4.1-k*.5,2.3)));
  return fbm(uv*vec2(1.1,2.1)+q*1.6+vec2(k*1.4,0.));
}
// one colour at four times of the day: noon, evening, dusk, night
vec3 kf(vec3 d,vec3 s,vec3 u,vec3 g,float T){
  vec3 c=mix(d,s,smoothstep(0.,.4,T));
  c=mix(c,u,smoothstep(.35,.7,T));
  return mix(c,g,smoothstep(.65,1.,T));
}
// a shooting star: every few seconds one crosses the sky, down and to the left, for a tenth of its period
float shoot(vec2 uv,float tt,float seed,float ax){
  float per=7.+seed*2.9;
  float u=(tt+seed*4.3)/per;
  float id=floor(u);
  float ph=fract(u);
  float life=.1;
  if(ph>life) return 0.;
  float a=ph/life;
  vec2 s=vec2(h(vec2(id,seed))*ax*.8+ax*.15,.5+h(vec2(id+7.,seed+1.))*.42);
  vec2 d=normalize(vec2(-.82,-.4));
  vec2 p=uv-(s+d*a*.5);
  float al=dot(p,-d);
  float pe=length(p+d*al);
  float line=smoothstep(.0035,0.,pe)*smoothstep(.17,0.,al)*step(0.,al);
  float head=smoothstep(.012,0.,length(p))*.9;
  return (line+head)*sin(a*3.14159);
}
void main(){
  float ax=r.x/r.y;
  vec2 uv=gl_FragCoord.xy/r.y;
  float vy=uv.y;
  // the time of day: n is how far a change has got, a where it is going (1: to night); at rest n is 1 and T is a
  float T=mix(1.-n,n,a);
  float k=t*.012;
  float f=cloud(uv,k);
  float lit=cloud(uv+vec2(-.035,.05),k); // the density a little toward the light
  float d=smoothstep(.46,.74,f);
  float body=clamp((lit-f)*7.+.55,0.,1.);

  // the sky: deeper at the top, and at the horizon (the foot of the window) it takes the colour of the hour
  vec3 top=kf(SKY_TOP,vec3(.36,.52,.82),vec3(.10,.14,.36),NIGHT_TOP,T);
  vec3 low=kf(SKY_LOW,vec3(.66,.78,.96),vec3(.20,.28,.54),NIGHT_LOW,T);
  vec3 col=mix(low,top,smoothstep(0.,.95,vy));

  // night comes: the stars and the shooting stars, behind the clouds
  float nightv=smoothstep(.6,.95,T);
  vec2 g=uv*58.;
  vec2 gi=floor(g);
  float rn=h(gi+3.7);
  float star=step(.962,rn)*smoothstep(.1,0.,length(fract(g)-(vec2(h(gi+1.3),h(gi+8.1))*.6+.2)));
  star*=.55+.45*sin(t*1.7+rn*60.);
  float sh=shoot(uv,t,0.,ax)+shoot(uv,t,1.,ax)+shoot(uv,t,2.,ax);
  col+=vec3(.9,.94,1.)*star*(1.-d)*.9*nightv;
  col+=vec3(1.,.97,.9)*sh*(1.-d*.5)*nightv;

  // the clouds: white at noon, then cooler and bluer as the evening comes, dark and moonlit at night
  vec3 clit=kf(vec3(1.),vec3(.95,.97,1.),vec3(.56,.62,.80),vec3(.36,.43,.60),T);
  vec3 cshade=kf(vec3(.74,.82,.92),vec3(.62,.70,.86),vec3(.26,.31,.48),vec3(.07,.09,.16),T);
  vec3 cc=mix(cshade,clit,body*mix(1.,.85,smoothstep(.5,1.,T)));
  col=mix(col,cc,d*mix(.96,.92,smoothstep(.5,1.,T)));

  gl_FragColor=vec4(col,1.);
}`

/** The backdrop: the sky through the day and night. With `night` set it is the night sky (dark clouds, stars, shooting stars); when `night` changes it goes there through evening and dusk, as a time-lapse, as `sweep` goes from 0 to 1. */
export default function Sky({ on, night = false, sweep, className = 'site-sky' }: { on: boolean; night?: boolean; sweep?: RefObject<number>; className?: string }) {
  return <Backdrop frag={FRAG} on={on} level={night ? 1 : 0} sweep={sweep} className={className} />
}
