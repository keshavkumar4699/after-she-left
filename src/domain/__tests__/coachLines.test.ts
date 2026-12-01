import { powerInsight, weekCoachLine } from '../insights';

const w = (done: number, planned: number) => ({ done, planned, ratio: planned ? done / planned : 0 });

describe('weekCoachLine', () => {
  it('says what the number means, kindly', () => {
    expect(weekCoachLine(w(0, 0), w(3, 5))).toMatch(/Nothing was planned/);
    expect(weekCoachLine(w(9, 10), w(5, 10))).toMatch(/kept 9 of 10 promises \(90%\)/);
    expect(weekCoachLine(w(7, 10), w(5, 10))).toMatch(/Up 20 points/);
    expect(weekCoachLine(w(5, 10), w(8, 10))).toMatch(/A harder week: 5 of 10/);
    expect(weekCoachLine(w(3, 10), w(3, 10))).toMatch(/Fewer, smaller habits/);
    expect(weekCoachLine(w(6, 10), w(6, 10))).toMatch(/60% this week/);
  });

  it('frames slips as lessons', () => {
    expect(weekCoachLine(w(6, 10), w(6, 10), 2)).toMatch(/2 slips this month: each one is a lesson, not a verdict/);
    expect(weekCoachLine(w(6, 10), w(6, 10), 1)).toMatch(/One slip/);
  });
});

describe('powerInsight', () => {
  it('names the biggest source of power and a tip', () => {
    expect(powerInsight({ total: 0, habits: 0, checkins: 0, lessons: 0, reviews: 0, prayers: 0, milestones: 0 })).toMatch(/Every habit/);
    expect(powerInsight({ total: 100, habits: 60, checkins: 10, lessons: 20, reviews: 5, prayers: 5, milestones: 0 })).toBe(
      '60% of your power comes from habits. Checking in after a hard moment is worth 15, even if it went badly.',
    );
    expect(powerInsight({ total: 100, habits: 10, checkins: 50, lessons: 20, reviews: 10, prayers: 10, milestones: 0 })).toMatch(/^50% of your power comes from check-ins\. Habits/);
  });
});
