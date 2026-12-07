import React from 'react';
import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useUi } from '@/ui-context';

const ICONS: Record<string, string> = {
  dashboard: '🏠', workouts: '🏋️', progress: '📈', nutrition: '🥗', coach: '🤖', settings: '⚙️',
};

export default function TabsLayout() {
  const { th, t } = useUi();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: th.bg },
        headerTintColor: th.text,
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: th.card, borderTopColor: th.border, height: 64, paddingBottom: 8, paddingTop: 6 },
        tabBarActiveTintColor: th.primary,
        tabBarInactiveTintColor: th.textDim,
        tabBarLabel: ({ children, color }) => <Text style={{ fontSize: 11, color, fontWeight: '700' }}>{children}</Text>,
      }}
    >
      <Tabs.Screen name="dashboard" options={{ title: t('home'), tabBarIcon: () => <Text style={{ fontSize: 20 }}>{ICONS.dashboard}</Text> }} />
      <Tabs.Screen name="workouts" options={{ title: t('workouts'), tabBarIcon: () => <Text style={{ fontSize: 20 }}>{ICONS.workouts}</Text> }} />
      <Tabs.Screen name="progress" options={{ title: t('progress'), tabBarIcon: () => <Text style={{ fontSize: 20 }}>{ICONS.progress}</Text> }} />
      <Tabs.Screen name="nutrition" options={{ title: t('nutrition'), tabBarIcon: () => <Text style={{ fontSize: 20 }}>{ICONS.nutrition}</Text> }} />
      <Tabs.Screen name="coach" options={{ title: t('coach'), tabBarIcon: () => <Text style={{ fontSize: 20 }}>{ICONS.coach}</Text> }} />
      <Tabs.Screen name="settings" options={{ title: t('settings'), tabBarIcon: () => <Text style={{ fontSize: 20 }}>{ICONS.settings}</Text> }} />
    </Tabs>
  );
}
