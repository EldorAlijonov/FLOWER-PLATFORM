import { useEffect, useState } from 'react';

export type ServiceMenuPosition = 'left' | 'right';

type ServiceMenuPreferences = {
  position: ServiceMenuPosition;
};

const STORAGE_KEY = 'service-menu-preferences';
const CHANGE_EVENT = 'service-menu-preferences-change';

const defaultPreferences: ServiceMenuPreferences = {
  position: 'left',
};

export function useServiceMenuPreferences() {
  const [preferences, setPreferencesState] = useState<ServiceMenuPreferences>(readPreferences);

  useEffect(() => {
    function handleChange() {
      setPreferencesState(readPreferences());
    }

    window.addEventListener(CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleChange);

    return () => {
      window.removeEventListener(CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleChange);
    };
  }, []);

  function setPreferences(next: Partial<ServiceMenuPreferences>) {
    const updated = { ...readPreferences(), ...next };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setPreferencesState(updated);
  }

  return { preferences, setPreferences };
}

function readPreferences(): ServiceMenuPreferences {
  if (typeof window === 'undefined') return defaultPreferences;

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultPreferences;

    const parsed = JSON.parse(raw) as Partial<ServiceMenuPreferences>;
    return {
      position: parsed.position === 'right' ? 'right' : 'left',
    };
  } catch {
    return defaultPreferences;
  }
}
