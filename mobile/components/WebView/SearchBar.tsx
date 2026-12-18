import React, {ComponentRef, useEffect, useRef, useState} from 'react';
import {TextInput, View} from 'react-native';
import IconButton from '@/components/ui/IconButton';
import {toBrowserUrl} from '@/utils/url';
import TextField from '@/components/ui/TextField';
import {colors, sizes, spacing} from '@/theme';

interface SearchBarProps {
  setSearchedUrl: (url: string) => void;
  onHome?: () => void; // shown while a site is open: back to the list of sites
  currentUrl?: string; // address of the page shown, written in the bar
  isLoading?: boolean;
  onReload?: () => void; // shown while a site is open, like in Safari
  onStop?: () => void; // replaces reload while the page loads
}

export const SearchBar = ({
  setSearchedUrl,
  onHome,
  currentUrl = '',
  isLoading = false,
  onReload,
  onStop,
}: SearchBarProps) => {
  const [textInputValue, setTextInputValue] = useState(currentUrl);
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const isTyping = useRef(false); // something was typed and not submitted yet

  // follow the page, but never overwrite what is being typed
  useEffect(() => {
    if (!isTyping.current) {
      setTextInputValue(currentUrl);
    }
  }, [currentUrl]);

  const submit = () => {
    // an address is opened, anything else is searched on Google
    const url = toBrowserUrl(textInputValue);
    if (!url) {
      return;
    }
    isTyping.current = false;
    setTextInputValue(url);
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
        value={textInputValue}
        onChangeText={text => {
          isTyping.current = true;
          setTextInputValue(text);
        }}
        selectTextOnFocus // typing replaces the address
        onFocus={() => setIsFocused(true)}
        onBlur={() => {
          // left without searching: show the address of the page again
          setIsFocused(false);
          isTyping.current = false;
          setTextInputValue(currentUrl);
        }}
        trailing={
          // hidden while typing: the field is for the new address then
          onReload &&
          !isFocused && (
            <IconButton
              icon={isLoading ? 'close' : 'refresh'}
              label={isLoading ? 'Arrêter le chargement' : 'Actualiser la page'}
              size={sizes.iconSmall}
              color={colors.textSecondary}
              onPress={isLoading && onStop ? onStop : onReload}
              style={{marginRight: -spacing.md}} // 44 pt to touch, not wider
            />
          )
        }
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
