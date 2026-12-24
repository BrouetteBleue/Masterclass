// "Effets" in the long-press menu of a sound or a video: a preset fills the
// sliders, which can then be tuned while listening to an excerpt with the
// effect, live, and the sound cut on its waveform. The finest settings wait
// behind "Réglages avancés". The server then applies it all to the sound.
import React, {useState} from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import Slider from '@react-native-community/slider';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {EventRegister} from 'react-native-event-listeners';
import AppText from '@/components/ui/AppText';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import CutWaveform from '@/components/CutWaveform';
import {
  applyPreset,
  DEFAULT_SETTINGS,
  EFFECT_LIMITS,
  EFFECT_PRESETS,
  EffectSetting,
  EffectSettings,
  findPreset,
  MAX_EFFECT_DURATION,
  roundSetting,
} from '@/functions/Effects';
import {useEffectPreview} from '@/hooks/useEffectPreview';
import {useWaveform} from '@/hooks/useWaveform';
import {colors, radius, spacing} from '@/theme';
import {formatName} from '@/utils/format';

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

const decimal = (value: number) => String(value).replace('.', ',');
const percent = (value: number) => `${Math.round(value * 100)} %`;
const seconds = (value: number) =>
  value === 0 ? 'Aucun' : `${decimal(value)} s`;

