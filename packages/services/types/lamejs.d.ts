/** The package has types, but not in a place where TypeScript looks. */
declare module '@breezystack/lamejs' {
  export class Mp3Encoder {
    constructor(channels: number, sampleRate: number, kbps: number)
    encodeBuffer(samples: Int16Array): Int8Array
    flush(): Int8Array
  }
}
