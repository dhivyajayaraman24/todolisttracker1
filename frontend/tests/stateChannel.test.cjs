const {
  STATE_CHANNEL_NAME,
  createStateChannel,
  isStateInvalidationEvent,
} = require('../src/browser/stateChannel.js');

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

describe('state invalidation channel', () => {
  beforeEach(() => {
    FakeBroadcastChannel.instances = [];
  });

  /**
   * feature_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * run_id: 4f680e7e5e7f435488e494e5bbe5d41c
   * task_id: TASK-002
   * acceptance_criterion: AC-004
   * Verifies malformed messages are ignored, valid messages ask subscribers to
   * reread, lifecycle events recover missed notices, and disposal removes
   * listeners and closes the channel.
   */
  test('validates messages and disposes channel listeners', () => {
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
    expect(isStateInvalidationEvent({ kind: 'workspace' })).toBe(true);
    expect(isStateInvalidationEvent({ kind: 'unknown' })).toBe(false);

    broadcastChannel.onmessage({ data: { kind: 'unknown' } });
    broadcastChannel.onmessage({ data: { kind: 'session' } });
    fakeWindow.listeners.get('focus')();
    channel.publish({ kind: 'workspace' });

    expect(receivedEvents).toEqual([{ kind: 'session' }, { kind: 'both' }]);
    expect(broadcastChannel.messages).toEqual([{ kind: 'workspace' }]);

    unsubscribe();
    channel.close();
    expect(fakeWindow.listeners.size).toBe(0);
    expect(broadcastChannel.closed).toBe(true);
  });
});
