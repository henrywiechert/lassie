import { StyleSheet, Text as NativeText, TextInput as NativeInput, type TextInputProps, type TextProps } from 'react-native';

/** Text in der Schrift der App. Mitgeliefert sind nur die Stärken 600 und 800 (`app.json`). */
export const Text = ({ style, ...props }: TextProps) => <NativeText {...props} style={[styles.base, style]} />;

export const TextInput = ({ style, ...props }: TextInputProps) => <NativeInput {...props} style={[styles.base, style]} />;

const styles = StyleSheet.create({ base: { fontFamily: 'Nunito', fontWeight: '600' } });
