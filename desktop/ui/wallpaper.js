// Moving wallpapers, drawn live on the graphics card behind the glass.
// T is time in seconds, N goes from 0 (day) to 1 (night), so switching theme
// is a slow blend. Everything moves gently and nothing blinks.

const SHADER_START = `
precision highp float;
uniform vec2 R; uniform float T, N;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.,a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return v; }
float star(vec2 p,float s){ p*=s; vec2 g=floor(p),f=fract(p)-.5; float h=hash(g);
  vec2 o=(vec2(hash(g+7.),hash(g+13.))-.5)*.7;
  return step(.8,h)*smoothstep(.1,0.,length(f-o))*(.7+.3*sin(T*(.3+h)+h*40.)); }
float stars(vec2 p){ return star(p,26.)+.7*star(p+3.7,48.)+.4*star(p+9.1,80.); }
// A shooting star crosses now and then.
float meteor(vec2 p){ float k=floor(T/11.),t=fract(T/11.)*7.; if(t>1.) return 0.;
  vec2 a=vec2(hash(vec2(k,1.))*1.4-.9,.15+.3*hash(vec2(k,2.))),d=normalize(vec2(1.,-.45));
  vec2 q=p-(a+d*t*.8); float l=dot(q,-d),w=length(q+d*l);
  return smoothstep(.0035,0.,w)*smoothstep(.22,0.,l)*step(0.,l)*sin(t*3.14); }
float glow(vec2 p,vec2 c,float r){ return exp(-dot(p-c,p-c)/(r*r)); }
`;

const SHADER_END = `
void main(){
  vec2 p=(gl_FragCoord.xy-.5*R)/R.y;
  vec3 c=scene(p);
  c=1.-exp(-c*1.25);                       // soft highlights, never pure white
  c*=1.-.22*dot(p,p);
  c+=(hash(gl_FragCoord.xy)-.5)/160.;      // hides banding
  gl_FragColor=vec4(c,1.);
}`;

