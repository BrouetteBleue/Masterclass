import React, {ComponentRef, useRef, useState} from 'react';
import {TextInput, View} from 'react-native';
import IconButton from '@/components/ui/IconButton';
import {toBrowserUrl} from '@/utils/url';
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
    // an address is opened, anything else is searched on Google
    const url = toBrowserUrl(textInputValue);
    if (!url) {
      return;
    }
    inputRef.current?.blur(); // the page takes the screen: leave the field
    setSearchedUrl(url);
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
        placeholder="Rechercher ou saisir une adresse"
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
