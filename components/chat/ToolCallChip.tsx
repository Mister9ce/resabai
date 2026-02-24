/**
 * ToolCallChip — renders tool call visual indicators in AI messages.
 *
 * Streaming state:  small compact chip with pulsing dot (no expand)
 * Committed state:  full tappable chip with icon, label, params (expandable)
 */
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import {
    Calendar, Search, FileText, User, BookOpen,
    Clock, ChevronDown, ChevronUp, CheckCircle2,
} from 'lucide-react-native';
import { Colors, FontFamily as F, Radius } from '../../lib/theme';
import { MessageWithThinking } from './ThinkingBlock';

// ── Tool metadata ─────────────────────────────────────────────────────────────
const TOOL_ICONS: Record<string, any> = {
    get_current_date: Clock,
    add_schedule_item: Calendar,
    search_schedule: Search,
    query_medical_records: FileText,
    get_user_profile: User,
    search_knowledge_base: BookOpen,
};

const TOOL_LABELS: Record<string, string> = {
    get_current_date: 'Checking time',
    add_schedule_item: 'Adding to schedule',
    search_schedule: 'Searching schedule',
    query_medical_records: 'Querying records',
    get_user_profile: 'Loading profile',
    search_knowledge_base: 'Searching documents',
};

// ── Block parser ──────────────────────────────────────────────────────────────
export interface ToolCallBlock {
    tool: string;
    params: Record<string, any>;
    rawBlock: string;
}

export function parseToolCallBlocks(text: string): ToolCallBlock[] {
    const blocks: ToolCallBlock[] = [];
    const re = /```tool_call\s*([\s\S]*?)```/g;
    let match;
    while ((match = re.exec(text)) !== null) {
        try {
            const parsed = JSON.parse(match[1].trim());
            if (parsed.tool) blocks.push({ tool: parsed.tool, params: parsed.params ?? {}, rawBlock: match[0] });
        } catch { /* skip malformed */ }
    }
    return blocks;
}

export function stripToolCallBlocks(text: string): string {
    return text.replace(/```tool_call[\s\S]*?```/g, '').trim();
}

// ── Pulsing dot for streaming state ──────────────────────────────────────────
function PulsingDot() {
    const opacity = useRef(new Animated.Value(1)).current;
    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.25, duration: 600, useNativeDriver: true }),
                Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: true }),
            ])
        ).start();
    }, []);
    return <Animated.View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.primary, opacity }} />;
}

// ── Small chip (streaming state) ──────────────────────────────────────────────
interface SmallChipProps {
    tool?: string;    // undefined = pending/unknown
    pending?: boolean; // true while still generating
}

export function SmallToolChip({ tool, pending = false }: SmallChipProps) {
    const Icon = tool ? (TOOL_ICONS[tool] ?? Clock) : Clock;
    const label = tool ? (TOOL_LABELS[tool] ?? tool.replace(/_/g, ' ')) : 'Calling tool';

    return (
        <View style={s.smallChip}>
            <Icon size={11} color={Colors.primary} />
            <Text style={s.smallChipLabel}>{label}</Text>
            {pending ? <PulsingDot /> : <CheckCircle2 size={11} color={Colors.primary} />}
        </View>
    );
}

// ── Full chip (committed state) ───────────────────────────────────────────────
interface FullChipProps { block: ToolCallBlock }

