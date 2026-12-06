import axiosClient from './axiosClient';
import { beforeEach, describe, expect, it } from 'vitest';

const requestInterceptor = axiosClient.interceptors.request.handlers[0].fulfilled;
const responseErrorInterceptor = axiosClient.interceptors.response.handlers[0].rejected;

describe('axiosClient security interceptors', () => {
  beforeEach(() => {
    localStorage.clear();
    history.replaceState({}, '', '/');
  });

  it('attaches the session token to protected registration', async () => {
    localStorage.setItem('authToken', 'session-token');

    const config = await requestInterceptor({ url: '/auth/register', headers: {} });

    expect(config.headers.Authorization).toBe('Bearer session-token');
  });

  it('does not attach the token to public authentication endpoints', async () => {
    localStorage.setItem('authToken', 'session-token');

    const loginConfig = await requestInterceptor({ url: '/auth/login', headers: {} });
    const registrationConfig = await requestInterceptor({
      url: '/auth/register-client',
      headers: {},
    });

    expect(loginConfig.headers.Authorization).toBeUndefined();
    expect(registrationConfig.headers.Authorization).toBeUndefined();
  });

  it('rejects requests to a different origin before attaching the session token', async () => {
    localStorage.setItem('authToken', 'session-token');

    await expect(requestInterceptor({
      url: 'https://untrusted.invalid/api/data',
      headers: {},
    })).rejects.toThrow('untrusted API origins');
  });

  it('clears local session data after a 401, including on sales endpoints', async () => {
    history.replaceState({}, '', '/login');
    ['authToken', 'userRole', 'username', 'userSedes', 'sedeActual'].forEach((key) => {
      localStorage.setItem(key, 'session-data');
    });
    const error = { config: { url: '/api/ventas/orden/1' }, response: { status: 401 } };

    await expect(responseErrorInterceptor(error)).rejects.toBe(error);

    ['authToken', 'userRole', 'username', 'userSedes', 'sedeActual'].forEach((key) => {
      expect(localStorage.getItem(key)).toBeNull();
    });
  });

  it('preserves the session after a 403 permission denial', async () => {
    localStorage.setItem('authToken', 'session-token');
    const error = {
      config: { url: '/api/admin' },
      response: { status: 403, data: { error: 'Permission denied' } },
    };

    await expect(responseErrorInterceptor(error)).rejects.toMatchObject({
      message: 'Permission denied',
      status: 403,
      response: { status: 403, data: { error: 'Permission denied' } },
    });

    expect(localStorage.getItem('authToken')).toBe('session-token');
  });
});
