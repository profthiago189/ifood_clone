import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';

import { colors } from '@/constants/theme';
import { useCart } from '@/context/CartContext';

export default function TabsLayout() {
  const { totalItems } = useCart();
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: { backgroundColor: colors.background, borderTopColor: colors.border },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Início',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        listeners={{
          // A aba apenas abre a tela de carrinho (fora das abas), sem trocar a aba ativa.
          tabPress: (event) => {
            event.preventDefault();
            router.push('../carrinho');
          },
        }}
        options={{
          title: 'Carrinho',
          tabBarBadge: totalItems > 0 ? totalItems : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.background },
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'bag' : 'bag-outline'} size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}