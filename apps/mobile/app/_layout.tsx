import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { UiProvider, useUi } from '@/ui-context';
import { useStore } from '@/store';

function Shell() {
  const { th } = useUi();
  const dark = useStore((s) => s.settings.dark);
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: th.bg },
          headerTintColor: th.text,
          contentStyle: { backgroundColor: th.bg },
          headerShown: false,
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="exercise/[id]" options={{ headerShown: true, headerTitle: '' }} />
        <Stack.Screen name="combat/[sectionId]" options={{ headerShown: true, headerTitle: '' }} />
        <Stack.Screen name="session" options={{ headerShown: true, headerTitle: '' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <UiProvider>
      <Shell />
    </UiProvider>
  );
}
