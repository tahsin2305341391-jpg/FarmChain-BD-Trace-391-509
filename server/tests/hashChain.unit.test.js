'use strict';

const { canonicalize } = require('../src/utils/canonicalJson');
const { computeEventHash, GENESIS_HASH, sha256Hex } = require('../src/services/hash.service');
const { verifyChainData } = require('../src/services/chain.service');

const BATCH_ID = '11111111-1111-4111-8111-111111111111';
const FARMER = '22222222-2222-4222-8222-222222222222';
const DIST = '33333333-3333-4333-8333-333333333333';

function makeChain() {
  const snapshot = {
    batchCode: 'FCT-2026-000001', publicTraceId: 'abcdefghijklmnop', productId: '44444444-4444-4444-8444-444444444444',
    farmerId: FARMER, productName: 'Rice', category: 'Grain', variety: null, quantity: '100.00', unit: 'KG',
    harvestDate: '2026-11-20', originFarm: 'Farm', originLocation: 'Bogura', notes: null,
  };
  const drafts = [
    { event_type: 'BATCH_REGISTERED', actor_id: FARMER, previous_custodian_id: null, new_custodian_id: FARMER, event_data: { batch: snapshot } },
    { event_type: 'TRANSFER_REQUESTED', actor_id: FARMER, previous_custodian_id: FARMER, new_custodian_id: null, event_data: { recipientId: DIST } },
    { event_type: 'TRANSFER_ACCEPTED', actor_id: DIST, previous_custodian_id: FARMER, new_custodian_id: DIST, event_data: { batchStatus: 'WITH_DISTRIBUTOR' } },
  ];
  const events = [];
  let prev = GENESIS_HASH;
  drafts.forEach((d, i) => {
    const ev = {
      id: i + 1, batch_id: BATCH_ID, sequence_no: i + 1, transfer_id: null,
      event_timestamp: new Date(Date.UTC(2026, 10, 21, 10, i, 0, 123)), previous_hash: prev, ...d,
    };
    ev.event_hash = computeEventHash(ev);
    prev = ev.event_hash;
    events.push(ev);
  });
  const batch = {
    id: BATCH_ID, batch_code: snapshot.batchCode, public_trace_id: snapshot.publicTraceId, product_id: snapshot.productId,
    farmer_id: FARMER, product_name: 'Rice', category: 'Grain', variety: null, quantity: '100.00', unit: 'KG',
    harvest_date: '2026-11-20', origin_farm: 'Farm', origin_location: 'Bogura', notes: null,
    current_custodian_id: DIST, status: 'WITH_DISTRIBUTOR', availability_status: null, available_quantity: null,
    event_count: 3, chain_head_hash: prev,
  };
  return { batch, events };
}

describe('canonical JSON serialisation', () => {
  test('is independent of key insertion order (deterministic)', () => {
    const a = canonicalize({ b: 1, a: { d: [1, { z: 1, y: 2 }], c: 'x' } });
    const b = canonicalize({ a: { c: 'x', d: [1, { y: 2, z: 1 }] }, b: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"c":"x","d":[1,{"y":2,"z":1}]},"b":1}');
  });

  test('serialises dates as ISO strings and omits undefined keys', () => {
    expect(canonicalize({ t: new Date('2026-01-01T00:00:00.000Z'), u: undefined, n: null }))
      .toBe('{"n":null,"t":"2026-01-01T00:00:00.000Z"}');
  });

  test('rejects non-finite numbers', () => {
    expect(() => canonicalize({ x: NaN })).toThrow();
  });
});

describe('SHA-256 event hashing', () => {
  test('produces a 64-char hex SHA-256 digest', () => {
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  test('the same event always yields the same hash; any field change alters it', () => {
    const { events } = makeChain();
    const ev = events[0];
    expect(computeEventHash({ ...ev })).toBe(ev.event_hash);
    expect(computeEventHash({ ...ev, actor_id: DIST })).not.toBe(ev.event_hash);
    expect(computeEventHash({ ...ev, event_timestamp: new Date(ev.event_timestamp.getTime() + 1) })).not.toBe(ev.event_hash);
    expect(computeEventHash({ ...ev, previous_hash: 'f'.repeat(64) })).not.toBe(ev.event_hash);
  });

  test('genesis event links to the all-zero hash and each event links to its predecessor', () => {
    const { events } = makeChain();
    expect(events[0].previous_hash).toBe(GENESIS_HASH);
    expect(events[1].previous_hash).toBe(events[0].event_hash);
    expect(events[2].previous_hash).toBe(events[1].event_hash);
  });
});

describe('hash-chain verification (pure)', () => {
  test('an untouched chain passes all checks', () => {
    const { batch, events } = makeChain();
    const result = verifyChainData(batch, events);
    expect(result.result).toBe('PASS');
    expect(result.issues).toHaveLength(0);
    expect(result.checks.every((c) => c.passed)).toBe(true);
  });

  test('detects modified event data (HASH_MISMATCH)', () => {
    const { batch, events } = makeChain();
    events[0].event_data = { batch: { ...events[0].event_data.batch, originLocation: 'Forged' } };
    const result = verifyChainData(batch, events);
    expect(result.result).toBe('FAIL');
    expect(result.issues.map((i) => i.code)).toContain('HASH_MISMATCH');
  });

  test('detects a deleted event (sequence gap, broken link, count mismatch)', () => {
    const { batch, events } = makeChain();
    events.splice(1, 1);
    const codes = verifyChainData(batch, events).issues.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(['SEQUENCE_MISMATCH', 'BROKEN_LINK', 'EVENT_COUNT_MISMATCH']));
  });

  test('detects a re-hashed forged event because the next link breaks', () => {
    const { batch, events } = makeChain();
    events[1].event_data = { recipientId: FARMER };
    events[1].event_hash = computeEventHash(events[1]); // attacker recomputes this hash...
    const codes = verifyChainData(batch, events).issues.map((i) => i.code);
    expect(codes).toContain('BROKEN_LINK'); // ...but event #3 still points to the old hash
  });

  test('detects a modified chain head and a forged custodian on the batch record', () => {
    const { batch, events } = makeChain();
    const codes = verifyChainData({ ...batch, chain_head_hash: 'a'.repeat(64), current_custodian_id: FARMER }, events)
      .issues.map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(['HEAD_HASH_MISMATCH', 'CUSTODIAN_MISMATCH']));
  });

  test('an empty chain fails', () => {
    const { batch } = makeChain();
    expect(verifyChainData({ ...batch, event_count: 0 }, []).result).toBe('FAIL');
  });
});
