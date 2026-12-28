/** A WAV file of a made-up voice. `noise` makes it rough: 0 is clean. Each call gives the same sound. */
export function pretendWav({ ms = 600, noise = 0, volume = 0.1, leadMs = 50, pitch = 120 } = {}): Uint8Array {
  const rate = 24_000;
  const lead = (leadMs * rate) / 1000;
  const samples = new Int16Array(lead + (ms * rate) / 1000 + rate / 2);
  let seed = 7;
  for (let index = 0; index < (ms * rate) / 1000; index += 1) {
    seed = (seed * 16_807) % 2_147_483_647;
    const time = (2 * Math.PI * pitch * index) / rate;
    const voice = Math.sin(time) + 0.5 * Math.sin(2 * time) + 0.3 * Math.sin(5 * time);
    samples[lead + index] = Math.round(32_767 * volume * (voice * (1 - noise) + (seed / 1_073_741_824 - 1) * noise));
  }

  const file = Buffer.alloc(44 + samples.byteLength);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + samples.byteLength, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(samples.byteLength, 40);
  Buffer.from(samples.buffer).copy(file, 44);
  return new Uint8Array(file);
}
