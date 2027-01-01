#version 300 es
precision highp float;

// Runs once per bird. The results are captured with transform feedback, so positions never leave the GPU.
in vec3 aPosition;
in vec3 aVelocity;
in vec3 aTarget;

uniform float uTime;
uniform float uDelta;
uniform float uFreedom;
uniform vec3 uPointer;
uniform vec3 uPointerVelocity;
uniform float uPointerForce;

out vec3 vPosition;
out vec3 vVelocity;

float hash(float n) { return fract(sin(n) * 43758.5453); }

// Divergence-free flow built from sines: cheaper than curl noise and close enough at this density.
vec3 flow(vec3 p, float t) {
  return vec3(
    sin(p.y * 1.7 + t) + cos(p.z * 2.3 - t * 0.7),
    sin(p.z * 1.9 + t * 0.8) + cos(p.x * 2.1 + t * 0.6),
    sin(p.x * 1.5 - t * 0.9) + cos(p.y * 2.6 + t * 0.5)
  );
}

// Bends the resting cloud into the long folding sheets that starlings make.
vec3 flockShape(vec3 p, float t) {
  float twist = p.x * 1.1 + t * 0.45;
  p.yz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * p.yz;
  p.y += 0.55 * sin(p.x * 1.6 - t * 0.9) + 0.22 * sin(p.x * 3.7 + t * 1.3);
  p.x *= 1.25 + 0.3 * sin(t * 0.37);
  p.z += 0.4 * cos(p.x * 1.3 + t * 0.6);
  return p + vec3(0.5 * sin(t * 0.31), 0.25 * sin(t * 0.47), 0.0);
}

void main() {
  float seed = hash(float(gl_VertexID) * 0.137);
  vec3 target = mix(aTarget, flockShape(aTarget, uTime + seed * 0.35), uFreedom);

  vec3 force = (target - aPosition) * mix(9.0 + 9.0 * seed, 5.0, uFreedom);
  force += flow(aPosition * 1.4 + seed * 0.3, uTime * 1.2) * mix(0.28, 1.1, uFreedom);

  vec3 away = aPosition - uPointer;
  away.z *= 0.35;
  float reach = exp(-dot(away, away) * 5.0) * uPointerForce;
  force += (normalize(away + 1e-4) * 34.0 + uPointerVelocity * 9.0) * reach;

  vec3 velocity = (aVelocity + force * uDelta) * exp(-uDelta * (3.4 + seed));
  vVelocity = velocity;
  vPosition = aPosition + velocity * uDelta;
}
