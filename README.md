# Murmuration

A flock of up to 160,000 birds simulated on the GPU. Type a word and the flock writes it across an evening sky.

Pet project, written in raw WebGL 2 without libraries.

## What is inside

- **Transform feedback.** Positions and velocities live in GPU buffers and are updated by a vertex shader, so nothing is copied back to the CPU.
- **Density instead of glow.** Birds add up in a half-float texture, and the sky shader darkens by that density. Overlapping birds look like a real flock.
- **Any shape.** Words and silhouettes are drawn to a canvas, and birds are spread over the filled pixels.
- **Slow devices.** The number of birds drops until the frame rate holds.
- Recovers from a lost WebGL context and slows down for reduced motion.

```sh
npm install
npm run dev
npm test
```

## Stack

WebGL 2, GLSL ES 3.0, TypeScript, Vite, Vitest