const SCENES = {
  aurora: `
float ridge(float x){ float a=1.-abs(2.*fract(x*1.05+.18)-1.),b=1.-abs(2.*fract(x*1.9+.55)-1.);
  return .20*a*a*(.6+.6*noise(vec2(floor(x*1.05+.18),3.)))+.10*b*b+.045*fbm(vec2(x*9.,2.)); }
vec3 scene(vec2 p){
  float h=-.24, wet=0.;
  if(p.y<h){ wet=1.; float d=h-p.y; p.y=h+d*1.05; p.x+=(noise(vec2(p.x*6.,d*60.-T*.5))-.5)*.05*(d*6.+.15); }
  float y=p.y-h;
  vec3 c=mix(mix(vec3(.85,.52,.50),vec3(.20,.26,.52),smoothstep(0.,.6,y)),
             mix(vec3(.03,.13,.20),vec3(.008,.015,.055),smoothstep(0.,.55,y)),N);
  c+=stars(p)*mix(.12,.9,N)*smoothstep(.05,.3,y);
  c+=meteor(p)*N;
  for(int i=0;i<4;i++){ float f=float(i);
    float w=fbm(vec2(p.x*1.1+f*2.7+T*.018,T*.035+f*5.));
    float d=p.y-(-.10+f*.07+(w-.5)*.75);
    float rays=.35+.65*noise(vec2(p.x*16.+w*14.+T*.10*(1.+f*.4),f*9.+T*.05));
    float b=smoothstep(-.015,.035,d)*exp(-max(d,0.)*(5.2-f*.5))*rays;
    vec3 k=mix(mix(vec3(.10,.95,.55),vec3(.10,.65,.85),f/3.),vec3(.55,.18,.90),smoothstep(.02,.34,d));
    c+=k*b*mix(.30,.62,N);
  }
  float m=ridge(p.x)+.02, m2=.035+.05*fbm(vec2(p.x*2.6,7.));
  float s=smoothstep(.003,-.003,y-m);
  float snow=smoothstep(.12,.19,y+.05*(fbm(p*vec2(26.,14.))-.5))*(.45+.55*smoothstep(.35,.6,fbm(p*vec2(20.,7.)+3.)));
  vec3 rock=mix(mix(vec3(.20,.20,.36),vec3(.62,.55,.68),snow),mix(vec3(.012,.03,.06),vec3(.07,.17,.24),snow),N);
  c=mix(c,rock,s);
  c=mix(c,mix(vec3(.12,.13,.25),vec3(.006,.014,.03),N),smoothstep(.003,-.003,y-m2-.012*noise(vec2(p.x*90.,1.))));
  c+=mix(vec3(.30,.18,.20),vec3(.02,.10,.10),N)*exp(-y*16.)*.7;
  return mix(c,c*mix(vec3(.72,.76,.88),vec3(.55,.70,.80),N),wet);
}`,
  ocean: `
vec3 sky(vec2 p){
  float y=max(p.y,0.); vec2 s=vec2(.22,mix(.10,.27,N));
  vec3 c=mix(mix(vec3(1.05,.46,.26),vec3(.80,.32,.42),smoothstep(0.,.18,y)),vec3(.13,.17,.42),smoothstep(.08,.55,y));
  c=mix(c,mix(vec3(.05,.12,.24),vec3(.008,.018,.06),smoothstep(0.,.5,y)),N);
  float cl=fbm(vec2(p.x*1.8+T*.012,p.y*7.+T*.006)); cl=smoothstep(.48,.80,cl)*smoothstep(.02,.12,y);
  c=mix(c,mix(vec3(1.10,.55,.40),vec3(.09,.14,.26),N)*(1.-.5*y),cl*.6);
  c+=stars(p)*N*smoothstep(.08,.3,y)*(1.-cl);
  c+=mix(vec3(1.,.55,.25)*.75,vec3(.35,.45,.70)*.45,N)*glow(p,s,mix(.24,.20,N));
  float d=length(p-s); c=mix(c,mix(vec3(1.9,1.25,.62),vec3(1.0,1.05,1.15)*(.85-.25*noise(p*45.)),N),smoothstep(mix(.062,.040,N),mix(.057,.036,N),d));
  return c;
}
float wave(vec2 q){ return fbm(q+vec2(T*.10,T*.16))+.5*noise(q*2.7-vec2(T*.22,-T*.12)); }
vec3 scene(vec2 p){
  p.y+=.02; if(p.y>0.) return sky(p);
  float d=-p.y, z=.16/(d+.012); vec2 q=vec2(p.x*z*4.,z*5.);
  float e=.06,a=wave(q); vec2 n=vec2(wave(q+vec2(e,0.))-a,wave(q+vec2(0.,e))-a)/e;
  float sx=.22, fade=smoothstep(0.,.25,d);
  vec3 r=sky(vec2(p.x+n.x*.05,d*.75+abs(n.y)*.07+.012));
  vec3 deep=mix(vec3(.05,.13,.22),vec3(.004,.016,.045),N);
  vec3 c=mix(r*.78,deep,.25+.50*fade*(1.-.55*abs(n.y)));
  float g=exp(-pow((p.x-sx)/(.05+d*.42),2.)); float sp=smoothstep(.35,1.05,a+n.x*.35+.12*n.y);
  c+=mix(vec3(1.2,.62,.30),vec3(.55,.68,.95),N)*g*sp*(.95-.5*fade);
  return c;
}`,
  galaxy: `
vec3 scene(vec2 p){
  float a=.35+T*.004; mat2 m=mat2(cos(a),-sin(a),sin(a),cos(a)); vec2 q=m*p*1.25;
  vec2 w=vec2(fbm(q*1.6+T*.010),fbm(q*1.6+5.2-T*.008));
  float f=fbm(q*1.9+w*2.1+T*.006), g=fbm(q*3.2-w*1.6+8.);
  float band=exp(-pow((q.y+.22*(w.x-.5))*2.3,2.));
  vec3 c=mix(vec3(.10,.09,.26),vec3(.008,.008,.035),N);
  c+=vec3(.42,.12,.62)*smoothstep(.35,.80,f)*(.35+band)*1.1;
  c+=vec3(.95,.28,.48)*pow(smoothstep(.45,.95,f*.6+g*.55),2.)*band*1.4;
  c+=vec3(.08,.42,.80)*smoothstep(.42,.85,w.y+.18*g)*(.30+.8*band)*.75;
  c+=vec3(1.,.72,.45)*pow(band,3.)*smoothstep(.40,.72,g)*.45;
  c*=1.-.72*smoothstep(.50,.72,fbm(q*4.2+w*3.))*band;
  c*=mix(1.20,.78,N);
  c+=stars(p+vec2(T*.0012,0.))*(.55+.6*band)+vec3(.8,.9,1.)*star(p-vec2(T*.0022,0.),13.)*.8;
  return c+meteor(p);
}`,
  liquid: `
vec3 scene(vec2 p){
  vec2 q=p*1.5; float t=T*.10;
  for(int i=1;i<6;i++){ float f=float(i);
    q.x+=.55/f*sin(f*1.55*q.y+t*1.1+f*1.3); q.y+=.50/f*cos(f*1.45*q.x-t*.9+f*2.1); }
  float a=.5+.5*sin(q.x*1.5+q.y), b=.5+.5*sin(q.y*1.7-q.x*.6+2.), s=.5+.5*sin((q.x+q.y)*2.2+1.);
  vec3 d=mix(mix(vec3(1.35,.42,.38),vec3(.62,.24,1.05),a),mix(vec3(.16,.42,1.25),vec3(1.40,.62,.30),s),b*.8);
  vec3 n=mix(mix(vec3(.55,.05,.42),vec3(.10,.08,.70),a),mix(vec3(.02,.34,.62),vec3(.42,.06,.72),s),b*.8);
  vec3 c=mix(d,n,N);
  float fold=.5+.5*sin((q.x-q.y)*3.2), edge=pow(fold,14.);
  c*=.50+.75*smoothstep(0.,1.,fold); c+=mix(vec3(.55,.36,.34),vec3(.18,.26,.50),N)*edge*.6;
  return c*mix(1.,.85,N);
}`,
  rain: `
vec3 light(float h){ return h<.34?vec3(1.,.55,.20):h<.55?vec3(1.,.22,.28):h<.75?vec3(.20,.70,.95):h<.9?vec3(.65,.35,1.):vec3(1.,.85,.60); }
vec3 bokeh(vec2 p,float s,float o){ vec3 c=vec3(0.); vec2 q=p*s+vec2(o+T*.03,o*2.); vec2 g=floor(q),f=fract(q);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 k=vec2(float(x),float(y)); float h=hash(g+k+o); if(h<.42) continue;
    vec2 e=k+.5+.38*(vec2(hash(g+k+3.1),hash(g+k+8.7))-.5)-f; float r=.22+.24*hash(g+k+1.7),d=length(e);
    c+=light(fract(h*7.3))*(smoothstep(r,r-.07,d)*(.55+.45*smoothstep(r*.55,r,d)))*(.75+.25*sin(T*.35+h*30.)); }
  return c; }
vec3 drops(vec2 p,float s,float sp){ vec2 q=p*vec2(s,s*.38); float col=floor(q.x); q.y+=T*sp*(.6+.7*hash(vec2(col,s)))+hash(vec2(col,3.))*9.;
  vec2 g=floor(q),f=fract(q)-.5; float h=hash(g+s); if(h<.45) return vec3(0.);
  float x=(hash(g+2.3)-.5)*.5+.05*sin(f.y*9.+h*20.); vec2 e=vec2(f.x-x,(f.y+.22)/.38);
  float r=.16+.10*h, d=length(e*vec2(1.,1.)), m=smoothstep(r,r*.55,d);
  float tr=smoothstep(.07,.0,abs(f.x-x))*smoothstep(-.22,-.10,f.y)*smoothstep(.48,.0,f.y);
  return vec3(-e*m*1.6+vec2(-(f.x-x)*tr*1.4,0.),m+tr*.35); }
vec3 scene(vec2 p){
  vec3 a=drops(p,9.,.10),b=drops(p+4.3,16.,.07); vec2 st=p*34.,sg=floor(st),sf=fract(st)-.5; float sh=hash(sg);
  float sd=smoothstep(.26*sh,.05,length(sf-(vec2(hash(sg+4.),hash(sg+6.))-.5)*.5))*step(.55,sh);
  vec2 o=a.xy+b.xy-sf*sd*.7; float w=clamp(a.z+b.z+sd*.6,0.,1.);
  vec2 q=p+o*.55;
  vec3 c=mix(mix(vec3(.40,.28,.40),vec3(.14,.22,.42),smoothstep(-.4,.5,q.y)),mix(vec3(.16,.06,.16),vec3(.012,.035,.10),smoothstep(-.5,.4,q.y)),N);
  float low=smoothstep(.42,-.25,q.y);
  c+=(bokeh(q,3.4,1.)*.75+bokeh(q,6.2,5.)*.65)*low*mix(.75,1.05,N);
  c*=mix(.84,1.12,w); c+=mix(vec3(.20),vec3(.10,.12,.18),N)*pow(clamp(o.y*1.8+.1*w,0.,1.),2.);
  return c;
}`,
  forest: `
float pines(vec2 p,float s,float o){ float x=p.x*s+o, m=0.;
  for(int i=-1;i<=1;i++){ float c=floor(x)+float(i),h=hash(vec2(c,o)); float u=x-c-.5-(h-.5)*.7;
    u+=.012*sin(T*.5+c)*p.y*s; float top=(.95+.95*hash(vec2(c,o+4.)))/s*1.15, d=top-p.y;
    float w=d*s*(.17+.10*(1.-fract(d*s*4.5+.12*noise(vec2(u*20.,c)))))*(.9+.25*noise(vec2(u*14.,d*s*22.)));
    m=max(m,smoothstep(.02,-.02,abs(u)-w)*step(0.,d)); }
  return m; }
vec3 scene(vec2 p){
  vec2 s=vec2(.30,.30); float y=p.y+.5;
  vec3 c=mix(mix(vec3(.95,.72,.42),vec3(.30,.52,.55),smoothstep(.15,1.,y)),mix(vec3(.05,.17,.20),vec3(.008,.03,.07),smoothstep(.1,.95,y)),N);
  c+=mix(vec3(1.,.70,.32),vec3(.28,.50,.58),N)*glow(p,s,.34)*.65;
  c+=stars(p)*N*.8*smoothstep(.55,.8,y);
  c=mix(c,vec3(.85,.95,1.),N*smoothstep(.040,.036,length(p-s))*.8);
  vec3 haze=mix(vec3(.78,.68,.48),vec3(.05,.17,.21),N);
  for(int i=0;i<4;i++){ float f=float(i),z=9.-f*2.05;
    float m=pines(vec2(p.x+T*.0012*(f+1.),p.y+.24+f*.115),z,f*11.3);
    vec3 k=mix(mix(vec3(.42,.52,.42),vec3(.035,.10,.09),f/3.),mix(vec3(.03,.11,.14),vec3(.002,.010,.014),f/3.),N);
    c=mix(c,k,m);
    float mist=fbm(vec2(p.x*2.2-T*.022*(1.+f*.3)+f*4.,p.y*5.+f*2.));
    c=mix(c,haze,smoothstep(.36,.85,mist)*smoothstep(.24-f*.10,-.10-f*.13,p.y)*(.62-f*.10));
  }
  vec2 d=p-s; float an=atan(d.x,-d.y);
  c+=mix(vec3(.95,.68,.32),vec3(.12,.24,.28),N)*pow(noise(vec2(an*5.,T*.05)),2.)*smoothstep(.9,.1,length(d))*smoothstep(.03,.22,length(d))*smoothstep(.1,-.25,d.y)*.24;
  for(int i=0;i<16;i++){ float f=float(i); vec2 h=vec2(hash(vec2(f,1.)),hash(vec2(f,2.)));
    vec2 q=vec2((h.x-.5)*1.7+.07*sin(T*.21+f*2.),-.42+h.y*.48+.05*sin(T*.29+f*4.)); float r=length(p-q);
    c+=vec3(1.,.82,.30)*(exp(-r*r*9000.)*1.6+exp(-r*r*700.)*.35)*(.55+.45*sin(T*.55+f*1.9))*mix(.55,1.,N); }
  return c;
}`,
  desert: `
float dune(float x,float o,float a){ float v=noise(vec2(x+o,o)); return a*(v+.35*noise(vec2(x*2.1+o,o+5.))); }
vec3 scene(vec2 p){
  vec2 s=vec2(-.34,mix(.13,.27,N)); float y=p.y+.12;
  vec3 c=mix(mix(vec3(1.05,.52,.28),vec3(.62,.34,.46),smoothstep(0.,.28,y)),vec3(.16,.21,.44),smoothstep(.15,.62,y));
  c=mix(c,mix(vec3(.16,.10,.24),vec3(.010,.014,.06),smoothstep(0.,.45,y)),N);
  vec2 q=mat2(.82,-.57,.57,.82)*p; float mw=exp(-pow((q.y-.10+.10*(fbm(q*2.)-.5))*5.,2.));
  c+=N*mw*(vec3(.20,.16,.36)*fbm(q*4.+2.)*1.3+vec3(.35,.22,.20)*pow(fbm(q*7.),2.)*1.1);
  c+=(stars(p)*(1.+mw)+meteor(p))*N;
  float cl=smoothstep(.50,.85,fbm(vec2(p.x*1.5+T*.010,p.y*8.)))*(1.-N)*smoothstep(.0,.2,y); c=mix(c,vec3(1.1,.58,.45),cl*.5);
  c+=mix(vec3(1.,.58,.26),vec3(.30,.34,.60),N)*glow(p,s,.27)*.62;
  c=mix(c,mix(vec3(1.9,1.25,.65),vec3(.95,.98,1.08),N),smoothstep(mix(.075,.034,N),mix(.071,.031,N),length(p-s)));
  for(int i=0;i<5;i++){ float f=float(i),k=1.15+f*.32,o=f*7.7+2.,x=p.x*k+T*.0022*(f+1.),b=.02-f*.115;
    float h=b+dune(x*1.5,o,.17),e=.012,dp=h-p.y;
    // Shadows lean away from the crest instead of falling straight down.
    float xs=x+dp*(1.5+.9*sin(x*2.3+f))+.05*noise(vec2(x*3.,dp*9.)), sl=(dune((xs+e)*1.5,o,.17)-dune((xs-e)*1.5,o,.17))/(2.*e);
    float in_=smoothstep(.002,-.002,p.y-h);
    float lit=smoothstep(.16,-.22,-sl*.9+.05)*exp(-dp*1.6);
    float rip=.5+.5*sin((p.y*150.+sl*30.+noise(vec2(x*9.,p.y*26.))*7.)/(1.+f*.25));
    vec3 lo=mix(mix(vec3(.62,.30,.24),vec3(.22,.085,.085),f/4.),mix(vec3(.10,.07,.17),vec3(.012,.010,.035),f/4.),N);
    vec3 hi=mix(mix(vec3(1.15,.66,.38),vec3(.86,.40,.20),f/4.),mix(vec3(.26,.22,.42),vec3(.09,.08,.19),f/4.),N);
    vec3 d=mix(lo,hi,clamp(lit,0.,1.))*(.93+.10*rip);
    d+=mix(vec3(.9,.48,.24),vec3(.12,.11,.22),N)*exp(-dp*60.)*.28;
    c=mix(c,d,in_);
    float dust=fbm(vec2(p.x*3.-T*.10*(1.+f*.2),p.y*16.+f*3.)); 
    c+=mix(vec3(.75,.42,.24),vec3(.09,.09,.18),N)*smoothstep(.45,.85,dust)*exp(-pow((p.y-h)*17.,2.))*.42;
  }
  return c;
}`,
  clouds: `
vec3 scene(vec2 p){
  vec2 s=vec2(.12,.16); float y=p.y+.05;
  vec3 c=mix(mix(vec3(1.10,.58,.36),vec3(.72,.38,.58),smoothstep(0.,.24,y)),vec3(.18,.24,.55),smoothstep(.12,.58,y));
  c=mix(c,mix(vec3(.10,.13,.30),vec3(.010,.018,.065),smoothstep(0.,.5,y)),N);
  c+=(stars(p)+meteor(p))*N*smoothstep(0.,.25,y);
  float hi=smoothstep(.45,.85,fbm(vec2(p.x*1.4+T*.008,p.y*5.+3.))); c=mix(c,mix(vec3(1.15,.62,.58),vec3(.12,.16,.32),N),hi*.42*smoothstep(.02,.2,y));
  c+=mix(vec3(1.,.55,.25),vec3(.35,.42,.72),N)*glow(p,s,.30)*.70;
  c=mix(c,mix(vec3(1.9,1.3,.75),vec3(.95,1.,1.1),N),smoothstep(mix(.060,.042,N),mix(.055,.038,N),length(p-s)));
  for(int i=0;i<7;i++){ float f=float(i),k=3.4-f*.36,b=.03-f*.085,x=p.x*k+T*.012*(1.+f*.55)+f*5.3;
    float n=fbm(vec2(x,f*3.+T*.012+p.y*k*.9)), n2=fbm(vec2(x*2.3+3.,p.y*k*2.6-T*.02+f));
    float h=b+(n-.45)*.30+(n2-.5)*.07, d=h-p.y, m=smoothstep(-.012,.035,d);
    float lit=exp(-max(d,0.)*(11.-f*.6))*(.6+.6*n2)*(.55+.75*glow(vec2(p.x,0.),vec2(s.x,0.),.55));
    vec3 lo=mix(mix(vec3(.62,.38,.52),vec3(.24,.19,.40),f/6.),mix(vec3(.07,.09,.21),vec3(.016,.022,.065),f/6.),N);
    vec3 up=mix(mix(vec3(1.35,.78,.52),vec3(1.05,.52,.50),f/6.),mix(vec3(.38,.44,.72),vec3(.18,.22,.44),f/6.),N);
    c=mix(c,mix(lo*(.75+.5*n2),up,clamp(lit,0.,1.)),m*.96); }
  return c;
}`,
};

