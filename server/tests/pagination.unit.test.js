
'use strict';

const {
  parsePagination,
  paginated,
} = require('../src/utils/pagination');

describe('Pagination utility', () => {
  describe('parsePagination', () => {
    test('uses default values when no query is provided', () => {
      expect(parsePagination({})).toEqual({
        page: 1,
        limit: 20,
        offset: 0,
      });
    });

    test('parses valid page and limit', () => {
      expect(parsePagination({ page: '3', limit: '10' })).toEqual({
        page: 3,
        limit: 10,
        offset: 20,
      });
    });

    test('handles invalid page values safely', () => {
      [0, -1, 'abc', '1.5'].forEach((page) => {
        expect(parsePagination({ page }).page).toBe(1);
      });
    });

    test('handles invalid limit values safely', () => {
      [0, -5, 'abc', '2.5'].forEach((limit) => {
        expect(parsePagination({ limit }).limit).toBe(20);
      });
    });

    test('caps limit at maximum', () => {
      expect(parsePagination({ limit: '500' }).limit).toBe(100);
    });

    test('supports custom limits', () => {
      expect(
        parsePagination(
          { page: '2', limit: '50' },
          { defaultLimit: 15, maxLimit: 30 }
        )
      ).toEqual({
        page: 2,
        limit: 30,
        offset: 30,
      });
    });

    test('prevents unsafe offsets', () => {
      const result = parsePagination({
        page: '999999999999999999999',
        limit: '100',
      });

      expect(Number.isSafeInteger(result.offset)).toBe(true);
    });
  });

  describe('paginated', () => {
    test('returns items and pagination metadata', () => {
      const items = [{ id: 1 }, { id: 2 }];

      expect(paginated(items, 25, {
        page: 2,
        limit: 10,
      })).toEqual({
        items,
        pagination: {
          page: 2,
          limit: 10,
          total: 25,
          totalPages: 3,
        },
      });
    });

    test('returns at least one page for empty results', () => {
      expect(paginated([], 0, {
        page: 1,
        limit: 20,
      }).pagination.totalPages).toBe(1);
    });
  });
});
