"""What the backend window prints, so every AI decision can be followed live."""

import socket
import time


def print_decision(req, out):
    c = out.get("coach") or {}
    bar = "-" * 72
    lines = [
        bar,
        f"{time.strftime('%H:%M:%S')}  AI COACH  |  {out.get('exercise')}  |  today {req.weight_kg} kg x {req.reps}",
        f"  history sent by the app : {out.get('history_used', 0)} past sessions of this exercise",
    ]
    f = c.get("inputs") or {}
    if f:
        lines.append(
            f"  features (21 numbers)   : reps vs usual {f.get('reps_vs_usual')}, sessions at this weight {f.get('sessions_at_weight')}, "
            f"last change {round(100 * (f.get('last_change_pct') or 0), 1)}%, e1RM vs recent {f.get('e1rm_vs_recent')}"
        )
    if c.get("probabilities"):
        p = c["probabilities"]
        lines.append(
            f"  random forest says      : increase {p.get('increase', 0):.0%}  hold {p.get('hold', 0):.0%}  decrease {p.get('decrease', 0):.0%}"
        )
    if c.get("guard"):
        lines.append(f"  safety guard            : {c['guard']}")
    lines.append(
        f"  ANSWER                  : {str(out.get('action')).upper()} -> {out.get('suggested_weight')} kg   (source: {out.get('source')})"
    )
    lines.append(f"  reason shown in the app : {out.get('reason')}")
    lines.append(bar)
    print("\n".join(lines), flush=True)


def lan_ip():
    """This computer's Wi-Fi address, so a phone on the same network can reach the backend."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except OSError:
        return None
