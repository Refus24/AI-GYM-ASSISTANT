// Logging in and out: what stays on the device, and that saved workouts are never overwritten.
import React from 'react';
import { act, create } from 'react-test-renderer';
import { CheckRow } from '../src/components/CheckRow';
import { ProfileCard } from '../src/components/profile/ProfileCard';
import { useAccount } from '../src/hooks/useAccount';
import { ConsentScreen } from '../src/screens/ConsentScreen';
import { api, sessionStore, store } from '../src/services/api';

jest.useFakeTimers();
jest.mock('../src/utils/photo', () => ({ pickPhoto: jest.fn(async () => 'data:image/jpeg;x') }));

const saved = { profile: { name: 'Ana' }, weeks: [1], savedAt: 5 };
const parts = (plan) => ({
  server: { connect: async () => {}, setServerUp: () => {} },
  plan: { profile: null, weeks: null, load: jest.fn(), clear: jest.fn(), ...plan },
  food: { load: jest.fn(), clear: jest.fn() },
  say: jest.fn(),
});
const clerkUser = (over) => ({
  loaded: true,
  signedIn: true,
  email: 'ana@example.com',
  name: 'Ana',
  getToken: async () => 'jwt',
  signOut: jest.fn(async () => {}),
  ...over,
});

async function mount(props) {
  const result = {};
  function Probe() {
    Object.assign(result, useAccount(props));
    return null;
  }
  await act(async () => {
    create(<Probe />);
  });
  return result;
}

beforeEach(async () => {
  await store.del('gym_state_ana@example.com');
  await store.del('gym_last_clerk');
  await sessionStore.del(); // the guest session of an earlier test
  api.getState = jest.fn(async () => ({ ok: true, data: { state: saved, owner: false } }));
  api.putState = jest.fn(async () => ({ ok: true, data: {} }));
});

test('a Clerk login loads the saved workouts; the server decides who is the owner', async () => {
  api.getState = jest.fn(async () => ({ ok: true, data: { state: saved, owner: true } }));
  const props = { ...parts(), clerk: clerkUser(), clerkOn: true };
  const account = await mount(props);
  expect(props.plan.load).toHaveBeenCalledWith(saved);
  expect(account.owner).toBe(true);
  expect(account.booting).toBe(false);
});

test('when the saved workouts cannot be loaded, the app does not start from zero', async () => {
  api.getState = jest.fn(async () => ({ ok: false, offline: true, data: {} }));
  const account = await mount({ ...parts(), clerk: clerkUser(), clerkOn: true });
  expect(account.loadFailed).toBe(true);
});

test('without consent nothing is sent; after agreeing the workouts are saved', async () => {
  api.getState = jest.fn(async () => ({ ok: true, data: { state: null, consent: null } }));
  api.giveConsent = jest.fn(async () => ({ ok: true, data: {} }));
  const account = await mount({ ...parts(saved), clerk: clerkUser(), clerkOn: true });
  await act(async () => jest.advanceTimersByTimeAsync(1000));
  expect(account.needsConsent).toBe(true);
  expect(api.putState).not.toHaveBeenCalled();
  await act(async () => account.agree());
  await act(async () => jest.advanceTimersByTimeAsync(1000));
  expect(account.needsConsent).toBe(false);
  expect(api.putState).toHaveBeenCalled();
});

test('consent taken back on another device is asked again here', async () => {
  api.putState = jest.fn(async () => ({ ok: false, status: 403, data: {} }));
  const account = await mount({ ...parts(saved), clerk: clerkUser(), clerkOn: true });
  await act(async () => jest.advanceTimersByTimeAsync(1000));
  expect(account.needsConsent).toBe(true);
});

test('"use without an account" ends in a guest session, also when Clerk reports the logout', async () => {
  const props = { ...parts(), clerkOn: true };
  let setClerk;
  let account;
  function Probe() {
    const [clerk, set] = React.useState(() => clerkUser());
    setClerk = set;
    account = useAccount({ ...props, clerk });
    return null;
  }
  await act(async () => {
    create(<Probe />);
  });
  await act(async () =>
    setClerk((c) => ({ ...c, signOut: async () => setClerk({ ...c, signedIn: false }) })),
  );
  await act(async () => {
    await account.signOut();
    await account.guest();
  });
  expect(account.session).toEqual({ email: 'guest', name: 'Guest', token: null });
});

