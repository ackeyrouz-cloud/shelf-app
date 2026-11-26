import { Alert } from 'react-native';
import * as Linking from 'expo-linking';
import { supabase } from './supabase';

// Our Supabase client sets detectSessionInUrl: false (there's no browser URL
// bar in React Native), so an incoming auth deep link has to be exchanged
// for a session manually. exchangeCodeForSession fires the PASSWORD_RECOVERY
// event via onAuthStateChange when the code came from a reset-password email
// — AuthContext listens for that event, not this function's return value.
// A code can only be exchanged once. getInitialURL() hands back the same
// launch link whenever AuthProvider remounts (e.g. a dev reload), so skip
// codes already handled instead of showing a false "link didn't work".
const handledCodes = new Set();

export async function handleAuthDeepLink(url) {
  if (!url) return;
  const { queryParams } = Linking.parse(url);
  const code = queryParams?.code;
  if (typeof code === 'string' && code && !handledCodes.has(code)) {
    handledCodes.add(code);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // A full JS reload clears handledCodes, so also stay quiet if the user
    // is already signed in (the code was used successfully earlier).
    const signedIn = error ? !!(await supabase.auth.getSession()).data.session : false;
    if (error && !signedIn) {
      Alert.alert("That link didn't work", 'It may have expired. Request a new one and open it on this phone.');
    }
  }
}

export function passwordResetRedirectUrl() {
  return Linking.createURL('reset-password');
}
