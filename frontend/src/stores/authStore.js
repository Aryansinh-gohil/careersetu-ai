import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  profile: null,
  preferences: null,
  capabilities: {
    geminiConfigured: false,
    googleOAuthConfigured: false,
    gmailConfigured: false,
    telegramConfigured: false,
    liveResearchEnabled: false,
  },
  accessToken: localStorage.getItem('cs_access_token') || null,
  initialized: false,

  setAuthSession: ({ user, profile, preferences, capabilities, accessToken }) => {
    if (accessToken) {
      localStorage.setItem('cs_access_token', accessToken);
    }
    set((state) => ({
      user: user !== undefined ? user : state.user,
      profile: profile !== undefined ? profile : state.profile,
      preferences: preferences !== undefined ? preferences : state.preferences,
      capabilities: capabilities !== undefined ? capabilities : state.capabilities,
      accessToken: accessToken !== undefined ? accessToken : state.accessToken,
      initialized: true,
    }));
  },

  setAccessToken: (accessToken) => {
    if (accessToken) {
      localStorage.setItem('cs_access_token', accessToken);
    } else {
      localStorage.removeItem('cs_access_token');
    }
    set({ accessToken });
  },

  setInitialized: (initialized) => set({ initialized }),

  clearAuthSession: () => {
    localStorage.removeItem('cs_access_token');
    set({
      user: null,
      profile: null,
      preferences: null,
      accessToken: null,
      initialized: true,
    });
  },
}));
