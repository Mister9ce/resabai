/**
 * Global data-refresh event bus using Zustand.
 * When a tool writes to the DB (e.g. add_schedule_item), it bumps the
 * corresponding timestamp. Screens subscribe to that timestamp and reload.
 */
import { create } from 'zustand';

interface DataRefreshState {
    scheduleVersion: number;
    recordsVersion: number;
    profileVersion: number;

    bumpSchedule: () => void;
    bumpRecords: () => void;
    bumpProfile: () => void;
}

export const useDataRefresh = create<DataRefreshState>((set) => ({
    scheduleVersion: 0,
    recordsVersion: 0,
    profileVersion: 0,

    bumpSchedule: () => set((s) => ({ scheduleVersion: s.scheduleVersion + 1 })),
    bumpRecords: () => set((s) => ({ recordsVersion: s.recordsVersion + 1 })),
    bumpProfile: () => set((s) => ({ profileVersion: s.profileVersion + 1 })),
}));
