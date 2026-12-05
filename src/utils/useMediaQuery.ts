import { useEffect, useState } from 'react';

export type DeviceBreakpoint = 'desktop' | 'tablet' | 'mobile';

function getBreakpoint(width: number): DeviceBreakpoint {
  if (width >= 1024) return 'desktop';
  if (width >= 768) return 'tablet';
  return 'mobile';
}

export function useMediaQuery(): {
  breakpoint: DeviceBreakpoint;
  isDesktop: boolean;
  isTablet: boolean;
  isMobile: boolean;
  isCoarsePointer: boolean;
} {
  const [state, setState] = useState(() => ({
    breakpoint: typeof window !== 'undefined' ? getBreakpoint(window.innerWidth) : ('desktop' as DeviceBreakpoint),
    isCoarsePointer:
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)').matches
        : false,
  }));

  useEffect(() => {
    const update = () => {
      setState({
        breakpoint: getBreakpoint(window.innerWidth),
        isCoarsePointer: window.matchMedia('(pointer: coarse)').matches,
      });
    };
    const coarseMq = window.matchMedia('(pointer: coarse)');
    window.addEventListener('resize', update);
    coarseMq.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', update);
      coarseMq.removeEventListener('change', update);
    };
  }, []);

  return {
    breakpoint: state.breakpoint,
    isDesktop: state.breakpoint === 'desktop',
    isTablet: state.breakpoint === 'tablet',
    isMobile: state.breakpoint === 'mobile',
    isCoarsePointer: state.isCoarsePointer,
  };
}
