import React, {ComponentRef, ReactNode, Ref, useState} from 'react';
import {
  StyleProp,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import AppText from '@/components/ui/AppText';
import Icon from '@/components/ui/Icon';
import {colors, radius, sizes, spacing, typography} from '@/theme';
import {IconName} from '@/theme/icons';

interface TextFieldProps extends TextInputProps {
  label?: string;
  icon?: IconName;
  shape?: 'rounded' | 'pill'; // pill: search bars
  containerStyle?: StyleProp<ViewStyle>;
  trailing?: ReactNode; // at the end of the field, e.g. a button
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export default function TextField({
  label,
  icon,
  shape = 'rounded',
  containerStyle,
  trailing,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label && (
        <AppText
          variant="overline"
          color="tertiary"
          style={{marginBottom: spacing.sm}}>
          {label}
        </AppText>
      )}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: sizes.inputHeight,
          paddingHorizontal: spacing.lg,
          gap: spacing.sm,
          borderRadius: shape === 'pill' ? radius.pill : radius.md,
          backgroundColor: colors.surfaceHighlight,
          borderWidth: 1.5,
          borderColor: isFocused ? colors.accent : 'transparent',
        }}>
        {icon && (
          <Icon
            name={icon}
            size={sizes.iconSmall}
            color={isFocused ? colors.textPrimary : colors.textTertiary}
          />
        )}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textTertiary}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          keyboardAppearance="dark"
          {...inputProps}
          onFocus={event => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[
            typography.body,
            {flex: 1, color: colors.textPrimary, paddingVertical: 0},
          ]}
        />
        {trailing}
      </View>
    </View>
  );
}
