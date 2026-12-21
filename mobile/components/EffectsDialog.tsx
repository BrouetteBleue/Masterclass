// "Effets" in the long-press menu of a sound or a video: a preset fills the
// sliders, which can then be tuned. The speed can be heard before sending;
// the reverb and the bass are made by the server and heard in the result.
import React, {useEffect, useState} from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import Slider from '@react-native-community/slider';
import {useVideoPlayer} from 'expo-video';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {EventRegister} from 'react-native-event-listeners';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import {
  EFFECT_LIMITS,
  EFFECT_PRESETS,
  EffectSetting,
  EffectSettings,
  findPreset,
  roundSetting,
} from '@/functions/Effects';
import {colors, radius, spacing} from '@/theme';
import {formatName} from '@/utils/format';
import {getFileUri} from '@/utils/utils';

type SliderRowProps = {
  label: string;
  setting: EffectSetting;
  settings: EffectSettings;
  format: (value: number) => string;
  disabled?: boolean;
  onChange: (setting: EffectSetting, value: number) => void;
};

const SliderRow = ({
  label,
  setting,
  settings,
  format,
  disabled = false,
  onChange,
}: SliderRowProps) => {
  const {min, max, step} = EFFECT_LIMITS[setting];
  return (
    <View style={[styles.sliderRow, disabled && {opacity: 0.4}]}>
      <View style={styles.sliderLabels}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="body" color="secondary">
          {format(settings[setting])}
        </AppText>
      </View>
      <Slider
        value={settings[setting]}
        minimumValue={min}
        maximumValue={max}
        step={step}
        disabled={disabled}
        onValueChange={value => onChange(setting, value)}
        minimumTrackTintColor={colors.accent}
        maximumTrackTintColor={colors.border}
        thumbTintColor={colors.accent}
        accessibilityLabel={label}
        style={styles.slider}
      />
    </View>
  );
};

// the sound at the chosen speed, lower when slower like a record; from a
// third of the track, where the music usually is
const SpeedPreview = ({
  uri,
  speed,
  start,
}: {
  uri: string;
  speed: number;
  start: number;
}) => {
  const player = useVideoPlayer(uri, preview => {
    preview.preservesPitch = false;
    preview.playbackRate = speed;
    preview.loop = true;
    preview.currentTime = start;
    preview.play();
  });
  useEffect(() => {
    player.playbackRate = speed;
  }, [player, speed]);
  return null;
};

type EffectsDialogProps = {
  file: FileType;
  onStart: (settings: EffectSettings) => void;
  onClose: () => void;
};

export default function EffectsDialog({
  file,
  onStart,
  onClose,
}: EffectsDialogProps) {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<EffectSettings>(
    EFFECT_PRESETS[0].settings,
  );
  const [isListening, setIsListening] = useState(false);
  const preset = findPreset(settings);

  const change = (setting: EffectSetting, value: number) =>
    setSettings(current => ({
      ...current,
      [setting]: roundSetting(setting, value),
    }));

  const listen = () => {
    if (!isListening) {
      EventRegister.emit('pauseMedia'); // the player of the app, if it plays
    }
    setIsListening(!isListening);
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        accessibilityLabel="Fermer"
        style={[styles.scrim, {paddingBottom: insets.bottom + spacing.md}]}>
        <Pressable style={[styles.sheet, {maxHeight: '100%'}]}>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            <View style={{gap: spacing.xs}}>
              <AppText variant="title">Effets</AppText>
              <AppText variant="body" color="secondary" numberOfLines={1}>
                {formatName(file.name)}
              </AppText>
            </View>

            <View style={styles.presets}>
              {EFFECT_PRESETS.map(item => {
                const isSelected = preset?.id === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setSettings(item.settings)}
                    accessibilityRole="button"
                    accessibilityState={{selected: isSelected}}
                    style={({pressed}) => [
                      styles.preset,
                      isSelected && styles.presetSelected,
                      pressed && {opacity: 0.7},
                    ]}>
                    <AppText
                      variant="bodyStrong"
                      color={isSelected ? 'accent' : 'primary'}>
                      {item.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>

            <View style={{gap: spacing.md}}>
              <SliderRow
                label="Vitesse"
                setting="speed"
                settings={settings}
                format={value => `${Math.round(value * 100)} %`}
                onChange={change}
              />
              <SliderRow
                label="Réverb"
                setting="reverb"
                settings={settings}
                format={value =>
                  value === 0 ? 'Aucune' : `${Math.round(value * 100)} %`
                }
                onChange={change}
              />
              <SliderRow
                label="Longueur de la réverb"
                setting="size"
                settings={settings}
                format={value => `${value.toFixed(1).replace('.', ',')} s`}
                disabled={settings.reverb === 0}
                onChange={change}
              />
              <SliderRow
                label="Basses"
                setting="bass"
                settings={settings}
                format={value =>
                  value === 0 ? 'Normales' : `+${String(value).replace('.', ',')} dB`
                }
                onChange={change}
              />
            </View>

            <View style={{gap: spacing.sm}}>
              <Button
                title={isListening ? 'Arrêter l’écoute' : 'Écouter la vitesse'}
                icon={isListening ? 'pause' : 'play'}
                variant="secondary"
                onPress={listen}
              />
              <AppText variant="caption" color="tertiary">
                La réverb et les basses s’entendront dans le résultat. Il
                arrivera en mp3 à côté de l’original : suis l’avancement dans
                l’onglet Téléchargements.
              </AppText>
            </View>

            <View style={styles.actions}>
              <Button title="Annuler" variant="ghost" onPress={onClose} />
              <Button
                title="Créer"
                icon="equalizer"
                onPress={() => onStart(settings)}
              />
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
      {isListening && (
        <SpeedPreview
          uri={getFileUri(file)}
          speed={settings.speed}
          start={Math.max(0, (file.duration || 0) / 3)}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.scrim,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xxxl,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    borderRadius: radius.xl,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  content: {padding: spacing.xl, gap: spacing.xl},
  presets: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  preset: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceHighlight,
  },
  presetSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  sliderRow: {gap: spacing.xxs},
  sliderLabels: {flexDirection: 'row', justifyContent: 'space-between'},
  slider: {marginHorizontal: -spacing.sm, height: 36},
  actions: {flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm},
});
