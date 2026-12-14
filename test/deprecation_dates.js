import assert from 'assert';
import {
  parseIsoDate,
  formatDate,
  startOfDay,
  resolveReferenceDate,
  findRemovalDate,
} from '../src/util/deprecation_dates';

const today = parseIsoDate('2025-06-15');

describe('deprecation dates', () => {
  describe('parseIsoDate', () => {
    it('parses valid calendar dates', () => {
      assert.equal(formatDate(parseIsoDate('2025-06-15')), '2025-06-15');
      assert.equal(formatDate(parseIsoDate('2024-02-29')), '2024-02-29');
    });

    [
      '2025-02-30',
      '2023-02-29',
      '2025-13-01',
      '2025-00-10',
      '2025-6-15',
      'x',
    ].forEach((text) => {
      it(`rejects ${text}`, () => {
        assert.strictEqual(parseIsoDate(text), null);
      });
    });
  });

  describe('startOfDay', () => {
    it('truncates to UTC midnight regardless of the time', () => {
      const date = startOfDay(Date.UTC(2025, 5, 15, 23, 59, 59));
      assert.equal(formatDate(date), '2025-06-15');
      assert.equal(date.getTime(), Date.UTC(2025, 5, 15));
    });
  });

  describe('resolveReferenceDate', () => {
    it('defaults to today', () => {
      assert.equal(resolveReferenceDate(undefined, today).date, today);
      assert.equal(resolveReferenceDate('', today).date, today);
      assert.equal(resolveReferenceDate('today', today).date, today);
      assert.equal(resolveReferenceDate('NOW', today).date, today);
    });

    it('accepts a fixed date', () => {
      const { date } = resolveReferenceDate('2030-01-31', today);
      assert.equal(formatDate(date), '2030-01-31');
    });

    [
      ['+14 days', '2025-06-29'],
      ['+1 day', '2025-06-16'],
      ['+14d', '2025-06-29'],
      ['+2 weeks', '2025-06-29'],
      ['+1w', '2025-06-22'],
      ['now+7days', '2025-06-22'],
      ['today + 7 days', '2025-06-22'],
      ['+0 days', '2025-06-15'],
      ['+30 days', '2025-07-15'],
    ].forEach(([option, expected]) => {
      it(`accepts the look-ahead ${JSON.stringify(option)}`, () => {
        assert.equal(
          formatDate(resolveReferenceDate(option, today).date),
          expected
        );
      });
    });

    ['next tuesday', '2025-02-30', '14 days', '-7 days', '+days', 5].forEach(
      (option) => {
        it(`rejects ${JSON.stringify(option)}`, () => {
          const result = resolveReferenceDate(option, today);
          assert(result.error, 'expected an error');
          assert.strictEqual(result.date, undefined);
        });
      }
    );
  });

  describe('findRemovalDate', () => {
    [
      'Use `name` instead. Will be removed on 2025-03-01.',
      'Removal date: 2025-03-01',
      'Removal: 2025-03-01',
      'removal 2025-03-01',
      'Remove by 2025-03-01',
      'To be removed after 2025-03-01',
      'Sunset: 2025-03-01',
      'Sunset 2025-03-01',
      'Available until 2025-03-01',
      'Expires on 2025-03-01',
      'Will be deleted on 2025-03-01',
      'Use name instead (removal 2025-03-01)',
      'REMOVED ON 2025-03-01',
    ].forEach((text) => {
      it(`finds the date in ${JSON.stringify(text)}`, () => {
        const found = findRemovalDate(text);
        assert.equal(found.raw, '2025-03-01');
        assert.equal(formatDate(found.date), '2025-03-01');
      });
    });

    [
      'Replaced on 2020-01-01 by name',
      'Deprecated since 2020-01-01',
      'Added 2020-01-01, use name',
      'Use name instead',
      '',
      undefined,
      'Removed in version 2025-3-1',
    ].forEach((text) => {
      it(`does not treat ${JSON.stringify(
        text
      )} as having a removal date`, () => {
        assert.strictEqual(findRemovalDate(text), null);
      });
    });

    it('returns a null date for something that looks like a date but is not one', () => {
      const found = findRemovalDate('Removed on 2025-02-30');
      assert.equal(found.raw, '2025-02-30');
      assert.strictEqual(found.date, null);
    });
  });
});
