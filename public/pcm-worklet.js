// Runs on the browser's audio thread. It receives raw sound from the mic/tab
// (decimal numbers between -1 and 1) and turns it into 16-bit whole numbers,
// which is the format AssemblyAI wants (pcm_s16le).
// It collects 1600 samples (= 100 ms at 16 kHz) and posts them to the page.
class PcmWorklet extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Int16Array(1600);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;

    for (let i = 0; i < channel.length; i++) {
      const s = Math.max(-1, Math.min(1, channel[i]));
      this.buffer[this.filled++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.filled === this.buffer.length) {
        const out = this.buffer.slice().buffer; // copy, then send it to the page
        this.port.postMessage(out, [out]);
        this.filled = 0;
      }
    }
    return true; // keep running
  }
}

registerProcessor("pcm-worklet", PcmWorklet);
