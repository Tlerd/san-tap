import React from 'react';
import { TextInput, View } from 'react-native';
import { font, radius, useTheme } from '@/theme';
import { Icon } from './Icon';

export function SearchField({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  const { c } = useTheme();
  return (
    <View style={{ justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 13, zIndex: 1, pointerEvents: 'none' }}>
        <Icon name="search" size={19} color={c.muted} />
      </View>
      <TextInput
        value={value}
        onChangeText={onChange}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        autoCorrect={false}
        style={{ height: 46, paddingLeft: 42, paddingRight: 12, borderWidth: 1.5, borderColor: c.line, borderRadius: radius.control, backgroundColor: c.sheet, color: c.text, fontFamily: font.body, fontSize: 16 }}
      />
    </View>
  );
}
