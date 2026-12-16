"""Copy the database safely while the server runs: python tools/backup_db.py gym.db folder"""

import sqlite3
import sys
import time
from pathlib import Path


def main(source, folder):
    Path(folder).mkdir(parents=True, exist_ok=True)
    target = Path(folder) / f"gym-{time.strftime('%Y%m%d-%H%M%S')}.db"
    src = sqlite3.connect(f"file:{source}?mode=ro", uri=True)
    dst = sqlite3.connect(target)
    with dst:
        src.backup(dst)
    src.close()
    dst.close()
    print(target)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
