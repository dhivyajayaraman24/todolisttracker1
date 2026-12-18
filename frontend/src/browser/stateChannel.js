export const STATE_CHANNEL_NAME = 'todo-demo-state-v1';

const VALID_KINDS = Object.freeze(['workspace', 'session', 'both']);
const LIFECYCLE_EVENT_TYPES = Object.freeze(['focus', 'pageshow', 'visibilitychange']);

export const isStateInvalidationEvent = (event) => (
  event !== null
  && typeof event === 'object'
  && VALID_KINDS.includes(event.kind)
);

export const createStateChannel = ({
  BroadcastChannel: BroadcastChannelCtor = globalThis.BroadcastChannel,
  window: browserWindow = globalThis.window,
} = {}) => {
  const subscribers = new Set();
  let closed = false;
  let channel = null;

  const notify = (event) => {
    if (!isStateInvalidationEvent(event)) {
      return;
    }

    subscribers.forEach((subscriber) => {
      subscriber(event);
    });
  };

  const notifyLifecycle = () => {
    subscribers.forEach((subscriber) => {
      subscriber({ kind: 'both' });
    });
  };

  if (typeof BroadcastChannelCtor === 'function') {
    try {
      channel = new BroadcastChannelCtor(STATE_CHANNEL_NAME);
      channel.onmessage = (messageEvent) => {
        notify(messageEvent.data);
      };
    } catch {
      channel = null;
    }
  }

  if (browserWindow && typeof browserWindow.addEventListener === 'function') {
    LIFECYCLE_EVENT_TYPES.forEach((eventType) => {
      browserWindow.addEventListener(eventType, notifyLifecycle);
    });
  }

  return {
    publish(event) {
      if (closed || !isStateInvalidationEvent(event) || channel === null) {
        return;
      }

      try {
        channel.postMessage(event);
      } catch {
        // Notification failures are recoverable because readers recheck storage.
      }
    },
    subscribe(subscriber) {
      if (typeof subscriber !== 'function') {
        return () => {};
      }

      subscribers.add(subscriber);

      return () => {
        subscribers.delete(subscriber);
      };
    },
    close() {
      if (closed) {
        return;
      }

      closed = true;
      subscribers.clear();

      if (browserWindow && typeof browserWindow.removeEventListener === 'function') {
        LIFECYCLE_EVENT_TYPES.forEach((eventType) => {
          browserWindow.removeEventListener(eventType, notifyLifecycle);
        });
      }

      if (channel !== null) {
        channel.onmessage = null;

        try {
          channel.close();
        } catch {
          // A broken channel should not break disposal.
        }
      }
    },
  };
};

let defaultStateChannelInstance = null;

const getDefaultStateChannel = () => {
  if (defaultStateChannelInstance === null) {
    defaultStateChannelInstance = createStateChannel();
  }

  return defaultStateChannelInstance;
};

export const defaultStateChannel = {
  publish(event) {
    getDefaultStateChannel().publish(event);
  },
  subscribe(subscriber) {
    return getDefaultStateChannel().subscribe(subscriber);
  },
  close() {
    if (defaultStateChannelInstance !== null) {
      defaultStateChannelInstance.close();
      defaultStateChannelInstance = null;
    }
  },
};
