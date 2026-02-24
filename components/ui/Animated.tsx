/**
 * Reusable animated components for microinteractions
 * - AnimatedPressable: scales down on press (Material-like ripple feel)
 * - AnimatedCard: card with shadow + scale animation
 */
import React, { useRef, ReactNode } from 'react';
import {
    Animated, Pressable, View, StyleSheet, ViewStyle, PressableProps,
} from 'react-native';
import { Colors, Shadow, Radius } from '../../lib/theme';

// ── Scale-on-press Pressable ──────────────────────────────────────────────────
interface APProps extends PressableProps {
    children: ReactNode;
    style?: ViewStyle | ViewStyle[];
    scaleDown?: number;
}

export function AnimatedPressable({
    children, style, scaleDown = 0.96, onPress, disabled, ...rest
}: APProps) {
    const scale = useRef(new Animated.Value(1)).current;

    const handleIn = () => {
        Animated.spring(scale, {
            toValue: scaleDown,
            useNativeDriver: true,
            speed: 50,
            bounciness: 4,
        }).start();
    };

    const handleOut = () => {
        Animated.spring(scale, {
            toValue: 1,
            useNativeDriver: true,
            speed: 30,
            bounciness: 6,
        }).start();
    };

    return (
        <Pressable
            onPress={onPress}
            onPressIn={handleIn}
            onPressOut={handleOut}
            disabled={disabled}
            {...rest}>
            <Animated.View style={[style as ViewStyle, { transform: [{ scale }] }]}>
                {children}
            </Animated.View>
        </Pressable>
    );
}

// ── Elevated Card ─────────────────────────────────────────────────────────────
interface CardProps {
    children: ReactNode;
    style?: ViewStyle | ViewStyle[];
    onPress?: () => void;
    pressable?: boolean;
}

export function ElevatedCard({ children, style, onPress, pressable = false }: CardProps) {
    if (pressable && onPress) {
        return (
            <AnimatedPressable onPress={onPress} style={[s.card, style as ViewStyle]}>
                {children}
            </AnimatedPressable>
        );
    }
    return <View style={[s.card, style as any]}>{children}</View>;
}

// ── Icon Button ───────────────────────────────────────────────────────────────
interface IconBtnProps {
    onPress: () => void;
    children: ReactNode;
    variant?: 'ghost' | 'filled' | 'outlined';
    size?: number;
    color?: string;
    disabled?: boolean;
    style?: ViewStyle;
}

export function IconButton({
    onPress, children, variant = 'ghost', size = 40, color, disabled, style,
}: IconBtnProps) {
    const bg = variant === 'filled'
        ? (color ?? Colors.primary)
        : variant === 'outlined'
            ? 'transparent'
            : 'transparent';

    const border = variant === 'outlined'
        ? { borderWidth: 1.5, borderColor: color ?? Colors.border }
        : {};

    return (
        <AnimatedPressable
            onPress={onPress}
            disabled={disabled}
            scaleDown={0.9}
            style={[
                {
                    width: size, height: size,
                    borderRadius: size / 2,
                    backgroundColor: bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                } as ViewStyle,
                border as ViewStyle,
                ...(style ? [style] : []),
            ]}>
            {children}
        </AnimatedPressable>
    );
}

// ── Pill Button ───────────────────────────────────────────────────────────────
interface PillBtnProps {
    onPress: () => void;
    children: ReactNode;
    color?: string;
    textColor?: string;
    disabled?: boolean;
    style?: ViewStyle;
    outlined?: boolean;
}

export function PillButton({
    onPress, children, color = Colors.primary, textColor = '#fff',
    disabled, style, outlined = false,
}: PillBtnProps) {
    return (
        <AnimatedPressable
            onPress={onPress}
            disabled={disabled}
            scaleDown={0.97}
            style={[
                s.pill,
                outlined
                    ? { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: color }
                    : { backgroundColor: color, ...Shadow.green },
                disabled ? { opacity: 0.5 } : {},
                style as any,
            ]}>
            {children}
        </AnimatedPressable>
    );
}

const s = StyleSheet.create({
    card: {
        backgroundColor: Colors.surfaceElevated,
        borderRadius: Radius.lg,
        borderWidth: 1,
        borderColor: Colors.border,
        ...Shadow.sm,
    },
    pill: {
        borderRadius: Radius.full,
        paddingHorizontal: 20,
        paddingVertical: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
