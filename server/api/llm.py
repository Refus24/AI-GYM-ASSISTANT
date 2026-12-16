"""Optional Groq LLM: rewrites the explanation sentence only, never the action or the weight."""

import json
import urllib.request

from server.api import settings


def explain(exercise, weight, reps, action, new_weight, reason, timeout=8):
    if not settings.GROQ_API_KEY:
        return None
    prompt = (
        f"Gym assistant. Exercise: {exercise}. Last weight {weight} kg, reps per set {reps}. "
        f"The system decided: {action}, next weight {new_weight} kg ({reason}). "
        "Write ONE short sentence (max 30 words) like a gym coach, using the history in the reason. "
        "Do not change the decision or the numbers."
    )
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=json.dumps(
            {
                "model": settings.GROQ_MODEL,
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": 80,
                "temperature": 0.3,
            }
        ).encode(),
        headers={
            "Authorization": f"Bearer {settings.GROQ_API_KEY}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())["choices"][0]["message"]["content"].strip()[:240]
    except Exception:
        return None
