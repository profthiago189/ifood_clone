import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';

export default function RootLayout() {
  return (
    <AuthProvider>
      <CartProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="produto/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="carrinho" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="login" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="pedido/[id]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="conta" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="pedidos" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="enderecos" options={{ animation: 'slide_from_right' }} />
        </Stack>
      </CartProvider>
    </AuthProvider>
  );
}