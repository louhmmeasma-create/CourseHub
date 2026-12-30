import type { Content } from './structural.js';

// OBSERVER
export interface AppEvent { userId: number; message: string; }
type Observer = (e: AppEvent) => Promise<void> | void;
export class EventBus {
  private observers: Observer[] = [];
  subscribe(o: Observer) { this.observers.push(o); }
  async publish(e: AppEvent) { for (const o of this.observers) await o(e); }
}

// STRATEGY : calcul de progression interchangeable
export interface ProgressStrategy { compute(course: Content): number; }
export class LessonBased implements ProgressStrategy {
  compute(c: Content) { return c.count() ? Math.round(100 * c.done() / c.count()) : 0; }
}
export class ModuleWeighted implements ProgressStrategy { // chaque module a le même poids
  compute(c: Content) {
    const m = c.children(), s = new LessonBased();
    return m.length ? Math.round(m.reduce((t, x) => t + s.compute(x), 0) / m.length) : 0;
  }
}

// STATE : cycle de vie d'une inscription
export type Status = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED';
export abstract class RegState {
  approve(): Status { return this.no(); } reject(): Status { return this.no(); }
  cancel(): Status { return this.no(); } complete(): Status { return this.no(); }
  private no(): never { throw new Error('Transition interdite'); }
}
class Pending extends RegState { approve(): Status { return 'CONFIRMED'; } reject(): Status { return 'REJECTED'; } cancel(): Status { return 'CANCELLED'; } }
class Confirmed extends RegState { cancel(): Status { return 'CANCELLED'; } complete(): Status { return 'COMPLETED'; } }
class Rejected extends RegState {} class Cancelled extends RegState {} class Completed extends RegState {}
export const stateOf = (s: Status): RegState =>
  new ({ PENDING: Pending, CONFIRMED: Confirmed, REJECTED: Rejected, CANCELLED: Cancelled, COMPLETED: Completed }[s])();

// ITERATOR : parcours des leçons
export class LessonIterator implements Iterable<Content> {
  constructor(private root: Content) {}
  *[Symbol.iterator](): Generator<Content> {
    const kids = this.root.children();
    if (!kids.length) yield this.root;
    for (const k of kids) yield* new LessonIterator(k);
  }
}
