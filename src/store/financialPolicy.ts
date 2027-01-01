import { create } from 'zustand';

// Deployment policy, learned only from this API. Never persist between loads.
export const useFinancialRestriction = create<boolean>(() => false);
