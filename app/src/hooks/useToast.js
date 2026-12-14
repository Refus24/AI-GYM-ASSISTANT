import { useState } from 'react';

// The short message at the bottom of the screen.
export function useToast() {
  const [toast, setToast] = useState(null);
  const say = (msg) => setToast({ msg, key: Date.now() });
  return { toast, say };
}
