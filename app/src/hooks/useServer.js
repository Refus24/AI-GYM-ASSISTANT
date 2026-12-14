// Where the Python backend is and whether it answers.
import { useEffect, useState } from 'react';
import { DEFAULT_API, api, getApiBase, setApiBase, store } from '../services/api';

export function useServer(say) {
  const [serverUp, setServerUp] = useState(false);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API);

  // At start-up: use the saved address, and go back to the automatic one if it is dead.
  const connect = async () => {
    const saved = await store.get('gym_api');
    if (saved) {
      setApiBase(saved);
      setApiUrl(saved);
    }
    let health = await api.health();
    if (!health.ok && saved) {
      setApiBase(DEFAULT_API);
      setApiUrl(getApiBase());
      health = await api.health();
      if (health.ok) await store.del('gym_api');
    }
    setServerUp(health.ok);
  };

  // Re-check every 15 s, so starting the backend after the app still turns the status green.
  useEffect(() => {
    const id = setInterval(async () => {
      const health = await api.health();
      setServerUp(health.ok);
    }, 15000);
    return () => clearInterval(id);
  }, []);

  const saveApiUrl = async (url) => {
    setApiBase(url);
    const newUrl = getApiBase();
    setApiUrl(newUrl);
    if (!url || newUrl === DEFAULT_API) await store.del('gym_api');
    else await store.set('gym_api', newUrl);
    const health = await api.health();
    setServerUp(health.ok);
    say(
      health.ok
        ? 'Server connected.'
        : 'Server not reachable. Start it with: python run.py backend',
    );
  };

  return { serverUp, setServerUp, apiUrl, saveApiUrl, connect };
}
