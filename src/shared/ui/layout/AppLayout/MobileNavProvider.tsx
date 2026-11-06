"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

interface MobileNavState {
  open: boolean;
  guided: boolean;
  entered: boolean;
}

export interface MobileNavControl extends MobileNavState {
  setOpen: (open: boolean) => void;
  guide: (open: boolean) => void;
  enter: () => void;
}

const CLOSED: MobileNavState = { open: false, guided: false, entered: false };

const MobileNavContext = createContext<MobileNavControl | null>(null);

export function MobileNavProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [state, setState] = useState<MobileNavState>(CLOSED);

  const setOpen = useCallback((open: boolean) => {
    setState((current) => (open ? { open, guided: false, entered: false } : { ...current, open, entered: false }));
  }, []);

  const guide = useCallback((open: boolean) => {
    setState((current) => {
      if (!open) return current.open ? { ...current, open, entered: false } : current;
      if (current.open && current.guided) return current;
      return { open, guided: true, entered: false };
    });
  }, []);

  const enter = useCallback(() => {
    setState((current) => (current.open && !current.entered ? { ...current, entered: true } : current));
  }, []);

  const value = useMemo(() => ({ ...state, setOpen, guide, enter }), [state, setOpen, guide, enter]);

  return <MobileNavContext.Provider value={value}>{children}</MobileNavContext.Provider>;
}

export function useMobileNav(): MobileNavControl | null {
  return useContext(MobileNavContext);
}
