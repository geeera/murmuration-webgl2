import { expect, it } from 'vitest';
import { QualityGovernor } from './quality';

const run = (governor: QualityGovernor, seconds: number, frames: number): number => {
  for (let frame = 0; frame < frames; frame += 1) governor.addFrame(seconds);
  return governor.birdCount;
};

it('keeps the full flock on a fast device', () => {
  expect(run(new QualityGovernor(160_000), 1 / 60, 600)).toBe(160_000);
});

it('shrinks the flock on a slow device, down to a limit', () => {
  const governor = new QualityGovernor(160_000);
  expect(run(governor, 1 / 15, 45)).toBe(112_000);
  expect(run(governor, 1 / 15, 2_000)).toBe(20_000);
});

it('ignores the pause after a hidden tab', () => {
  expect(run(new QualityGovernor(160_000), 3, 500)).toBe(160_000);
});
