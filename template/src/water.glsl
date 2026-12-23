varying vec3 vWorld;
varying vec4 vPlate;
uniform sampler2D noiseMap;
uniform float time;
uniform bool tall;
uniform float rain;
uniform vec3 rings[4];

// A damped packet of concentric capillary waves. The slope bends reflections.
vec2 pulse(float dist, float age, float size) {
  float r = dist/size;
  float width = max(.026, fwidth(r)*.5);
  float phase = r - age;
  float envelope = (1.-smoothstep(.0,.23,abs(phase))) * (1.-smoothstep(.15,1.,age));
  float peak = exp(-phase*phase/(width*width));
  return vec2(cos(phase*42.)*envelope, peak*(1.-age));
}

vec2 rainfall(vec2 p) {
  vec2 cell = floor(p);
  vec4 seed = texture2D(noiseMap,(cell+.5)/256.);
  float cycle = time*(.26+.22*seed.z) + seed.w;
  vec2 origin = .5 + (fract(seed.xy*13.7+floor(cycle)*.618)-.5)*.32;
  float age = fract(cycle) * 3.1;
  return pulse(length(fract(p)-origin), age, .32) * (1.-step(1.,age));
}

void main() {
  vec2 p = vWorld.xz;
  vec2 px = vPlate.xy/vPlate.z;
  float edge = smoothstep(0.,24.,vPlate.w/vPlate.z);
  float nearWater = smoothstep(500.,920.,px.y);
  if (towpath) nearWater = smoothstep(466.,936.,px.y);
  if (tall) nearWater = smoothstep(towpath?847.:910.,1590.,px.y);
  float t = time;
  // Smooth waves, fine cross-waves, and a high frequency wind texture.
  vec2 n1 = texture2D(noiseMap, (p*vec2(2.7,4.1)+vec2(.54,.82)*t)/256.).xy-.5;
  vec2 n2 = texture2D(noiseMap, (p*vec2(7.4,13.1)+vec2(-1.4,2.1)*t+n1)/256.).zw-.5;
  vec2 n3 = texture2D(noiseMap, (p*vec2(16.,31.)+vec2(.9,-2.8)*t+n2*.7)/256.).xy-.5;
  vec2 wave = n1 + .69*n2 + .33*n3;
  wave.y += .23*sin(dot(p,vec2(3.,18.))+1.75*t+2.*n1.y);
  wave.x += .18*sin(dot(p,vec2(4.,6.))-1.5*t);
  vec2 drops = rainfall(p*1.65) * rain;
  for (int i=0; i<4; i++) {
    float age = (t-rings[i].z)/2.25;
    if (age<1.) drops += 3.5*pulse(length(p-rings[i].xy), age, .88);
  }
  vec2 distortion = wave * vec2(6.,10.) + drops.x*vec2(1.4,5.);
  // The towpath already includes fine wind ripples in its reflections.
  if (towpath) distortion *= vec2(.48,.36);
  vec2 uv = (px + distortion*edge*(.21+.79*nearWater))/plateSize;
  uv.y = 1.-uv.y;
  vec3 c = sceneColor(uv);
  vec3 glint = sceneColor(uv+vec2(.0008,.008)*wave.y*edge);
  c = mix(c,glint,towpath ? .12 : .33);
  // Silver glints follow the cool reflection, amber ones follow the lanterns.
  float silver = smoothstep(.43,.92,min(c.b,c.g))*dusk;
  float amber = smoothstep(.17,.50,c.r-c.b)*smoothstep(.48,.87,c.r);
  vec3 sparkle = vec3(.11,.15,.2)*silver + vec3(.15,.105,.055)*amber;
  c += sparkle*edge*smoothstep(.04,.54,wave.y);
  c += (towpath ? .62 : 1.)*edge*(.28+.72*nearWater)*(wave.y*.041 + (.19*drops.y+.045*drops.x)*vec3(.72,.91,1.));
  gl_FragColor = vec4(c,1.);
}
