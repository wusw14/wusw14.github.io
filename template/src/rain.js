import * as THREE from 'three'

// Each streak is a narrow billboard in world space, depth-tested against the town.
export function fallingRain(uniforms) {
  const geo = new THREE.InstancedBufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -1,0,0, 1,0,0, -1,1,0, 1,1,0
  ],3))
  geo.setIndex([0,1,2,2,1,3])
  const seeds = new Float32Array(2400*4)
  for (let i=0; i<seeds.length; i++) seeds[i] = Math.random()
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds,4))
  geo.instanceCount = seeds.length/4
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      attribute vec4 seed;
      uniform float time;
      uniform float rain;
      uniform bool tall;
      uniform bool towpath;
      varying float opacity;
      varying vec2 local;
      void main() {
        float z = 2.4 + seed.z*16.;
        float speed = 3.4 + seed.w*2.7;
        float ceiling = 2. + z*(tall ? .82 : .44);
        float fall = seed.y + time*speed/ceiling;
        float y = (1.-fract(fall))*ceiling;
        float x = (fract(seed.x+.618*floor(fall))-.5)*(tall ? 1.05 : 1.68)*z + y*.105;
        float span = (.044+seed.w*.095)*position.y;
        vec3 p = vec3(x+position.x*(.002+z*.00027)+span*.105, y+span, -z);
        local = position.xy;
        opacity = rain*(.068+seed.w*.20)*smoothstep(.0,.12,y);
        if (towpath) opacity *= .48;
        gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      varying float opacity;
      varying vec2 local;
      void main() {
        gl_FragColor = vec4(.79,.89,.95,opacity*(1.-abs(local.x))*(1.-local.y));
      }`
  })
  const mesh = new THREE.Mesh(geo, material)
  mesh.frustumCulled = false
  return mesh
}
