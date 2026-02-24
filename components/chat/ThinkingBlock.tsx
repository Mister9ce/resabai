/**
 * ThinkingBlock — renders <think>...</think> tokens from reasoning models
 * (DeepSeek-R1, Qwen-QwQ, MedGemma-27b, etc.) as a collapsible
 * "Reasoning" panel, keeping the main response clean.
 *
 * Handles patterns:
 *   <think>...</think>
 *   <thinking>...</thinking>
 *   <parameter name="CodeContent">|im_start|>think\n...<|im_end|>
 */
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { BrainCircuit, ChevronDown, ChevronUp } from 'lucide-react-native';
import { Colors, FontFamily as F, Radius } from '../../lib/theme';

/* ── Parser ──────────────────────────────────────────────────────────────── */
export interface ParsedMessage {
    thinking: string[];   // extracted thought blocks (may be multiple)
    content: string;      // the clean content without thought tokens
}

const THINK_PATTERNS = [
    /<think>([\s\S]*?)<\/think>/gi,
    /<thinking>([\s\S]*?)<\/thinking>/gi,
    // For streaming: partial open tag (not yet closed)
    /<parameter name="CodeContent">|im_start\|>think([\s\S]*?)(?:<\|im_end\|>|$)/gi,
];

// Partial open tag (still streaming - no closing tag yet)
const PARTIAL_THINK = /^<think>|^<thinking>/i;

export function parseThinkingBlocks(text: string): ParsedMessage {
    const thinking: string[] = [];
    let content = text;

    for (const re of THINK_PATTERNS) {
        content = content.replace(re, (_, inner) => {
            const trimmed = inner.trim();
            if (trimmed) thinking.push(trimmed);
            return '';
        });
    }

    return { thinking, content: content.trim() };
}

/** Returns true if text opens a think block that hasn't closed yet */
export function hasPartialThinking(text: string): boolean {
    // Has opening tag but corresponding closing tag is missing
    const hasOpen = /<think>|<thinking>/i.test(text);
    const hasClose = /<\/think>|<\/thinking>/i.test(text);
    return hasOpen && !hasClose;
}

/* ── Single Thinking Panel ───────────────────────────────────────────────── */
interface ThinkingBlockProps {
    text: string;
    isStreaming?: boolean;
    defaultExpanded?: boolean;
}

export function ThinkingBlock({ text, isStreaming = false, defaultExpanded = false }: ThinkingBlockProps) {
    const [expanded, setExpanded] = useState(defaultExpanded || isStreaming);
    const previewText = text.slice(0, 80) + (text.length > 80 ? '…' : '');

    return (
        <TouchableOpacity onPress={() => setExpanded(e => !e)} activeOpacity={0.85}>
            <View style={s.container}>
                <View style={s.header}>
                    <View style={s.iconRow}>
                        <BrainCircuit size={13} color={Colors.fgMuted} />
                        <Text style={s.label}>
                            {isStreaming ? 'Thinking…' : 'Reasoning'}
                        </Text>
                        {isStreaming && (
                            <View style={s.pulse} />
                        )}
                    </View>
                    {expanded
                        ? <ChevronUp size={13} color={Colors.fgLight} />
                        : <ChevronDown size={13} color={Colors.fgLight} />
                    }
                </View>
                {expanded ? (
                    <Text style={s.bodyText}>{text}</Text>
                ) : (
                    <Text style={s.preview} numberOfLines={1}>{previewText}</Text>
                )}
            </View>
        </TouchableOpacity>
    );
}

/* ── Full message renderer (thinking + content) ─────────────────────────── */
interface MessageRendererProps {
    text: string;
    textStyle?: any;
    isStreaming?: boolean;
}

export function MessageWithThinking({ text, textStyle, isStreaming }: MessageRendererProps) {
    const partialThink = isStreaming && hasPartialThinking(text);
    const { thinking, content } = parseThinkingBlocks(text);

    // Extract partial thinking text for streaming display
    let partialText = '';
    let remainingText = text;
    if (partialThink) {
        const match = text.match(/<think(?:ing)?>([\s\S]*)/i);
        if (match) {
            partialText = match[1].trim();
            remainingText = text.replace(/<think(?:ing)?>([\s\S]*)$/i, '').trim();
        }
    }

    return (
        <View style={{ gap: 6 }}>
            {/* Completed thinking blocks */}
            {thinking.map((t, i) => (
                <ThinkingBlock key={i} text={t} isStreaming={false} />
            ))}
            {/* Partial thinking block (still streaming) */}
            {partialThink && partialText.length > 0 && (
                <ThinkingBlock text={partialText} isStreaming defaultExpanded />
            )}
            {/* Non-thinking preamble (before think tag) */}
            {isStreaming && remainingText.length > 0 && (
                <Text style={textStyle}>{remainingText}</Text>
            )}
            {/* Clean content (after think blocks removed) */}
            {!isStreaming && content.length > 0 && (
                <Text style={textStyle}>{content}</Text>
            )}
        </View>
    );
}

/* ── Styles ─────────────────────────────────────────────────────────────── */
const s = StyleSheet.create({
    container: {
        backgroundColor: '#F8F6FF',
        borderRadius: Radius.md,
        borderWidth: 1,
        borderColor: '#DDD6FE',
        padding: 10,
        gap: 6,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    iconRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    label: {
        fontSize: 11,
        fontFamily: F.bold,
        color: Colors.fgMuted,
        letterSpacing: 0.3,
    },
    pulse: {
        width: 6, height: 6, borderRadius: 3,
        backgroundColor: '#7C3AED',
        opacity: 0.8,
    },
    bodyText: {
        fontSize: 12,
        fontFamily: F.regular,
        color: Colors.fgMuted,
        lineHeight: 18,
        fontStyle: 'italic',
    },
    preview: {
        fontSize: 11,
        fontFamily: F.regular,
        color: Colors.fgLight,
        fontStyle: 'italic',
    },
});
