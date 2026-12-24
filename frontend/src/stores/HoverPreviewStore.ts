import { create } from 'zustand';

type HoverPreviewState = {
  activeId: string | null;
  setActiveId: (id: string | null) => void;
};

export const useHoverPreviewStore = create<HoverPreviewState>(set => ({
  activeId: null,
  setActiveId: id => set({ activeId: id }),
}));
