// Wraps the app in Clerk. Only loaded when a Clerk key is set (see App.js).
import React from 'react';
import { Platform } from 'react-native';
import { ClerkProvider } from '@clerk/expo';
import { CLERK_KEY } from '../services/clerkConfig';

// On a phone the login is kept in the system keychain; a browser keeps it itself.
const tokenCache =
  Platform.OS === 'web' ? undefined : require('@clerk/expo/token-cache').tokenCache;

export function ClerkRoot({ children }) {
  return (
    <ClerkProvider publishableKey={CLERK_KEY} tokenCache={tokenCache} telemetry={false}>
      {children}
    </ClerkProvider>
  );
}