export function ToolCallChip({ block }: FullChipProps) {
    const [expanded, setExpanded] = useState(false);
    const Icon = TOOL_ICONS[block.tool] ?? Clock;
    const label = (TOOL_LABELS[block.tool] ?? block.tool.replace(/_/g, ' '))
        .replace('Adding', 'Added').replace('Searching', 'Searched')
        .replace('Querying', 'Queried').replace('Loading', 'Loaded')
        .replace('Checking', 'Checked').replace('Calling', 'Called');

    const paramSummary = Object.entries(block.params).slice(0, 2)
        .map(([k, v]) => `${k}: ${v}`).join(' · ');

    return (
        <TouchableOpacity onPress={() => setExpanded(e => !e)} activeOpacity={0.8}>
            <View style={s.chip}>
                <View style={s.iconWrap}><Icon size={13} color={Colors.primary} /></View>
                <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                        <CheckCircle2 size={11} color={Colors.primary} />
                        <Text style={s.chipLabel}>{label}</Text>
                    </View>
                    {paramSummary ? <Text style={s.chipSub} numberOfLines={1}>{paramSummary}</Text> : null}
                </View>
                {expanded ? <ChevronUp size={13} color={Colors.fgLight} /> : <ChevronDown size={13} color={Colors.fgLight} />}
            </View>
            {expanded && (
                <View style={s.expandedBody}>
                    <Text style={s.expandedTitle}>{block.tool}</Text>
                    {Object.entries(block.params).map(([k, v]) => (
                        <Text key={k} style={s.expandedRow}>
                            <Text style={s.expandedKey}>{k}:</Text> {String(v)}
                        </Text>
                    ))}
                </View>
            )}
        </TouchableOpacity>
    );
}

// ── Main renderer ─────────────────────────────────────────────────────────────
interface RendererProps {
    text: string;
    textStyle?: any;
    isStreaming?: boolean;
}

export function MessageWithToolCalls({ text, textStyle, isStreaming }: RendererProps) {
    if (isStreaming) {
        const completeBlocks = parseToolCallBlocks(text);
        const hasPartialBlock = completeBlocks.length === 0 && /```tool_call/.test(text);
        let displayText = text.replace(/```tool_call[\s\S]*?```/g, '');
        if (hasPartialBlock) displayText = text.replace(/```tool_call[\s\S]*/g, '');
        displayText = displayText.trim();

        return (
            <View style={{ gap: 6 }}>
                {completeBlocks.map((b, i) => <SmallToolChip key={i} tool={b.tool} pending={false} />)}
                {hasPartialBlock && <SmallToolChip pending />}
                {displayText.length > 0 && (
                    <MessageWithThinking text={displayText} textStyle={textStyle} isStreaming />
                )}
            </View>
        );
    }

    // Committed message: full chips + thinking panel + clean text
    const blocks = parseToolCallBlocks(text);
    const textAfterToolCalls = stripToolCallBlocks(text);

    return (
        <View style={{ gap: 6 }}>
            {blocks.map((b, i) => <ToolCallChip key={i} block={b} />)}
            {textAfterToolCalls.length > 0 && (
                <MessageWithThinking text={textAfterToolCalls} textStyle={textStyle} />
            )}
        </View>
    );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
    // Small streaming chip
    smallChip: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        alignSelf: 'flex-start',
        backgroundColor: Colors.primaryLight,
        borderRadius: Radius.full,
        paddingVertical: 5, paddingHorizontal: 10,
        borderWidth: 1, borderColor: Colors.primaryMid,
    },
    smallChipLabel: {
        fontSize: 11, fontFamily: F.medium, color: Colors.primaryDeep,
    },
    // Full committed chip
    chip: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        alignSelf: 'flex-start',
        backgroundColor: Colors.primaryLight,
        borderRadius: Radius.md, padding: 9,
        borderWidth: 1, borderColor: Colors.primaryMid,
    },
    iconWrap: {
        width: 26, height: 26, borderRadius: 13,
        backgroundColor: Colors.bg,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: Colors.primaryMid,
    },
    chipLabel: { fontSize: 12, fontFamily: F.bold, color: Colors.primaryDeep },
    chipSub: { fontSize: 11, fontFamily: F.regular, color: Colors.fgMuted, marginTop: 1 },
    expandedBody: {
        alignSelf: 'flex-start',
        backgroundColor: Colors.bg, borderRadius: Radius.sm, padding: 10,
        borderWidth: 1, borderColor: Colors.border, minWidth: 180,
    },
    expandedTitle: { fontSize: 11, fontFamily: F.bold, color: Colors.fgMuted, marginBottom: 6 },
    expandedRow: { fontSize: 12, fontFamily: F.regular, color: Colors.fg, marginBottom: 2 },
    expandedKey: { fontFamily: F.bold, color: Colors.fgMuted },
});
