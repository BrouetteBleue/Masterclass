// A text of the settings (terms of use, privacy policy), full screen.
import React from 'react';
import {Modal, ScrollView, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import AppText from '@/components/ui/AppText';
import IconButton from '@/components/ui/IconButton';
import {colors, spacing} from '@/theme';
import {LegalDocument} from '@/utils/legal';

type LegalDocumentViewProps = {
  document: LegalDocument | null; // null: closed
  onClose: () => void;
};

export default function LegalDocumentView({
  document,
  onClose,
}: LegalDocumentViewProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={document !== null}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View style={[styles.screen, {paddingTop: insets.top}]}>
        <View style={styles.header}>
          <AppText variant="headline" numberOfLines={1} style={{flex: 1}}>
            {document?.title}
          </AppText>
          <IconButton icon="close" label="Fermer" onPress={onClose} />
        </View>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {paddingBottom: insets.bottom + spacing.xl},
          ]}>
          <AppText variant="caption" color="tertiary">
            Dernière mise à jour : {document?.updated}
          </AppText>
          {document?.sections.map(section => (
            <View key={section.title} style={{gap: spacing.sm}}>
              <AppText variant="bodyStrong">{section.title}</AppText>
              {section.paragraphs.map(paragraph => (
                <AppText key={paragraph} color="secondary">
                  {paragraph}
                </AppText>
              ))}
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xl,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  content: {padding: spacing.xl, gap: spacing.xl},
});
