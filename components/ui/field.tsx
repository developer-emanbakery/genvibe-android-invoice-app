import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, radii, spacing, type } from '@/constants/theme';

interface Props extends TextInputProps {
  label: string;
}

export function Field({ label, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const { style, ...inputProps } = rest;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.slate}
        {...inputProps}
        onFocus={(e) => {
          setFocused(true);
          inputProps.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          inputProps.onBlur?.(e);
        }}
        style={[styles.input, focused && styles.focused, style]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  label: { ...type.eyebrow, color: colors.slate, marginBottom: spacing.sm },
  input: {
    height: 56,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.field,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: colors.mist,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
    outlineWidth: 0,
  },
  focused: { borderColor: colors.ink, backgroundColor: colors.white },
});
