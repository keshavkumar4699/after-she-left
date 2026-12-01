import type { Checkin, Goal, Prayer } from '../types';
import {
  LEAGUES,
  leagueFor,
  leaguedUp,
  PATH_IDS,
  PATHS,
  POWER,
  pandaLine,
  pandaState,
  powerBreakdown,
  unlockedAbilities,
} from '../progression';
import { log, mistake } from './fixtures';

const TODAY = '2026-10-05';

const checkin = (on: string, outcome: Checkin['outcome'], extra: Partial<Checkin> = {}): Checkin => ({
  id: `k_${on}_${outcome}_${Math.random()}`,
  createdAt: 0,
  updatedAt: 0,
  circumstanceId: null,
  mistakeIds: [],
  outcome,
  on,
  ...extra,
});

describe('power', () => {
  it('is derived from the records, so un-doing a habit lowers it again', () => {
    const logs = [log('a', TODAY, 'done'), log('b', TODAY, 'done'), log('c', TODAY, 'planned'), log('d', '2026-10-04', 'skipped')];
    expect(powerBreakdown({ logs, checkins: [], mistakes: [], prayers: [], goals: [] }).total).toBe(2 * POWER.habitDone);
    const undone = [log('a', TODAY, 'done'), log('b', TODAY, 'planned')];
    expect(powerBreakdown({ logs: undone, checkins: [], mistakes: [], prayers: [], goals: [] }).total).toBe(POWER.habitDone);
  });

  it('rewards honesty as well as success, and ignores deleted records', () => {
    const b = powerBreakdown({
      logs: [log('a', TODAY, 'done', { deletedAt: 1 })],
      checkins: [checkin(TODAY, 'avoided'), checkin(TODAY, 'repeated'), checkin(TODAY, 'avoided', { deletedAt: 1 })],
      mistakes: [mistake({ review: { stage: 3, nextReviewOn: TODAY, lapses: 0 } }), mistake({ deletedAt: 1 })],
      prayers: [{ id: TODAY, day: TODAY } as Prayer, { id: 'x', day: '2026-10-04', deletedAt: 1 } as Prayer],
      goals: [{ milestones: [{ id: '1', title: 'a', done: true }, { id: '2', title: 'b', done: false }] } as unknown as Goal],
      cardStages: [2, 1],
    });
    expect(b).toEqual({
      habits: 0,
      checkins: POWER.avoided + POWER.honestCheckin,
      lessons: POWER.lessonRecorded,
      reviews: 3 * POWER.reviewStage,
      prayers: POWER.prayerDay,
      milestones: POWER.milestone,
      cards: 3 * POWER.cardStage,
      total: POWER.avoided + POWER.honestCheckin + POWER.lessonRecorded + 3 * POWER.reviewStage + POWER.prayerDay + POWER.milestone + 3 * POWER.cardStage,
    });
  });
});

describe('leagues', () => {
  it('starts at Iron and climbs through Silver, Gold, Platinum and Diamond', () => {
    expect(LEAGUES.map((l) => l.id)).toEqual(['iron', 'silver', 'gold', 'platinum', 'diamond']);
    expect(leagueFor(0)).toMatchObject({ league: { id: 'iron' }, next: { id: 'silver' }, progress: 0, toNext: 500 });
    expect(leagueFor(250).progress).toBeCloseTo(0.5);
    expect(leagueFor(500).league.id).toBe('silver');
    expect(leagueFor(1499).league.id).toBe('silver');
    expect(leagueFor(1500).league.id).toBe('gold');
    expect(leagueFor(99999)).toMatchObject({ league: { id: 'diamond' }, next: null, progress: 1, toNext: 0 });
    expect(leagueFor(-5).league.id).toBe('iron');
  });

  it('detects a league-up only when moving to a higher league', () => {
    expect(leaguedUp('iron', 'silver')).toBe(true);
    expect(leaguedUp('silver', 'silver')).toBe(false);
    expect(leaguedUp('gold', 'silver')).toBe(false);
    expect(leaguedUp(null, 'gold')).toBe(false);
  });
});

describe('paths', () => {
  it('every path has an ability for every league', () => {
    for (const id of PATH_IDS) {
      for (const l of LEAGUES) expect(PATHS[id].abilities[l.id].name.length).toBeGreaterThan(0);
    }
  });

  it('unlocks abilities up to the current league', () => {
    expect(unlockedAbilities('mage', 'iron').map((a) => a.name)).toEqual(['First Spark']);
    expect(unlockedAbilities('warrior', 'gold').map((a) => a.league)).toEqual(['iron', 'silver', 'gold']);
  });
});

describe('panda mood', () => {
  it('is radiant when everything planned today is done', () => {
    const s = pandaState({ logs: [log('a', TODAY, 'done'), log('b', TODAY, 'done')], checkins: [], today: TODAY });
    expect(s).toMatchObject({ mood: 'radiant', doneToday: 2, plannedToday: 2, energy: 1 });
  });

  it('is happy after the first habit, ready with nothing done yet', () => {
    expect(pandaState({ logs: [log('a', TODAY, 'done'), log('b', TODAY, 'planned')], checkins: [], today: TODAY }).mood).toBe('happy');
    expect(pandaState({ logs: [log('a', TODAY, 'planned')], checkins: [], today: TODAY }).mood).toBe('ready');
  });

  it('is kind after a slip and determined after a missed day', () => {
    expect(pandaState({ logs: [log('a', TODAY, 'planned')], checkins: [checkin('2026-10-04', 'repeated')], today: TODAY }).mood).toBe('resting');
    expect(pandaState({ logs: [log('a', '2026-10-04', 'planned'), log('a', TODAY, 'planned')], checkins: [], today: TODAY }).mood).toBe(
      'determined',
    );
  });

  it('energy is the last 7 days completion, ignoring skips', () => {
    const logs = [log('a', TODAY, 'done'), log('b', '2026-10-03', 'planned'), log('c', '2026-10-02', 'skipped'), log('d', '2026-09-20', 'done')];
    expect(pandaState({ logs, checkins: [], today: TODAY }).energy).toBe(0.5);
  });

  it('speaks in the voice of its path and never shames', () => {
    const line = pandaLine('resting', 'monk', TODAY);
    expect(line.endsWith('Breathe. One step.')).toBe(true);
    expect(line).not.toMatch(/fail|lazy|shame|disappoint/i);
    expect(pandaLine('ready', null, TODAY)).not.toContain('Shield up');
  });
});
