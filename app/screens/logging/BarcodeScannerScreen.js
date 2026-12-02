import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { KeyboardAvoider } from '../../components/KeyboardAvoider';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Feather from '@expo/vector-icons/Feather';
import { Icon } from '../../components/Icon';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from '@react-navigation/native';
import { FONTS } from '../../theme/fonts';
import { useTheme } from '../../context/ThemeContext';
import { lookupOffBarcode } from '../../lib/offLookup';
import { SpringPressable } from '../../components/SpringPressable';
import { GradientPressable } from '../../components/GradientPressable';

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'];

// Shared between camera mode (floating over the live preview) and manual
// mode (sitting in normal document flow) so the loading/not-found/error
// copy and actions stay identical regardless of which mode triggered them.
function LookupResultCard({ colors, styles, state, onRescan, onSearch }) {
  if (state === 'loading') {
    return (
      <View style={styles.resultCard}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.resultText}>Looking it up…</Text>
      </View>
    );
  }
  if (state === 'notFound') {
    return (
      <View style={styles.resultCard}>
        <Feather name="alert-circle" size={22} color={colors.premium} />
        <Text style={styles.resultText}>That barcode isn't in Open Food Facts' database.</Text>
        <View style={styles.resultActions}>
          <SpringPressable onPress={onRescan} style={styles.resultBtn}>
            <Text style={styles.resultBtnText}>Try again</Text>
          </SpringPressable>
          <GradientPressable onPress={onSearch} style={styles.resultBtn}>
            <Text style={[styles.resultBtnText, { color: colors.onGradient }]}>Search instead</Text>
          </GradientPressable>
        </View>
      </View>
    );
  }
  if (state === 'error') {
    return (
      <View style={styles.resultCard}>
        <Feather name="wifi-off" size={22} color={colors.inkMuted} />
        <Text style={styles.resultText}>Couldn't look that up. Check your connection.</Text>
        <View style={styles.resultActions}>
          <GradientPressable onPress={onRescan} style={styles.resultBtn}>
            <Text style={[styles.resultBtnText, { color: colors.onGradient }]}>Try again</Text>
          </GradientPressable>
        </View>
      </View>
    );
  }
  return null;
}

