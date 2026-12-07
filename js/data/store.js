import { config } from '../config.js';
import { createLocalStore } from './store-local.js';

export async function createStore() {
  if (config.backend === 'supabase') {
    const { createSupabaseStore } = await import('./store-supabase.js');
    return createSupabaseStore();
  }
  return createLocalStore();
}
