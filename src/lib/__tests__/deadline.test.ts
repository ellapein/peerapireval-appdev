import { describe, expect, it } from 'vitest';
import {
  computeCountdown,
  fromDateTimeLocalValue,
  getDeadlineForTerm,
  toDateTimeLocalValue,
} from '../deadline';

describe('deadline helpers', () => {
  it('retrieves Midterm and Final deadlines from a team record', () => {
    const mid = new Date('2026-12-10T23:59:00');
    const fin = new Date('2026-12-20T23:59:00');
    const team = { code: 'CAP-A', midtermDeadline: mid, finalDeadline: fin };

    expect(getDeadlineForTerm(team, 'Midterm')).toEqual(mid);
    expect(getDeadlineForTerm(team, 'Final')).toEqual(fin);
    expect(getDeadlineForTerm({ code: 'CAP-B' }, 'Midterm')).toBeNull();
  });

  it('computes days, hours, minutes, seconds and semantic urgency tiers', () => {
    const now = new Date('2026-12-03T10:00:00Z');

    // > 72h remaining -> ontrack / info
    const far = computeCountdown(new Date('2026-12-08T12:30:15Z'), now);
    expect(far.isExpired).toBe(false);
    expect(far.days).toBe(5);
    expect(far.hours).toBe(2);
    expect(far.minutes).toBe(30);
    expect(far.seconds).toBe(15);
    expect(far.urgency).toBe('ontrack');
    expect(far.tone).toBe('info');

    // < 72h remaining -> soon / todo
    const soon = computeCountdown(new Date('2026-12-05T10:00:00Z'), now);
    expect(soon.urgency).toBe('soon');
    expect(soon.tone).toBe('todo');

    // < 24h remaining -> critical / danger
    const critical = computeCountdown(new Date('2026-12-04T04:00:00Z'), now);
    expect(critical.urgency).toBe('critical');
    expect(critical.tone).toBe('danger');

    // Past due -> expired / danger
    const past = computeCountdown(new Date('2026-12-03T07:45:00Z'), now);
    expect(past.isExpired).toBe(true);
    expect(past.days).toBe(0);
    expect(past.overdueLabel).toBe('2h 15m');
    expect(past.urgency).toBe('expired');
    expect(past.tone).toBe('danger');

    // All completed overrides urgency to done
    const done = computeCountdown(new Date('2026-12-04T04:00:00Z'), now, { allCompleted: true });
    expect(done.urgency).toBe('done');
    expect(done.tone).toBe('done');
  });

  it('round-trips datetime-local input strings cleanly', () => {
    const sample = new Date(2026, 11, 15, 23, 59, 0, 0);
    const localStr = toDateTimeLocalValue(sample);
    expect(localStr).toBe('2026-12-15T23:59');
    const parsed = fromDateTimeLocalValue(localStr);
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11);
    expect(parsed.getDate()).toBe(15);
    expect(parsed.getHours()).toBe(23);
    expect(parsed.getMinutes()).toBe(59);
    expect(fromDateTimeLocalValue('')).toBeNull();
  });
});
