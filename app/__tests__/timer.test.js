import React from 'react';
import { act, create } from 'react-test-renderer';
import { secondsOf, useTimer } from '../src/hooks/useTimer';
import { store } from '../src/services/api';
import { buzz, cancelBuzzes, markText, planBuzzes } from '../src/utils/buzz';

jest.useFakeTimers();
jest.mock('../src/utils/buzz', () => ({
  ...jest.requireActual('../src/utils/buzz'),
  buzz: jest.fn(),
  cancelBuzzes: jest.fn(),
  planBuzzes: jest.fn(),
}));

let opened = [];
async function openApp(say = jest.fn()) {
  const app = { say };
  function Probe() {
    Object.assign(app, useTimer(say));
    return null;
  }
  await act(async () => {
    app.tree = create(<Probe />);
  });
  app.close = () => act(async () => app.tree.unmount());
  opened.push(app);
  app.wait = (seconds) => act(async () => jest.advanceTimersByTimeAsync(seconds * 1000));
  return app;
}

afterEach(async () => {
  for (const app of opened) await app.close();
  opened = [];
});
beforeEach(async () => {
  jest.clearAllMocks();
  await store.del('gym_timer');
});

test('the clock goes on while the app is closed', async () => {
  const first = await openApp();
  await act(async () => first.toggle());
  await first.wait(60);
  expect(first.seconds).toBe(60);
  await first.close();
  opened = [];
  jest.setSystemTime(Date.now() + 10 * 60 * 1000);

  const again = await openApp();
  await act(async () => again.restore());
  expect(again.running).toBe(true);
  expect(again.seconds).toBe(11 * 60);
});

test('a paused clock stays where it is', async () => {
  const app = await openApp();
  await act(async () => app.toggle());
  await app.wait(30);
  await act(async () => app.toggle());
  expect(cancelBuzzes).toHaveBeenCalled();
  await app.wait(300);
  expect(app.seconds).toBe(30);
  await act(async () => app.toggle());
  expect(planBuzzes).toHaveBeenLastCalledWith(30, 4 * 3600);
  await app.wait(5);
  expect(app.seconds).toBe(35);
});

test('starting says that it will vibrate, then it buzzes every 30 minutes', async () => {
  const app = await openApp();
  await act(async () => app.toggle());
  expect(app.say).toHaveBeenLastCalledWith(expect.stringContaining('vibrates at 30 minutes'));
  await app.wait(30 * 60 - 2);
  expect(buzz).toHaveBeenCalledTimes(0);
  await app.wait(4);
  expect(buzz).toHaveBeenCalledTimes(1);
  expect(app.say).toHaveBeenLastCalledWith('30 minutes of training');
  await app.wait(60 * 60);
  expect(buzz).toHaveBeenCalledTimes(3);
  expect(app.say).toHaveBeenLastCalledWith('1.5 hours of training');
});

test('the half hours in words', () => {
  expect([1800, 3600, 7200].map(markText)).toEqual(['30 minutes', '1 hour', '2 hours']);
});

test('a clock that was forgotten stops at four hours', () => {
  expect(secondsOf({ saved: 0, startedAt: 0 }, 24 * 3600 * 1000)).toBe(4 * 3600);
});
