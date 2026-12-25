import { useEffect, useRef, useState } from "react";
// Locally generated non-musical noise. No external streams or microphone access.
export default function Ambience() {
  const audio = useRef<AudioContext | null>(null);
  const [state, set] = useState("off");
  function stop() {
    const ctx = audio.current;
    audio.current = null;
    if (ctx) void ctx.close().catch(() => {});
  }
  useEffect(() => stop, []);
  async function toggle() {
    if (audio.current) {
      stop();
      set("off");
      return;
    }
    try {
      const ctx = new AudioContext();
      audio.current = ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain();
      noise.buffer = buffer;
      noise.loop = true;
      filter.type = "lowpass";
      filter.frequency.value = 700;
      gain.gain.value = 0.045;
      noise.connect(filter).connect(gain).connect(ctx.destination);
      await ctx.resume();
      noise.start();
      set("on");
    } catch {
      stop();
      set("unavailable");
    }
  }
  return (
    <button type="button" aria-pressed={state === "on"} onClick={toggle}>
      {state === "on"
        ? "Stop soft noise"
        : state === "off"
          ? "Play soft noise"
          : "Audio unavailable · Retry"}
    </button>
  );
}
