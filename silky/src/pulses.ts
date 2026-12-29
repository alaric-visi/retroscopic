import { COUNTS } from './shared';

const NEVER = 1e3; // an age at which nothing is left of a pulse

/** Waves that spread from the middle of the silk. Each is only an age, in seconds. */
export class Pulses {
  private readonly ages = new Array<number>(COUNTS.PULSES).fill(NEVER);
  private next = 0;

  get all(): readonly number[] {
    return this.ages;
  }

  /** Starts a pulse, in place of the oldest. */
  start(): void {
    this.ages[this.next] = 0;
    this.next = (this.next + 1) % this.ages.length;
  }

  advance(step: number): void {
    this.ages.forEach((age, i) => { this.ages[i] = Math.min(age + step, NEVER); });
  }
}
