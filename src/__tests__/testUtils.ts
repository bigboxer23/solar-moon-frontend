import type { UseAuthenticator } from '@aws-amplify/ui-react';
import type { AxiosResponse } from 'axios';
import { AxiosHeaders } from 'axios';
import type {
  ControllerRenderProps,
  FieldValues,
  UseControllerReturn,
} from 'react-hook-form';
import type { IntlShape } from 'react-intl';

import type { SearchResponse, StripeSubscription } from '../types/api';
import type { Alarm, Customer, Device, Subscription } from '../types/models';

/** Wraps data in a complete AxiosResponse, for mocking service calls. */
export function axiosResponse<T>(data: T, status = 200): AxiosResponse<T> {
  return {
    data,
    status,
    statusText: 'OK',
    headers: {},
    config: { headers: new AxiosHeaders() },
  };
}

/**
 * An empty SearchResponse, optionally carrying extra fields that tests read
 * back through mocked search helpers.
 */
export function searchResponse<T extends object>(extra: T): SearchResponse & T {
  return {
    aggregations: {},
    hits: { hits: [] },
    ...extra,
  };
}

/** Reads a numeric field from a loosely shaped mock payload. */
export function numberField(data: unknown, key: string): number | undefined {
  if (data && typeof data === 'object') {
    const value: unknown = Reflect.get(data, key);
    return typeof value === 'number' ? value : undefined;
  }
  return undefined;
}

export function makeDevice(overrides: Partial<Device> = {}): Device {
  return { id: 'device-1', deviceName: 'Device 1', ...overrides };
}

export function makeAlarm(overrides: Partial<Alarm> = {}): Alarm {
  return {
    id: 'alarm-1',
    deviceId: 'device-1',
    message: 'Alarm',
    timestamp: 0,
    ...overrides,
  };
}

export function makeCustomer(overrides: Partial<Customer> = {}): Customer {
  return { id: 'customer-1', email: 'test@example.com', ...overrides };
}

export function makeSubscription(
  overrides: Partial<Subscription> = {},
): Subscription {
  return { packs: 1, active: true, ...overrides };
}

export function makeStripeSubscription(
  overrides: Partial<StripeSubscription> = {},
): StripeSubscription {
  return {
    id: 'sub-1',
    status: 'active',
    /* eslint-disable camelcase -- Stripe's field names */
    current_period_start: 0,
    current_period_end: 0,
    /* eslint-enable camelcase */
    ...overrides,
  };
}

/**
 * A useAuthenticator() result carrying only the fields a test needs. The real
 * type has many members components under test never read, so this is the one
 * place that narrows a partial object to it.
 */
export function mockAuthenticator(
  overrides: Partial<UseAuthenticator>,
): UseAuthenticator {
  return overrides as UseAuthenticator;
}

/** A useController() result carrying only the field props a test needs. */
export function mockController(
  field: Partial<ControllerRenderProps<FieldValues>>,
): UseControllerReturn<FieldValues> {
  return { field } as UseControllerReturn<FieldValues>;
}

/** A useIntl() result carrying only the formatters a test needs. */
export function mockIntl(overrides: Partial<IntlShape>): IntlShape {
  return overrides as IntlShape;
}