// the advanced settings that change something: shown on the button while
// they are hidden
const isAdvancedChanged = (settings: EffectSettings) =>
  (
    [
      'keepPitch',
      'pitch',
      'tone',
      'muffle',
      'rotation',
      'fadeIn',
      'fadeOut',
    ] as const
  ).some(setting => settings[setting] !== 0);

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
  const [settings, setSettings] = useState<EffectSettings>(DEFAULT_SETTINGS);
  const [isListening, setIsListening] = useState(false);
  const [showsAdvanced, setShowsAdvanced] = useState(false);
  const {waveform, isLoading} = useWaveform(file);
  const duration = waveform?.duration ?? 0;
  const preview = useEffectPreview(file, settings, isListening, duration);
  const preset = findPreset(settings);
  const cutLength =
    duration > 0
      ? (settings.end > settings.start ? settings.end : duration) -
        settings.start
      : 0;
  const isTooLong = cutLength > MAX_EFFECT_DURATION;

  const change = (setting: EffectSetting, value: number) =>
    setSettings(current => ({
      ...current,
      [setting]: roundSetting(setting, value),
    }));

  // after an error, the button tries again
  const listen = () => {
    if (isListening && preview.state === 'error') {
      setIsListening(false);
      setTimeout(() => setIsListening(true), 0);
      return;
    }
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
                    onPress={() =>
                      setSettings(current => applyPreset(current, item))
                    }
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
                format={percent}
                onChange={change}
              />
              <SliderRow
                label="Réverb"
                setting="reverb"
                settings={settings}
                format={value => (value === 0 ? 'Aucune' : percent(value))}
                onChange={change}
              />
              <SliderRow
                label="Basses"
                setting="bass"
                settings={settings}
                format={value =>
                  value === 0 ? 'Normales' : `+${decimal(value)} dB`
                }
                onChange={change}
              />
            </View>

            <View style={{gap: spacing.sm}}>
              <AppText variant="bodyStrong">Passage</AppText>
              <CutWaveform
                waveform={waveform}
                isLoading={isLoading}
                start={settings.start}
                end={settings.end}
                onChange={(start, end) =>
                  setSettings(current => ({...current, start, end}))
                }
              />
              {isTooLong && (
                <AppText variant="caption" color="danger">
                  Le passage dépasse 20 minutes : raccourcis-le pour créer
                  l’effet.
                </AppText>
              )}
            </View>

            <View style={{gap: spacing.md}}>
              <Pressable
                onPress={() => setShowsAdvanced(!showsAdvanced)}
                accessibilityRole="button"
                accessibilityState={{expanded: showsAdvanced}}
                style={({pressed}) => [
                  styles.advanced,
                  pressed && {opacity: 0.7},
                ]}>
                <AppText variant="bodyStrong">
                  Réglages avancés
                  {!showsAdvanced && isAdvancedChanged(settings) && (
                    <AppText variant="body" color="accent">
                      {' · modifiés'}
                    </AppText>
                  )}
                </AppText>
                <Icon
                  name={showsAdvanced ? 'expandLess' : 'expandMore'}
                  color={colors.textSecondary}
                />
              </Pressable>

              {showsAdvanced && (
                <View style={{gap: spacing.md}}>
                  <View style={styles.switchRow}>
                    <View style={{flex: 1, gap: spacing.xxs}}>
                      <AppText variant="bodyStrong">Garder la tonalité</AppText>
                      <AppText variant="caption" color="tertiary">
                        La vitesse change le tempo, pas la hauteur de la voix.
                      </AppText>
                    </View>
                    <Switch
                      value={settings.keepPitch === 1}
                      onValueChange={value =>
                        change('keepPitch', value ? 1 : 0)
                      }
                      trackColor={{false: colors.border, true: colors.accent}}
                      thumbColor={colors.textPrimary}
                      accessibilityLabel="Garder la tonalité"
                    />
                  </View>
                  <SliderRow
                    label="Tonalité"
                    setting="pitch"
                    settings={settings}
                    format={value =>
                      value === 0
                        ? 'Normale'
                        : `${value > 0 ? '+' : '−'}${decimal(Math.abs(value))} demi-ton${Math.abs(value) >= 2 ? 's' : ''}`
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
                    label="Brillance de la réverb"
                    setting="tone"
                    settings={settings}
                    format={value => (value === 0 ? 'Sombre' : percent(value))}
                    disabled={settings.reverb === 0}
                    onChange={change}
                  />
                  <SliderRow
                    label="Étouffé"
                    setting="muffle"
                    settings={settings}
                    format={value => (value === 0 ? 'Non' : percent(value))}
                    onChange={change}
                  />
                  <SliderRow
                    label="Rotation 8D"
                    setting="rotation"
                    settings={settings}
                    format={value =>
                      value === 0 ? 'Aucune' : `${value} tours/min`
                    }
                    onChange={change}
                  />
                  <SliderRow
                    label="Fondu au début"
                    setting="fadeIn"
                    settings={settings}
                    format={seconds}
                    onChange={change}
                  />
                  <SliderRow
                    label="Fondu à la fin"
                    setting="fadeOut"
                    settings={settings}
                    format={seconds}
                    onChange={change}
                  />
                </View>
              )}
            </View>

            <View style={{gap: spacing.sm}}>
              <Button
                title={
                  preview.state === 'loading'
                    ? 'Préparation de l’écoute…'
                    : isListening && preview.state !== 'error'
                      ? 'Arrêter l’écoute'
                      : 'Écouter l’effet'
                }
                icon={
                  isListening && preview.state !== 'error' ? 'pause' : 'play'
                }
                loading={preview.state === 'loading'}
                variant="secondary"
                onPress={listen}
              />
              {preview.state === 'error' && (
                <AppText variant="caption" color="danger">
                  {preview.message}
                </AppText>
              )}
              <AppText variant="caption" color="tertiary">
                L’écoute joue un extrait avec tes réglages, en direct : à partir
                du début du passage s’il est découpé. Le résultat arrivera en
                mp3 à côté de l’original : suis l’avancement dans l’onglet
                Téléchargements.
              </AppText>
            </View>

            <View style={styles.actions}>
              <Button title="Annuler" variant="ghost" onPress={onClose} />
              <Button
                title="Créer"
                icon="equalizer"
                disabled={isTooLong}
                onPress={() => onStart(settings)}
              />
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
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
  advanced: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  switchRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
});
