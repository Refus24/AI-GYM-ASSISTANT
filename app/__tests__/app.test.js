import React from 'react';
import { act, create } from 'react-test-renderer';
import App from '../App';

jest.useFakeTimers();

const allText = (tree) => {
  const out = [];
  const walk = (node) =>
    (node.children || []).forEach((c) => (typeof c === 'string' ? out.push(c) : walk(c)));
  walk(tree.toJSON() ? { children: [].concat(tree.toJSON()) } : { children: [] });
  return out.join(' | ');
};

// press the closest pressable element around a text
async function press(tree, label) {
  const node = tree.root.find((n) => n.children?.[0] === label);
  let p = node;
  while (p && !p.props.onPress) p = p.parent;
  if (!p) throw new Error(`nothing to press for "${label}"`);
  await act(async () => {
    p.props.onPress();
  });
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
}

beforeEach(() => {
  global.fetch = jest.fn(async () => {
    throw new TypeError('offline');
  }); // no backend: offline mode
});

test('starts with the splash, then the sign-in screen', async () => {
  let tree;
  await act(async () => {
    tree = create(<App />);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  expect(allText(tree)).toMatch(/Continue without an account/);
  await act(async () => {
    tree.unmount();
  });
});

test('offline guest with a demo profile gets a workout plan', async () => {
  let tree;
  await act(async () => {
    tree = create(<App />);
  });
  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  await press(tree, 'Continue without an account');
  await press(tree, 'Use a demo profile instead');
  // the pager waits for its height from onLayout, which the test renderer never sends
  const root = tree.root.findAll((n) => typeof n.props.onLayout === 'function')[0];
  await act(async () => {
    root.props.onLayout({ nativeEvent: { layout: { width: 400, height: 860 } } });
  });
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
  const text = allText(tree);
  expect(text).toMatch(/Workout/);
  expect(text).toMatch(/Barbell Bench Press|Back Squat|Lat Pulldown|Leg Press/);
  expect(text).toMatch(/Daily targets|kcal/); // the Nutrition page is rendered too
  await act(async () => {
    tree.unmount();
  });
});
