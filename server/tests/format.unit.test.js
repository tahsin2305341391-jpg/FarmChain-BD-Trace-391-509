'use strict';

const {
  toDecimalString,
  cleanString,
  clientIp,
} = require('../src/utils/format');

describe('Format utilities', () => {
  describe('toDecimalString', () => {
    test('formats numbers to two decimal places', () => {
      expect(toDecimalString(120)).toBe('120.00');
      expect(toDecimalString(12.5)).toBe('12.50');
    });

    test('handles null and undefined', () => {
      expect(toDecimalString(null)).toBeNull();
      expect(toDecimalString(undefined)).toBeNull();
    });

    test('handles empty strings', () => {
      expect(toDecimalString('')).toBeNull();
    });

    test('throws error for invalid numbers', () => {
      expect(() => toDecimalString('abc')).toThrow(TypeError);
    });
  });

  describe('cleanString', () => {
    test('trims whitespace', () => {
      expect(cleanString('  FarmChain  ')).toBe('FarmChain');
    });

    test('returns null for empty values', () => {
      expect(cleanString('  ')).toBeNull();
      expect(cleanString(null)).toBeNull();
      expect(cleanString(undefined)).toBeNull();
    });
  });

  describe('clientIp', () => {
    test('returns request IP', () => {
      expect(clientIp({ ip: '127.0.0.1' })).toBe('127.0.0.1');
    });

    test('returns socket IP when request IP is unavailable', () => {
      expect(clientIp({
        socket: { remoteAddress: '192.168.1.1' },
      })).toBe('192.168.1.1');
    });

    test('returns null when IP is unavailable', () => {
      expect(clientIp({})).toBeNull();
    });
  });
});