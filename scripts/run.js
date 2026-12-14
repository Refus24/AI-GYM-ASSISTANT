// Lets `npm run ...` work from the project folder: finds Python and hands the command to run.py.
const { spawnSync } = require('child_process');
const path = require('path');

const root = path.resolve(__dirname, '..');
const pythons =
  process.platform === 'win32'
    ? [['py', '-3'], ['python']]
    : [['python3'], ['python']];

const found = pythons.find(
  ([cmd, ...args]) => spawnSync(cmd, [...args, '--version'], { stdio: 'ignore' }).status === 0,
);
if (!found) {
  console.error('Python is missing: install Python 3.12 or newer from https://python.org');
  process.exit(1);
}

const [cmd, ...args] = found;
const result = spawnSync(cmd, [...args, 'run.py', ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});
process.exit(result.status ?? 1);
