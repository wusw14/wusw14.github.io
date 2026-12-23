// Registered day/night images share one projection and one wave field.
uniform vec2 plateSize;
uniform float dusk;
uniform bool towpath;
uniform sampler2D daylight;
uniform sampler2D moonlight;

vec3 sceneColor(vec2 uv) {
  if (dusk <= .001) return texture2D(daylight,uv).rgb;
  if (dusk >= .999) return texture2D(moonlight,uv).rgb;
  return mix(texture2D(daylight,uv).rgb, texture2D(moonlight,uv).rgb, dusk);
}
