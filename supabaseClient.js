import 'react-native-url-polyfill/auto';
import 'react-native-get-random-values';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Replace these with your actual Supabase project credentials
const SUPABASE_URL = 'https://vnaozvndaenmxmbmjkvo.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZuYW96dm5kYWVubXhtYm1qa3ZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ0MzI3MzIsImV4cCI6MjA3MDAwODczMn0.cg_8EThPrOMjtBB3ETx-l8jpi6dfrN8IKh4H5ySo6jc';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});