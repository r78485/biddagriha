import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const KESTREL_EASE = [0.22, 1, 0.36, 1] as const;

export const KESTREL_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 36,
  mass: 0.65
};

interface PageTransitionProps {
  routeKey: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Subtle, critically damped route transition (180ms) with zero bounce
 * and automatic reduced-motion compliance.
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  routeKey,
  children,
  className = ''
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      key={routeKey}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: KESTREL_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface ActiveIndicatorProps {
  layoutId: string;
  className?: string;
}

export const AnimatedActiveIndicator: React.FC<ActiveIndicatorProps> = ({
  layoutId,
  className = ''
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <span className={className} aria-hidden="true" />;
  }

  return (
    <motion.span
      layoutId={layoutId}
      transition={KESTREL_SPRING}
      className={className}
      aria-hidden="true"
    />
  );
};
