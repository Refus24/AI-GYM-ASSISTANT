// The same code runs on phones (react-native) and in the browser / desktop app
// (react-native-web). Every name the app imports from 'react-native' must also exist on the web.
const fs = require('fs');
const path = require('path');

function sourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

test('everything imported from react-native exists in react-native-web', () => {
  const root = path.join(__dirname, '..');
  const files = [path.join(root, 'App.js'), ...sourceFiles(path.join(root, 'src'))];
  const names = new Set();
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    for (const match of code.matchAll(/import \{([^}]*)\} from 'react-native';/g)) {
      match[1]
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean)
        .forEach((name) => names.add(name));
    }
  }
  const web = jest.requireActual('react-native-web');
  const missing = [...names].filter((name) => web[name] === undefined);
  expect(missing).toEqual([]);
});
