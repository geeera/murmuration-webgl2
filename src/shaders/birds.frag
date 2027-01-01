#version 300 es
precision highp float;

in float vDensity;
uniform float uOpacity;
out vec4 outColor;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float shape = smoothstep(1.0, 0.4, length(p));
  outColor = vec4(shape * vDensity * uOpacity, 0.0, 0.0, 1.0);
}
