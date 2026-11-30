import React, { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Keyboard, KeyboardAvoidingView, LayoutAnimation, Platform, type KeyboardEvent } from 'react-native';

// A software keyboard is at least this tall; with a hardware keyboard iOS
// still sends keyboard events, for the small shortcut bar only.
const SOFT_KEYBOARD_MIN_HEIGHT = 100;

/** True while an on-screen keyboard is actually showing. */
export function useSoftKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  const visibleRef = useRef(false);
  useEffect(() => {
    const set = (next: boolean, e?: KeyboardEvent) => {
      // KeyboardAvoidingView only animates while it is enabled, and it hears
      // the show event before we enable it. So animate the switch ourselves,
      // with the keyboard's own timing, the way it would have.
      if (next && !visibleRef.current && e && Platform.OS === 'ios' && e.duration > 0) {
        LayoutAnimation.configureNext({
          duration: Math.max(e.duration, 10),
          update: { duration: Math.max(e.duration, 10), type: LayoutAnimation.Types[e.easing] ?? 'keyboard' },
        });
      }
      visibleRef.current = next;
      setVisible(next);
    };
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) =>
      set((e.endCoordinates?.height ?? 0) >= SOFT_KEYBOARD_MIN_HEIGHT, e),
    );
    const hide = Keyboard.addListener(hideEvent, () => set(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

// KeyboardAvoidingView that only reserves space for a real on-screen
// keyboard. With a hardware keyboard it used to keep a keyboard-sized gap,
// which cut off content and button glows at the bottom of the screen.
export function KeyboardAvoider(props: ComponentProps<typeof KeyboardAvoidingView>) {
  const visible = useSoftKeyboardVisible();
  return <KeyboardAvoidingView {...props} enabled={visible && props.enabled !== false} />;
}