export function BarcodeScannerScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [permission, requestPermission] = useCameraPermissions();

  const [manualMode, setManualMode] = useState(false);
  const [manualCode, setManualCode] = useState('');
  // 'idle' | 'loading' | 'notFound' | 'error'
  const [lookupState, setLookupState] = useState('idle');
  const hasScannedRef = useRef(false);

  // Reset the scan lock and any stale result state whenever this screen
  // regains focus (e.g. coming back from FoodDetail to scan another item),
  // not just on mount — the screen instance stays alive underneath the
  // stack while FoodDetail is pushed on top of it.
  useFocusEffect(
    useCallback(() => {
      hasScannedRef.current = false;
      setLookupState('idle');
      setManualMode(false);
      setManualCode('');
    }, []),
  );

  const handleLookup = async (code) => {
    setLookupState('loading');
    const result = await lookupOffBarcode(code);
    if (result.food) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      navigation.navigate('FoodDetail', { food: result.food });
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setLookupState(result.notFound ? 'notFound' : 'error');
  };

  const onBarcodeScanned = ({ data }) => {
    if (hasScannedRef.current) return;
    hasScannedRef.current = true;
    Haptics.selectionAsync();
    handleLookup(data);
  };

  const rescan = () => {
    hasScannedRef.current = false;
    setLookupState('idle');
  };

  const submitManual = () => {
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    hasScannedRef.current = true;
    handleLookup(trimmed);
  };

  const goToSearch = () => navigation.navigate('FoodSearch');

  if (!permission) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionScreen}>
        <SpringPressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.closeBtn}
          accessibilityLabel="Close"
        >
          <Feather name="x" size={24} color={colors.ink} />
        </SpringPressable>
        <View style={styles.permissionBody}>
          <View style={styles.permissionIcon}>
            <Feather name="camera" size={28} color={colors.success} />
          </View>
          {permission.canAskAgain ? (
            <>
              <Text style={styles.permissionTitle}>Camera access needed</Text>
              <Text style={styles.permissionText}>Shelf needs camera access to scan a product's barcode.</Text>
              <GradientPressable onPress={requestPermission} style={styles.permissionBtn}>
                <Text style={[styles.permissionBtnText, { color: colors.onGradient }]}>Grant access</Text>
              </GradientPressable>
            </>
          ) : (
            <>
              <Text style={styles.permissionTitle}>Camera access is off</Text>
              <Text style={styles.permissionText}>Enable camera access in Settings to scan barcodes.</Text>
              <GradientPressable onPress={() => Linking.openSettings()} style={styles.permissionBtn}>
                <Text style={[styles.permissionBtnText, { color: colors.onGradient }]}>Open Settings</Text>
              </GradientPressable>
            </>
          )}
          <SpringPressable onPress={goToSearch} style={{ marginTop: 16 }}>
            <Text style={styles.searchInsteadText}>Search for it instead</Text>
          </SpringPressable>
        </View>
      </SafeAreaView>
    );
  }

  // Manual entry is a fully separate, normally-themed screen — not the
  // camera layout with the camera swapped out. Nothing here needs a black
  // background or an absolutely-positioned overlay, and it needs real
  // keyboard-avoiding behavior for the text input, matching every other
  // input screen in the app.
  if (manualMode) {
    return (
      <SafeAreaView style={styles.manualScreen}>
        <KeyboardAvoider behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.manualScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.manualHeader}>
              <SpringPressable onPress={() => navigation.goBack()} hitSlop={12} accessibilityLabel="Close">
                <Feather name="x" size={24} color={colors.ink} />
              </SpringPressable>
              <Text style={styles.manualHeaderTitle}>Enter barcode</Text>
            </View>

            {lookupState === 'idle' ? (
              <>
                <View style={styles.manualIconBadge}>
                  <Icon name="barcode" size={28} color={colors.accentText} />
                </View>
                <Text style={styles.manualTitle}>Type the barcode number</Text>
                <Text style={styles.manualSubtitle}>Usually printed below the barcode lines on the package.</Text>
                <View style={styles.manualRow}>
                  <TextInput
                    style={styles.manualInput}
                    placeholder="e.g. 0123456789012"
                    placeholderTextColor={colors.inkMuted}
                    keyboardType="number-pad"
                    value={manualCode}
                    onChangeText={setManualCode}
                    accessibilityLabel="Barcode number"
                    autoFocus
                    onSubmitEditing={submitManual}
                    returnKeyType="done"
                  />
                  <GradientPressable
                    onPress={submitManual}
                    borderRadius={14}
                    style={styles.manualSubmit}
                    accessibilityLabel="Look up barcode"
                  >
                    <Feather name="arrow-right" size={18} color={colors.onGradient} />
                  </GradientPressable>
                </View>
                <SpringPressable onPress={() => setManualMode(false)} style={{ marginTop: 20, alignSelf: 'center' }}>
                  <Text style={styles.manualToggleLink}>Use camera instead</Text>
                </SpringPressable>
              </>
            ) : (
              <LookupResultCard
                colors={colors}
                styles={styles}
                state={lookupState}
                onRescan={rescan}
                onSearch={goToSearch}
              />
            )}
          </ScrollView>
        </KeyboardAvoider>
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.cameraBg }}>
      {lookupState === 'idle' && (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
          onBarcodeScanned={onBarcodeScanned}
        />
      )}

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <SpringPressable
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.closeBtnOverlay}
          accessibilityLabel="Close"
        >
          <Feather name="x" size={24} color={colors.onCamera} />
        </SpringPressable>

        {lookupState === 'idle' && (
          <View style={styles.scanArea} pointerEvents="none">
            <View style={styles.scanFrame} />
            <Text style={styles.scanHint}>Point your camera at a barcode</Text>
          </View>
        )}

        <LookupResultCard colors={colors} styles={styles} state={lookupState} onRescan={rescan} onSearch={goToSearch} />

        {lookupState === 'idle' && (
          <SpringPressable onPress={() => setManualMode(true)} style={styles.manualToggleWrap}>
            <Text style={styles.manualToggle}>Enter barcode number manually</Text>
          </SpringPressable>
        )}
      </SafeAreaView>
    </View>
  );
}

