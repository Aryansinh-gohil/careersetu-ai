import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export function applyThemeToDom(theme) {
  if (typeof document === 'undefined') return;
  const resolved =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;
  document.documentElement.classList.toggle('dark', resolved === 'dark');
  document.documentElement.dataset.theme = resolved;
}

export const useUiStore = create(
  persist(
    (set, get) => ({
      theme: 'system',
      sidebarCollapsed: false,
      mobileNavOpen: false,
      contextPanelOpen: false,
      contextPanelData: null, // { type: 'IT_JOB'|'GOVT_JOB'|'COMPANY'|'AGENT_RUN'|'DRAFT', payload: any }
      commandPaletteOpen: false,
      composerDrafts: {}, // { [conversationId || 'new']: string }

      setTheme: (theme) => {
        applyThemeToDom(theme);
        set({ theme });
      },
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
      openContextPanel: (type, payload) =>
        set({ contextPanelOpen: true, contextPanelData: { type, payload } }),
      closeContextPanel: () => set({ contextPanelOpen: false, contextPanelData: null }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setComposerDraft: (key, text) =>
        set((s) => ({
          composerDrafts: { ...s.composerDrafts, [key || 'new']: text },
        })),
      clearComposerDraft: (key) => {
        const next = { ...get().composerDrafts };
        delete next[key || 'new'];
        set({ composerDrafts: next });
      },
    }),
    {
      name: 'careersetu-ui',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
);
