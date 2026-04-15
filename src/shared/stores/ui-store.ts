import { create } from "zustand";

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  calendarView: "day" | "week" | "month";
  setCalendarView: (view: "day" | "week" | "month") => void;
  modals: Record<string, boolean>;
  openModal: (name: string) => void;
  closeModal: (name: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  calendarView: "week",
  setCalendarView: (view) => set({ calendarView: view }),
  modals: {},
  openModal: (name) =>
    set((s) => ({ modals: { ...s.modals, [name]: true } })),
  closeModal: (name) =>
    set((s) => ({ modals: { ...s.modals, [name]: false } })),
}));
