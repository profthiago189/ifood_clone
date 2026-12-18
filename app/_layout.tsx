import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { CartProvider } from '@/context/CartContext';

export default function RootLayout() {
  return (
    <CartProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="produto/[id]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="carrinho" options={{ animation: 'slide_from_right' }} />
      </Stack>
    </CartProvider>
  );
}