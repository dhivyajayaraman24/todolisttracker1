import { beforeEach, describe, expect, test } from '@jest/globals';

import {
  STATE_CHANNEL_NAME,
  createStateChannel,
  isStateInvalidationEvent,
} from './stateChannel.js';

class FakeBroadcastChannel {
  static instances = [];

  constructor(name) {
    this.name = name;
    this.messages = [];
    this.closed = false;
    this.onmessage = null;
    FakeBroadcastChannel.instances.push(this);
  }

  postMessage(message) {
    this.messages.push(message);
  }

  close() {
    this.closed = true;
  }
}

const createFakeWindow = () => {
  const listeners = new Map();

  return {
    listeners,
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeEventListener(type) {
      listeners.delete(type);
    },
  };
};

describe('TASK-006 state invalidation channel contracts', () => {
  beforeEach(() => {
    FakeBroadcastChannel.instances = [];
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies notice payload validation accepts only workspace, session, and
   * both invalidation kinds.
   */
  test('validates invalidation notice payload shape', () => {
    expect(isStateInvalidationEvent({ kind: 'workspace' })).toBe(true);
    expect(isStateInvalidationEvent({ kind: 'session' })).toBe(true);
    expect(isStateInvalidationEvent({ kind: 'both' })).toBe(true);
    expect(isStateInvalidationEvent({ kind: 'tasks' })).toBe(false);
    expect(isStateInvalidationEvent(null)).toBe(false);
    expect(isStateInvalidationEvent('workspace')).toBe(false);
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-006
   * acceptance_criterion: AC-011
   * Verifies duplicate notices ask subscribers to reread, invalid outgoing
   * notices are not sent, and lifecycle restoration/refocus reconciles state.
   */
  test('delivers duplicate notices and lifecycle reconciliation events', () => {
    const fakeWindow = createFakeWindow();
    const receivedEvents = [];
    const channel = createStateChannel({
      BroadcastChannel: FakeBroadcastChannel,
      window: fakeWindow,
    });
    const unsubscribe = channel.subscribe((event) => {
      receivedEvents.push(event);
    });
    const [broadcastChannel] = FakeBroadcastChannel.instances;

    expect(broadcastChannel.name).toBe(STATE_CHANNEL_NAME);

    broadcastChannel.onmessage({ data: { kind: 'workspace' } });
    broadcastChannel.onmessage({ data: { kind: 'workspace' } });
    broadcastChannel.onmessage({ data: { kind: 'ignored' } });
    fakeWindow.listeners.get('pageshow')();
    fakeWindow.listeners.get('focus')();

    channel.publish({ kind: 'session' });
    channel.publish({ kind: 'ignored' });

    expect(receivedEvents).toEqual([
      { kind: 'workspace' },
      { kind: 'workspace' },
      { kind: 'both' },
      { kind: 'both' },
    ]);
    expect(broadcastChannel.messages).toEqual([{ kind: 'session' }]);

    unsubscribe();
    channel.close();
    expect(fakeWindow.listeners.size).toBe(0);
    expect(broadcastChannel.closed).toBe(true);
  });
});
