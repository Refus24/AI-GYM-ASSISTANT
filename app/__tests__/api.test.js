import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, estimateTargets, localAuth, setApiBase, store } from '../src/services/api';

beforeEach(async () => {
  await AsyncStorage.clear();
  setApiBase('http://backend.test:8000');
});

describe('offline storage', () => {
  test('saves and reads JSON', async () => {
    await store.set('k', { a: 1 });
    expect(await store.get('k')).toEqual({ a: 1 });
    await store.del('k');
    expect(await store.get('k')).toBeNull();
  });
  test('offline accounts: register, wrong password, login', async () => {
    expect(await localAuth.register('a@b.co', 'secret1', 'A')).toEqual({
      email: 'a@b.co',
      name: 'A',
    });
    expect((await localAuth.register('a@b.co', 'x', 'A')).error).toMatch(/already/);
    expect((await localAuth.login('a@b.co', 'wrong')).error).toMatch(/Wrong/);
    expect(await localAuth.login('a@b.co', 'secret1')).toEqual({ email: 'a@b.co', name: 'A' });
  });
});

describe('backend client', () => {
  afterEach(() => {
    delete global.fetch;
  });

  test('sends the token and the JSON body', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true }),
    }));
    const r = await api.putState('tok', { weeks: [] });
    expect(r).toEqual({ ok: true, status: 200, data: { ok: true } });
    const [url, opts] = global.fetch.mock.calls[0];
    expect(url).toBe('http://backend.test:8000/api/state');
    expect(opts.method).toBe('PUT');
    expect(opts.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(opts.body)).toEqual({ weeks: [] });
  });
  test('reports offline instead of throwing when the backend cannot be reached', async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    expect(await api.recommend({ exercise: 'x' })).toEqual({ ok: false, offline: true, data: {} });
  });
  test('passes HTTP errors through', async () => {
    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: 'login required' }),
    }));
    expect(await api.getState('bad')).toEqual({
      ok: false,
      status: 401,
      data: { error: 'login required' },
    });
  });
});

describe('daily targets', () => {
  test('Mifflin-St Jeor x 1.5 with goal adjustment, protein 1.8 g/kg', () => {
    const t = estimateTargets({
      weight: '80',
      height: '180',
      age: '25',
      sex: 'Male',
      goal: 'Build muscle',
    });
    expect(t.kcal).toBe(Math.round((10 * 80 + 6.25 * 180 - 5 * 25 + 5) * 1.5) + 250);
    expect(t.protein).toBe(144);
  });
  test('falls back to defaults with missing body data', () => {
    expect(estimateTargets({})).toEqual({ kcal: 2400, protein: 160, carbs: 280, fat: 70 });
  });
});
