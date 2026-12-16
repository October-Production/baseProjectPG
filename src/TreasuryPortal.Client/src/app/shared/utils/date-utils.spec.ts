import { addDays, toIsoDate } from './date-utils';

describe('addDays', () => {
  it('T+N от даты угоди — календарные дни, через конец месяца и года', () => {
    expect(toIsoDate(addDays(new Date(2026, 11, 30), 2))).toBe('2027-01-01');
    expect(toIsoDate(addDays(new Date(2026, 1, 27), 1))).toBe('2026-02-28');
  });

  it('T+0 — тот же день, исходная дата не меняется', () => {
    const dealDate = new Date(2026, 2, 28);
    expect(toIsoDate(addDays(dealDate, 0))).toBe('2026-03-28');
    expect(toIsoDate(addDays(dealDate, 1))).toBe('2026-03-29');
    expect(toIsoDate(dealDate)).toBe('2026-03-28');
  });
});
