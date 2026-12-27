"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { parseStationProgramming, stationScheduleUrl } from './stationProgramming';

// Hidden until proven otherwise: the link never appears and then vanishes.
const HasScheduleContext = createContext(false);

export const useHasSchedule = () => useContext(HasScheduleContext);

export function ScheduleProvider({ children }: { children: ReactNode }) {
  const [hasSchedule, setHasSchedule] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    void fetch(stationScheduleUrl, { signal: controller.signal, credentials: 'omit' })
      .then((response) => (response.ok ? response.json() : []))
      .then((payload) => {
        const upcoming = parseStationProgramming(payload).some((program) => program.end > Date.now());
        if (!controller.signal.aborted) setHasSchedule(upcoming);
      })
      .catch(() => {})
      .finally(() => clearTimeout(timeout));
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return <HasScheduleContext.Provider value={hasSchedule}>{children}</HasScheduleContext.Provider>;
}
