import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendSessionEvent,
  createSession,
  downloadText,
  summarizeSession,
} from '../session.js';

test('summary explains setup, actions, maximum drift, and conclusion', () => {
  const session = createSession(1000);
  appendSessionEvent(session, {
    at: 1100,
    type: 'snapshot',
    data: {
      mode: 'inertia',
      latitudeDeg: 35,
      altitudeM: 0,
      groundSpeedMps: 381,
      objectSpeedMps: 381,
      landingRelativeSpeedMps: 0,
      gravityMps2: 9.8,
      driftDeg: 0,
    },
  });
  appendSessionEvent(session, {
    at: 2000,
    type: 'mode',
    value: 'hover',
  });
  appendSessionEvent(session, {
    at: 3000,
    type: 'snapshot',
    data: {
      mode: 'hover',
      latitudeDeg: 35,
      altitudeM: 100_000,
      groundSpeedMps: 381,
      objectSpeedMps: 0,
      landingRelativeSpeedMps: 381,
      gravityMps2: 9.5,
      driftDeg: 12.5,
    },
  });

  const text = summarizeSession(session);
  assert.match(text, /Launch latitude: 35°/);
  assert.match(text, /Mode changed to powered hover/);
  assert.match(text, /Largest drift: 12.5°/);
  assert.match(text, /sideways speed must be matched before landing/i);
});

test('events are stored relative to the recording start and invalid data is ignored', () => {
  const session = createSession(5000);
  appendSessionEvent(session, { at: 5500, type: 'relaunch', value: true });
  appendSessionEvent(session, null);
  assert.equal(session.events.length, 1);
  assert.equal(session.events[0].elapsedMs, 500);
});

test('summary records when Real Earth defaults are restored', () => {
  const session = createSession(1000);
  appendSessionEvent(session, {
    at: 1500,
    type: 'defaults',
    value: { mode: 'inertia', spinMultiplier: 1 },
  });

  assert.match(
    summarizeSession(session),
    /Restored Real Earth defaults and relaunched/,
  );
});

test('text download uses an attached link and revokes the URL after the click', () => {
  const actions = [];
  const anchor = {
    click: () => actions.push('click'),
    remove: () => actions.push('remove'),
  };
  const documentRef = {
    body: {
      append: element => {
        assert.equal(element, anchor);
        actions.push('append');
      },
    },
    createElement: () => anchor,
  };
  const urlRef = {
    createObjectURL: () => {
      actions.push('create');
      return 'blob:test';
    },
    revokeObjectURL: value => actions.push(`revoke:${value}`),
  };
  const timerRef = callback => {
    actions.push('schedule');
    callback();
  };

  downloadText('session.txt', 'physics', {
    documentRef,
    urlRef,
    timerRef,
  });

  assert.deepEqual(actions, [
    'create',
    'append',
    'click',
    'remove',
    'schedule',
    'revoke:blob:test',
  ]);
});
