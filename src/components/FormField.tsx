import { useState, type ComponentRef, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '@/constants/theme';

/** Tipo da instância do TextInput (nas versões recentes do RN ele não é mais uma classe). */
export type TextInputHandle = ComponentRef<typeof TextInput>;

interface FormFieldProps extends TextInputProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  inputRef?: Ref<TextInputHandle>;
}

export function FormField({ label, required = false, error, hint, inputRef, onFocus, onBlur, ...inputProps }: FormFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TextInput
        ref={inputRef}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[styles.input, focused && styles.inputFocused, error ? styles.inputError : null]}
        {...inputProps}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hintText}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  required: {
    color: colors.primary,
  },
  input: {
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
    fontSize: 15,
    color: colors.text,
  },
  inputFocused: {
    borderColor: colors.textMuted,
    backgroundColor: colors.background,
  },
  inputError: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  hintText: {
    fontSize: 13,
    color: colors.textMuted,
  },
});