function makeStyles(colors) {
  return StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
    overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'space-between' },
    closeBtn: {
      position: 'absolute',
      top: 16,
      left: 16,
      zIndex: 1,
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeBtnOverlay: {
      width: 40,
      height: 40,
      borderRadius: 20,
      margin: 16,
      backgroundColor: colors.cameraScrim,
      alignItems: 'center',
      justifyContent: 'center',
    },
    scanArea: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 60 },
    scanFrame: {
      width: 260,
      height: 150,
      borderRadius: 20,
      borderCurve: 'continuous',
      borderWidth: 3,
      borderColor: colors.primary,
    },
    scanHint: {
      marginTop: 20,
      fontFamily: FONTS.bodySemiBold,
      fontSize: 14,
      color: colors.onCamera,
      backgroundColor: colors.cameraScrim,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 999,
      overflow: 'hidden',
    },
    manualToggleWrap: { alignItems: 'center', paddingBottom: 24 },
    manualToggle: {
      fontFamily: FONTS.bodyBold,
      fontSize: 13,
      color: colors.onCamera,
      backgroundColor: colors.cameraScrim,
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: 999,
      overflow: 'hidden',
    },

    // Manual-entry screen — normal themed layout, not the camera overlay.
    manualScreen: { flex: 1, backgroundColor: colors.bg },
    manualScroll: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 40 },
    manualHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 16, paddingBottom: 8 },
    manualHeaderTitle: { fontFamily: FONTS.displaySemiBold, fontSize: 19, color: colors.ink },
    manualIconBadge: {
      width: 56,
      height: 56,
      borderRadius: 18,
      borderCurve: 'continuous',
      backgroundColor: `${colors.success}22`,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 24,
      alignSelf: 'center',
    },
    manualTitle: {
      fontFamily: FONTS.displaySemiBold,
      fontSize: 18,
      color: colors.ink,
      textAlign: 'center',
      marginTop: 16,
    },
    manualSubtitle: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 13.5,
      color: colors.inkMuted,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 19,
      paddingHorizontal: 12,
    },
    manualToggleLink: { fontFamily: FONTS.bodySemiBold, fontSize: 13.5, color: colors.ink },

    manualRow: { flexDirection: 'row', gap: 8, marginTop: 28 },
    manualInput: {
      flex: 1,
      fontFamily: FONTS.bodyRegular,
      fontSize: 16,
      color: colors.ink,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 14,
      borderCurve: 'continuous',
      paddingHorizontal: 16,
      minHeight: 48,
    },
    manualSubmit: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },

    resultCard: {
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.bg,
      borderRadius: 18,
      borderCurve: 'continuous',
      padding: 22,
      margin: 16,
      marginTop: 24,
    },
    resultText: { fontFamily: FONTS.bodySemiBold, fontSize: 14, color: colors.ink, textAlign: 'center' },
    resultActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
    resultBtn: {
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 999,
      borderCurve: 'continuous',
      paddingHorizontal: 16,
      backgroundColor: colors.surfaceAlt,
      overflow: 'hidden',
    },
    resultBtnText: { fontFamily: FONTS.bodyBold, fontSize: 13, color: colors.ink },
    permissionScreen: { flex: 1, backgroundColor: colors.bg },
    permissionBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
    permissionIcon: {
      width: 56,
      height: 56,
      borderRadius: 18,
      borderCurve: 'continuous',
      backgroundColor: `${colors.success}22`,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    permissionTitle: { fontFamily: FONTS.displaySemiBold, fontSize: 19, color: colors.ink, textAlign: 'center' },
    permissionText: {
      fontFamily: FONTS.bodyRegular,
      fontSize: 14,
      color: colors.inkMuted,
      textAlign: 'center',
      marginTop: 8,
      lineHeight: 20,
    },
    permissionBtn: {
      marginTop: 20,
      borderRadius: 999,
      paddingVertical: 13,
      paddingHorizontal: 28,
    },
    permissionBtnText: { fontFamily: FONTS.bodyBold, fontSize: 14.5 },
    searchInsteadText: { fontFamily: FONTS.bodySemiBold, fontSize: 13, color: colors.ink },
  });
}
