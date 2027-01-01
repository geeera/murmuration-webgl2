#version 300 es
precision highp float;

in vec3 aPosition;
in vec3 aVelocity;

uniform vec2 uScale;
uniform vec2 uShift;
uniform float uYaw;
uniform float uPointSize;

out float vDensity;

void main() {
  float c = cos(uYaw);
  float s = sin(uYaw);
  vec3 p = vec3(c * aPosition.x + s * aPosition.z, aPosition.y, c * aPosition.z - s * aPosition.x);
  float depth = 6.0 - p.z;
  float perspective = 6.0 / depth;
  gl_Position = vec4(p.xy * perspective * uScale + uShift, 0.0, 1.0);

  // Wings open and close: a bird seen from above covers more sky than one seen edge-on.
  float flap = 0.75 + 0.25 * sin(float(gl_VertexID) * 1.7 + aVelocity.y * 6.0);
  float size = uPointSize * perspective * flap;
  gl_PointSize = max(size, 1.0);
  vDensity = min(size * size, 1.0);
}
