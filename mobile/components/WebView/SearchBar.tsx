import React, {ComponentRef, useRef, useState} from 'react';
import {TextInput, View} from 'react-native';
import IconButton from '@/components/ui/IconButton';
import TextField from '@/components/ui/TextField';
import {spacing} from '@/theme';

interface SearchBarProps {
  setSearchedUrl: (url: string) => void;
  onHome?: () => void; // shown while a site is open: back to the list of sites
}

export const SearchBar = ({setSearchedUrl, onHome}: SearchBarProps) => {
  const [textInputValue, setTextInputValue] = useState('');
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const submit = () => {
    inputRef.current?.blur(); // the page takes the screen: leave the field
    setSearchedUrl(textInputValue);
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
      }}>
      {onHome && <IconButton icon="home" label="Sites" onPress={onHome} />}
      <TextField
        shape="pill"
        icon="search"
        placeholder="Adresse d'un site"
        containerStyle={{flex: 1}}
        onChangeText={text => setTextInputValue(text)}
        ref={inputRef}
        onSubmitEditing={submit}
        returnKeyType="go"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );
};
