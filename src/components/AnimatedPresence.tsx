/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved · origin:baf465de7d920f28f0c0d3102176db859f57c8fa96c967d3d0974b7b27dadf46 */
import React, { useCallback, useEffect, useState } from 'react';

/**
 * Keeps overlay/popover components mounted until their GSAP exit animation completes.
 * `finishExit` is memoized so parent re-renders never re-trigger animations.
 */
export const AnimatedPresence: React.FC<{
  show: boolean;
  children: (state: { exiting: boolean; finishExit: () => void }) => React.ReactNode;
}> = ({ show, children }) => {
  const [mounted, setMounted] = useState(show);

  useEffect(() => {
    if (show) setMounted(true);
  }, [show]);

  const finishExit = useCallback(() => {
    setMounted(false);
  }, []);

  if (!mounted && !show) return null;

  return <>{children({ exiting: !show, finishExit })}</>;
};
