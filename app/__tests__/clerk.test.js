import React from 'react';
import { act, create } from 'react-test-renderer';
import { AuthScreen } from '../src/screens/AuthScreen';
import { api, sessionStore, setApiBase, setTokenProvider } from '../src/services/api';

jest.useFakeTimers();

const texts = (tree) => JSON.stringify(tree.toJSON());
const press = async (tree, label) => {
  let node = tree.root.find((n) => n.children?.[0] === label);
  while (node && !node.props.onPress) node = node.parent;
  await act(async () => node.props.onPress());
};
const typeInto = async (tree, placeholder, value) => {
  const input = tree.root.find((n) => n.props.placeholder === placeholder && n.props.onChangeText);
  await act(async () => input.props.onChangeText(value));
};
const fakeClerk = () => ({
  signIn: jest.fn(async () => ({})),
  signUp: jest.fn(async () => ({ needsCode: true })),
  verifySignUp: jest.fn(async () => ({})),
  sendReset: jest.fn(async () => ({})),
  resetPassword: jest.fn(async () => ({ error: 'Wrong code.' })),
});

describe('Clerk token for the server', () => {
  afterEach(() => {
    delete global.fetch;
  });
  test('asks Clerk for a fresh token on each request and keeps nothing on the device', async () => {
    setApiBase('http://backend.test:8000');
    setTokenProvider(async () => 'fresh.jwt.token');
    global.fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({}) }));
    await sessionStore.set({ email: 'a@b.co', token: 'clerk' });
    await api.getState('clerk');
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer fresh.jwt.token');
    expect(await sessionStore.get()).toBeNull();
  });
});

describe('login screen with Clerk', () => {
  const render = async (clerk) => {
    let tree;
    await act(async () => {
      tree = create(<AuthScreen onAuth={jest.fn()} onGuest={jest.fn()} serverUp clerk={clerk} />);
    });
    return tree;
  };

  test('shows Forgot password and runs the reset steps', async () => {
    const clerk = fakeClerk();
    const tree = await render(clerk);
    expect(texts(tree)).toContain('Forgot password?');
    await press(tree, 'Forgot password?');
    await typeInto(tree, 'Email', 'Me@Example.com');
    await press(tree, 'Send code');
    expect(clerk.sendReset).toHaveBeenCalledWith('me@example.com');
    expect(texts(tree)).toContain('Change password');
    await typeInto(tree, 'Code from the email', '123456');
    await typeInto(tree, 'New password (8+ characters)', 'newpassword1');
    await press(tree, 'Change password');
    expect(clerk.resetPassword).toHaveBeenCalledWith('123456', 'newpassword1');
    expect(texts(tree)).toContain('Wrong code.');
  });

  test('sign-up asks for the e-mail code', async () => {
    const clerk = fakeClerk();
    const tree = await render(clerk);
    await press(tree, 'Sign up');
    await typeInto(tree, 'Email', 'new@example.com');
    await typeInto(tree, 'Password (8+ characters)', 'password123');
    await press(tree, 'Create account');
    expect(clerk.signUp).toHaveBeenCalledWith('new@example.com', 'password123');
    await typeInto(tree, 'Code from the email', '654321');
    await press(tree, 'Confirm email');
    expect(clerk.verifySignUp).toHaveBeenCalledWith('654321');
  });

  test('without Clerk there is no Forgot password link', async () => {
    const tree = await render(null);
    expect(texts(tree)).toContain('Welcome');
    expect(texts(tree)).not.toContain('Forgot password?');
  });
});
