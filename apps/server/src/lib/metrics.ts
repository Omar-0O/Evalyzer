const latencySamples: number[] = [];
const MAX_SAMPLES = 100;

export function recordApiLatency(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return;
  latencySamples.push(ms);
  if (latencySamples.length > MAX_SAMPLES) {
    latencySamples.shift();
  }
}

export function getAvgApiLatencyMs(): number {
  if (latencySamples.length === 0) return 1;
  const sum = latencySamples.reduce((acc, v) => acc + v, 0);
  return Math.max(1, Math.round(sum / latencySamples.length));
}
