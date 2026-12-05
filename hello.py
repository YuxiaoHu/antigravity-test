#!/usr/bin/env python3
"""Simple environment & GitHub workflow test script."""

from datetime import datetime, timezone
import platform
import sys


def main() -> None:
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    print("=== Antigravity GitHub Test ===")
    print(f"Timestamp : {now}")
    print(f"Python    : {sys.version.split()[0]}")
    print(f"Platform  : {platform.system()} {platform.release()} ({platform.machine()})")
    print("Status    : OK")


if __name__ == "__main__":
    main()
