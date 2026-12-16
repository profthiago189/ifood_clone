import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/theme';

interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  /** Menor valor permitido pelo botão "-". Padrão: 1. */
  min?: number;
  max?: number;
  /** Quando verdadeiro, o botão "-" vira uma lixeira ao chegar em 1 e chama onChange(0). */
  removable?: boolean;
}

export function QuantityStepper({ value, onChange, min = 1, max = 99, removable = false }: QuantityStepperProps) {
  const showTrash = removable && value <= 1;
  const canDecrement = showTrash || value > min;
  const canIncrement = value < max;

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => onChange(showTrash ? 0 : value - 1)}
        disabled={!canDecrement}
        hitSlop={6}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={showTrash ? 'Remover item' : 'Diminuir quantidade'}
      >
        <Ionicons
          name={showTrash ? 'trash-outline' : 'remove'}
          size={20}
          color={canDecrement ? colors.primary : colors.border}
        />
      </Pressable>

      <Text style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>

      <Pressable
        onPress={() => onChange(value + 1)}
        disabled={!canIncrement}
        hitSlop={6}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel="Aumentar quantidade"
      >
        <Ionicons name="add" size={20} color={canIncrement ? colors.primary : colors.border} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  button: {
    width: 40,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
});