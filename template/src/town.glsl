uniform sampler2D noiseMap;
uniform float time;
uniform bool tall;
varying vec4 vPlate;

float glow(vec2 offset, float radius) {
  vec2 d = offset / radius;
  return exp(-dot(d,d));
}

void main() {
  vec2 px = vPlate.xy / vPlate.z;
  vec2 uv = px/plateSize;
  uv.y = 1.-uv.y;
  if (towpath) {
    // Drift the cloud layer, with a generous stationary band over the skyline.
    float sky = smoothstep(tall ? .68 : .79,.94,uv.y);
    vec2 wind = vec2(.009,.0015)*sin(time*.057);
    vec3 color = sceneColor(uv + wind*sky);
    // A wisp of haze at the vanishing point, clear of the stone deck.
    vec2 delta = px - (tall ? vec2(331.,832.) : vec2(678.,456.));
    float haze = glow(delta*vec2(1.,5.),tall ? 136. : 232.);
    float drift = texture2D(noiseMap,px*vec2(.00006,.0003) + vec2(time*.0011,0.)).r;
    color = mix(color,mix(vec3(1.,.83,.78),vec3(.33,.51,.74),dusk),haze*drift*.19);
    gl_FragColor = vec4(color,1.);
    return;
  }
  vec3 c = sceneColor(uv);
  float light = glow(px-vec2(1332.,580.),45.) + glow(px-vec2(1404.,301.),68.)
    + glow(px-vec2(1623.,190.),99.) + glow(px-vec2(177.,384.),50.);
  if (tall) light = glow(px-vec2(665.,975.),31.) + glow(px-vec2(731.,798.),38.)
    + glow(px-vec2(865.,728.),62.) + glow(px-vec2(79.,833.),32.);
  float flicker = sin(time*2.5+px.x*.01) + .55*sin(time*4.2+px.y*.01);
  c += vec3(1.,.49,.15)*light*dusk*(.10 + .016*flicker);

  // Low drifting vapour behind the lintel and above the parapet.
  float mist = glow((px-vec2(965.,513.))*vec2(1.,2.),99.)
    + glow((px-vec2(990.,227.))*vec2(1.,2.3),244.);
  if (tall) mist = glow((px-vec2(465.,921.))*vec2(1.,2.),48.)
    + glow((px-vec2(520.,745.))*vec2(1.,2.),171.);
  float cloud = texture2D(noiseMap,px*vec2(.000075,.00022) + time*vec2(.0018,.0002)).r;
  c = mix(c, mix(vec3(.97,.91,.85),vec3(.39,.58,.83),dusk), cloud*mist*.15);
  gl_FragColor = vec4(c,1.);
}
