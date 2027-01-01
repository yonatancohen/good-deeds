/**
 * App text — picks the real font file for the weight.
 *
 * Body text defaults to Assistant; headings opt in with a Fredoka family.
 * `fontWeight` is reset because each family name already is one weight, and
 * leaving it on makes browsers and Android fake an extra-bold on top.
 */
import React from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';

function fontStyle(style: TextProps['style']): TextStyle {
  const { fontFamily, fontWeight } = StyleSheet.flatten(style) ?? {};
  if (fontFamily) return { fontWeight: 'normal' };
  const w = fontWeight === 'bold' ? 700 : Number(fontWeight) || 400;
  return {
    fontFamily: w >= 700 ? 'Assistant_700Bold' : w >= 500 ? 'Assistant_600SemiBold' : 'Assistant_400Regular',
    fontWeight: 'normal',
  };
}

export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={[style, fontStyle(style)]} />;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  return <RNTextInput {...rest} style={[style, fontStyle(style)]} />;
}