class Wallpaper {
  constructor(canvas) {
    this.canvas = canvas;
    const options = { alpha: false, antialias: false, depth: false, powerPreference: "low-power", preserveDrawingBuffer: false };
    // Without a real graphics card the still pictures are used instead.
    this.gl = canvas.getContext("webgl", { ...options, failIfMajorPerformanceCaveat: true });
    if (!this.gl) return;
    this.setUp();
    // The graphics card can restart, e.g. after sleep or a driver update.
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    canvas.addEventListener("webglcontextrestored", () => this.setUp());
  }

  setUp() {
    this.programs = {};
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.gl.createBuffer());
    this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), this.gl.STATIC_DRAW);
  }

  program(name) {
    if (this.programs[name]) return this.programs[name];
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }"],
      [gl.FRAGMENT_SHADER, SHADER_START + SCENES[name] + SHADER_END],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`${name}: ${gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
    }
    const at = Object.fromEntries(["R", "T", "N"].map((u) => [u, gl.getUniformLocation(program, u)]));
    return (this.programs[name] = { program, at });
  }

  draw(name, seconds, night) {
    const { gl, canvas } = this;
    if (gl.isContextLost()) return;
    const { program, at } = this.program(name);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(at.R, canvas.width, canvas.height);
    gl.uniform1f(at.T, seconds);
    gl.uniform1f(at.N, night);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
