/** Motion presets — tactile, no rubber-band bounce. Always honour reduced motion. */
import { useReducedMotion, type Transition } from 'motion/react';

export const SPRING: Transition = { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 };
export const FAST: Transition = { duration: 0.18, ease: [0.2, 0, 0, 1] };
export const MID: Transition = { duration: 0.24, ease: [0.2, 0, 0, 1] };
const NONE: Transition = { duration: 0 };

export function useMotionPreset() {
  const reduce = useReducedMotion();
  return {
    reduce: !!reduce,
    spring: reduce ? NONE : SPRING,
    fast: reduce ? NONE : FAST,
    mid: reduce ? NONE : MID,
  };
}
