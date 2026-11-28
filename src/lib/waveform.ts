const BAR_COUNT = 44;

/** RMS peaks (0–1) from an audio file. Returns undefined if the browser cannot decode it. */
export async function computeAudioPeaks(
  bytes: ArrayBuffer,
  count: number = BAR_COUNT,
): Promise<number[] | undefined> {
  if (typeof AudioContext === "undefined") {
    return undefined;
  }
  const ctx = new AudioContext();
  try {
    const buffer = await ctx.decodeAudioData(bytes.slice(0));
    const channel = buffer.getChannelData(0);
    const bucket = Math.floor(channel.length / count);
    if (bucket < 1) {
      return undefined;
    }
    const peaks: number[] = [];
    for (let i = 0; i < count; i += 1) {
      let sum = 0;
      const start = i * bucket;
      for (let j = 0; j < bucket; j += 1) {
        const sample = channel[start + j] ?? 0;
        sum += sample * sample;
      }
      peaks.push(Math.sqrt(sum / bucket));
    }
    const max = Math.max(...peaks, 0.0001);
    return peaks.map((peak) => Math.max(0.08, Math.min(1, peak / max)));
  } catch {
    return undefined;
  } finally {
    await ctx.close().catch(() => undefined);
  }
}
