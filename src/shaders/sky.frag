#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uDensity;
uniform float uDensityScale;
uniform float uAspect;
uniform float uTime;
uniform vec3 uTop;
uniform vec3 uMiddle;
uniform vec3 uHorizon;
uniform vec3 uBird;
uniform vec2 uSun;
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int octave = 0; octave < 4; octave++) {
    sum += weight * noise(p);
    p *= 2.03;
    weight *= 0.5;
  }
  return sum;
}

float ridge(float x, float base, float height, float frequency, float offset) {
  return base + height * fbm(vec2(x * frequency + offset, offset));
}

void main() {
  float y = vUv.y;
  vec3 color = mix(uHorizon, uMiddle, smoothstep(0.08, 0.52, y));
  color = mix(color, uTop, smoothstep(0.45, 1.05, y));

  vec2 toSun = (vUv - uSun) * vec2(uAspect, 1.0);
  float distanceToSun = length(toSun);
  color += uHorizon * 0.3 * exp(-distanceToSun * 3.4);
  color = min(color, vec3(1.0, 0.9, 0.78));
  color = mix(color, vec3(1.0, 0.97, 0.88), smoothstep(0.075, 0.071, distanceToSun) );

  float clouds = fbm(vec2(vUv.x * uAspect * 1.3 + uTime * 0.006, y * 7.0));
  color = mix(color, mix(uHorizon, vec3(1.0), 0.35), smoothstep(0.5, 0.85, clouds) * 0.3 * smoothstep(0.15, 0.4, y));

  float x = vUv.x * uAspect;
  for (int layer = 0; layer < 3; layer++) {
    float depth = float(layer);
    float line = ridge(x, 0.15 - depth * 0.052, 0.13 - depth * 0.02, 1.4 + depth * 1.3, 3.7 + depth * 9.1);
    vec3 hill = mix(mix(uHorizon, uBird, 0.42 + depth * 0.25), uBird, smoothstep(line, line - 0.25, y));
    color = mix(color, hill, smoothstep(line + 0.002, line - 0.002, y));
  }

  float density = texture(uDensity, vUv).r * uDensityScale;
  color = mix(uBird, color, exp(-density));

  // Dithering hides the banding of a wide 8-bit gradient.
  color += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0;
  outColor = vec4(color, 1.0);
}
