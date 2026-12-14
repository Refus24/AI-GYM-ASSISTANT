"""The timestamped log that is printed and saved as training_log.txt."""

import time


class Log:
    def __init__(self):
        self.lines = []

    def __call__(self, msg):
        line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
        print(line, flush=True)
        self.lines.append(line)
