import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { BottomSheet, Button, Icon, IconButton, Text } from '@/ui';

function deviceLocale(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || 'en-US';
  } catch {
    return 'en-US';
  }
}

/**
 * Speech to text on the phone (Android's recognizer; on-device when the phone supports it, so
 * the audio itself never reaches our servers). The transcript is what the AI then tidies or
 * turns into a lesson.
 */
export function DictationSheet({
  visible,
  onClose,
  onDone,
  title = 'Say it in your own words',
  hint = 'Talk naturally. Pauses and "umm"s are fine.',
  doneLabel = 'Use this',
}: {
  visible: boolean;
  onClose: () => void;
  onDone: (transcript: string) => void;
  title?: string;
  hint?: string;
  doneLabel?: string;
}) {
  const { colors } = useTheme();
  const [listening, setListening] = useState(false);
  const [committed, setCommitted] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.25 * pulse.get() }], opacity: 0.35 * (1 - pulse.get()) + 0.15 }));

  useEffect(() => {
    if (listening && !reduce) pulse.set(withRepeat(withTiming(1, { duration: 1100 }), -1, false));
    else pulse.set(0);
  }, [listening, reduce, pulse]);

  useSpeechRecognitionEvent('start', () => setListening(true));
  useSpeechRecognitionEvent('end', () => {
    setListening(false);
    setInterim('');
  });
  useSpeechRecognitionEvent('result', (e) => {
    const text = e.results[0]?.transcript ?? '';
    if (e.isFinal) {
      setCommitted((c) => `${c} ${text}`.trim());
      setInterim('');
    } else setInterim(text);
  });
  useSpeechRecognitionEvent('error', (e) => {
    setListening(false);
    if (e.error === 'not-allowed') setError('Microphone access is off. Allow it in your phone settings to dictate.');
    else if (e.error !== 'no-speech' && e.error !== 'aborted') setError('I could not hear that clearly. Try again somewhere quieter.');
  });

  const start = async () => {
    setError(null);
    try {
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) {
        setError('Microphone access is off. Allow it in your phone settings to dictate.');
        return;
      }
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
        setError('Speech recognition is not available on this phone.');
        return;
      }
      haptics.tap();
      ExpoSpeechRecognitionModule.start({
        lang: deviceLocale(),
        interimResults: true,
        continuous: true,
        addsPunctuation: true,
        requiresOnDeviceRecognition: ExpoSpeechRecognitionModule.supportsOnDeviceRecognition(),
      });
    } catch {
      setError('Speech recognition is not available on this phone.');
    }
  };

  const stop = () => {
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      // Already stopped.
    }
  };

  const close = () => {
    stop();
    setCommitted('');
    setInterim('');
    setError(null);
    onClose();
  };

  const transcript = `${committed} ${interim}`.trim();

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title={title}
      subtitle={hint}
      footer={
        <Button
          label={doneLabel}
          icon="check"
          fullWidth
          disabled={!committed.trim() || listening}
          onPress={() => {
            const text = committed.trim();
            close();
            onDone(text);
          }}
        />
      }>
      <View style={{ alignItems: 'center', gap: 16, paddingVertical: 8 }}>
        <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: colors.primary }, ring]} />
          <IconButton
            icon={listening ? 'stop' : 'microphone'}
            label={listening ? 'Stop listening' : 'Start listening'}
            size={72}
            variant="filled"
            onPress={listening ? stop : start}
          />
        </View>
        <Text variant="caption" tone="muted">
          {listening ? 'Listening… tap to stop' : committed ? 'Tap the mic to add more' : 'Tap the mic and start talking'}
        </Text>
        <View style={{ alignSelf: 'stretch', minHeight: 96, padding: 12, borderRadius: 16, backgroundColor: colors.surfaceSunken }}>
          {transcript ? (
            <Text variant="body">
              {committed}
              {interim ? <Text tone="muted">{` ${interim}`}</Text> : null}
            </Text>
          ) : (
            <Text variant="body" tone="subtle">
              Your words appear here.
            </Text>
          )}
        </View>
        {error ? (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name="information-outline" size={18} color={colors.danger} />
            <Text variant="caption" style={{ color: colors.danger, flex: 1 }}>
              {error}
            </Text>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

