export function formatTime(totalSec: number) {
  const whole = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(whole / 60).toString().padStart(2, "0");
  const s = (whole % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}