test('taking back consent deletes the data here and logs out; offline nothing is lost', async () => {
  await store.set('gym_state_ana@example.com', saved);
  const clerk = clerkUser();
  const account = await mount({ ...parts(saved), clerk, clerkOn: true });
  api.withdrawConsent = jest.fn(async () => ({ ok: false, offline: true, data: {} }));
  let res;
  await act(async () => (res = await account.withdraw()));
  expect(res.error).toBeTruthy();
  expect(await store.get('gym_state_ana@example.com')).not.toBeNull();
  api.withdrawConsent = jest.fn(async () => ({ ok: true, data: {} }));
  await act(async () => account.withdraw());
  expect(clerk.signOut).toHaveBeenCalled();
  expect(await store.get('gym_state_ana@example.com')).toBeNull();
});

test('the consent screen needs both boxes, and none is ticked beforehand', async () => {
  const onAgree = jest.fn(async () => ({}));
  let tree;
  await act(async () => {
    tree = create(<ConsentScreen onAgree={onAgree} noPassword />);
  });
  const boxes = () => tree.root.findAllByType(CheckRow);
  const press = async () =>
    act(async () => {
      const text = tree.root.findAll((n) => n.props.children === 'Continue')[0];
      let node = text;
      while (!node.props.onPress) node = node.parent;
      await node.props.onPress();
    });
  expect(boxes().map((b) => b.props.on)).toEqual([false, false]);
  await press();
  await act(async () => boxes()[0].props.onPress());
  await press();
  expect(onAgree).not.toHaveBeenCalled();
  await act(async () => boxes()[1].props.onPress());
  await press();
  expect(onAgree).toHaveBeenCalledTimes(1);
});

test('logging out removes the private data from this device', async () => {
  await store.set('gym_state_ana@example.com', saved);
  const clerk = clerkUser();
  const account = await mount({ ...parts(saved), clerk, clerkOn: true });
  await act(async () => account.signOut());
  expect(clerk.signOut).toHaveBeenCalled();
  expect(await store.get('gym_state_ana@example.com')).toBeNull();
  expect(await store.get('gym_last_clerk')).toBeNull();
});

test('logging out offline keeps workouts that the server does not have yet', async () => {
  await store.set('gym_state_ana@example.com', saved);
  const account = await mount({ ...parts(saved), clerk: clerkUser(), clerkOn: true });
  api.putState = jest.fn(async () => ({ ok: false, offline: true, data: {} }));
  await act(async () => account.signOut());
  expect(await store.get('gym_state_ana@example.com')).not.toBeNull();
});

test('without internet the app opens with the data on this device', async () => {
  await store.set('gym_last_clerk', { email: 'ana@example.com', name: 'Ana' });
  await store.set('gym_state_ana@example.com', saved);
  api.getState = jest.fn(async () => ({ ok: false, offline: true, data: {} }));
  const props = { ...parts(), clerk: clerkUser({ loaded: false, signedIn: false }), clerkOn: true };
  const account = await mount(props);
  expect(account.booting).toBe(true);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(8100);
  });
  expect(account.booting).toBe(false);
  expect(props.plan.load).toHaveBeenCalledWith(saved);
});

test('the profile picture and the name can be changed', async () => {
  const onPhoto = jest.fn(async () => ({}));
  const onChange = jest.fn();
  const profile = { name: 'Ana', level: 'Advanced', goal: 'Build muscle', experience: '1 year' };
  let tree;
  await act(async () => {
    tree = create(<ProfileCard profile={profile} onPhoto={onPhoto} onChange={onChange} />);
  });
  const press = async (label) => {
    let node = tree.root.findAll((n) => n.children?.[0] === label).pop();
    while (!node.props.onPress) node = node.parent;
    await act(async () => node.props.onPress());
  };
  await press('Edit');
  await press('Add a photo');
  expect(onPhoto).toHaveBeenCalledWith('data:image/jpeg;x');
  const input = tree.root.find((n) => n.props.placeholder === 'Your name' && n.props.onChangeText);
  await act(async () => input.props.onChangeText('Ana B'));
  await press('Done');
  expect(onChange).toHaveBeenCalledWith({ name: 'Ana B' });
});
