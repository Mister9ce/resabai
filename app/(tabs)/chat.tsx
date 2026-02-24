import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Colors, FontFamily as F } from '../../lib/theme';
import {
    View, Text, TextInput, TouchableOpacity, FlatList, KeyboardAvoidingView,
    Platform, ActivityIndicator, Alert, Image, ScrollView, Modal,
    StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ChevronLeft, Lock, Trash2, Download, Search, BellOff,
    MessageSquarePlus, X, ArrowUp, ImagePlus, Mic, MoreVertical,
    CheckCheck, MessageSquare, Pencil,
} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system/legacy';

import { useConversationStore } from '../../lib/state/ConversationStore';
import { useSettingsStore } from '../../lib/state/SettingsStore';
import { useLlamaEngine } from '../../lib/engine/LlamaEngine';
import { buildRagContext, trimHistory } from '../../lib/rag/RagInjector';
import { runAgentLoop, buildToolsPrompt } from '../../lib/agent/AgentLoop';
import { MessageWithToolCalls } from '../../components/chat/ToolCallChip';

// ─── Colors (from design system) ─────────────────────────────────────────────
const C = {
    bg: Colors.surface,
    card: Colors.bg,
    border: Colors.border,
    primary: Colors.primary,
    primaryFg: Colors.fg,
    muted: Colors.fgMuted,
    mutedBg: '#F0FBF0',
    fg: Colors.fg,
    aiMsg: Colors.bg,
    userMsg: Colors.fg,
    green: Colors.primary,
    red: '#EF4444',
    headerBg: Colors.bg,
    headerBorder: Colors.border,
    inputBg: Colors.surface,
};

// ─── Date pill label ─────────────────────────────────────────────────────────
const formatDateLabel = () =>
    new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

const formatTime = (ts: string) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
};

// ─── Typing Indicator ─────────────────────────────────────────────────────────
function TypingDots() {
    const [dot, setDot] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setDot(d => (d + 1) % 4), 400);
        return () => clearInterval(t);
    }, []);
    return (
        <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 4, padding: 12,
            backgroundColor: C.aiMsg, borderRadius: 18, borderTopLeftRadius: 4,
            alignSelf: 'flex-start', borderWidth: 1, borderColor: C.border, marginLeft: 8
        }}>
            {[0, 1, 2].map(i => (
                <View key={i} style={{
                    width: 7, height: 7, borderRadius: 3.5,
                    backgroundColor: dot === i ? C.primary : C.muted, opacity: dot === i ? 1 : 0.4
                }} />
            ))}
        </View>
    );
}

// ─── Message Bubble ───────────────────────────────────────────────────────────
function MessageBubble({ msg, isStreaming }: { msg: any, isStreaming?: boolean }) {
    const isUser = msg.role === 'user';
    return (
        <View style={{
            flexDirection: 'row', justifyContent: isUser ? 'flex-end' : 'flex-start',
            marginVertical: 3, paddingHorizontal: 12
        }}>
            {!isUser && (
                <View style={{
                    width: 28, height: 28, borderRadius: 14, backgroundColor: C.primary,
                    alignItems: 'center', justifyContent: 'center', marginRight: 8, marginTop: 4, flexShrink: 0
                }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>AI</Text>
                </View>
            )}
            <View style={{ maxWidth: '78%' }}>
                {msg.imageUri && (
                    <Image source={{ uri: msg.imageUri }}
                        style={{ width: 180, height: 180, borderRadius: 14, marginBottom: 4 }}
                        resizeMode="cover" />
                )}
                {msg.text ? (
                    <View style={{
                        backgroundColor: isUser ? C.userMsg : C.aiMsg,
                        borderRadius: 18,
                        borderTopRightRadius: isUser ? 4 : 18,
                        borderTopLeftRadius: isUser ? 18 : 4,
                        paddingHorizontal: 14, paddingVertical: 10,
                        borderWidth: isUser ? 0 : 1, borderColor: C.border,
                        shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
                    }}>
                        {isUser ? (
                            <Text style={{ color: '#fff', fontSize: 14.5, lineHeight: 22 }}>
                                {msg.text}{isStreaming ? '▌' : ''}
                            </Text>
                        ) : (
                            <MessageWithToolCalls
                                text={msg.text + (isStreaming ? '▌' : '')}
                                textStyle={{ color: C.fg, fontSize: 14.5, lineHeight: 22 }}
                                isStreaming={isStreaming}
                            />
                        )}
                    </View>
                ) : null}
                <View style={{
                    flexDirection: 'row', alignItems: 'center', gap: 4,
                    justifyContent: isUser ? 'flex-end' : 'flex-start', marginTop: 3, paddingHorizontal: 4
                }}>
                    <Text style={{ fontSize: 11, color: C.muted }}>
                        {msg.timestamp ? formatTime(msg.timestamp) : formatTime(new Date().toISOString())}
                    </Text>
                    {isUser && <CheckCheck size={12} color={C.green} />}
                </View>
            </View>
        </View>
    );
}

// ─── Conversations Drawer ─────────────────────────────────────────────────────
function ConversationDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
    const { conversations, createConversation, selectConversation, deleteConversation,
        renameConversation, activeConversationId } = useConversationStore();
    const [renameId, setRenameId] = useState<number | null>(null);
    const [renameText, setRenameText] = useState('');

    const startRename = (id: number, current: string) => {
        setRenameId(id); setRenameText(current);
    };

    const commitRename = async () => {
        if (renameId !== null && renameText.trim()) {
            await renameConversation(renameId, renameText.trim());
        }
        setRenameId(null);
    };

    return (
        <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen">
            <TouchableOpacity style={styles.drawerOverlay} activeOpacity={1} onPress={onClose} />
            <View style={styles.drawerContainer}>
                <View style={styles.drawerHeader}>
                    <Text style={styles.drawerTitle}>Conversations</Text>
                    <TouchableOpacity onPress={async () => {
                        const id = await createConversation(`Chat ${conversations.length + 1}`);
                        await selectConversation(id);
                        onClose();
                    }} style={styles.drawerNewBtn}>
                        <MessageSquarePlus size={18} color={C.primary} />
                        <Text style={{ color: C.primary, fontWeight: '600', marginLeft: 4 }}>New Chat</Text>
                    </TouchableOpacity>
                </View>
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 32 }}>
                    {conversations.map(conv => (
                        <TouchableOpacity key={conv.id}
                            onPress={async () => { await selectConversation(conv.id); onClose(); }}
                            style={[styles.drawerItem, activeConversationId === conv.id && styles.drawerItemActive]}>
                            <MessageSquare size={16} color={activeConversationId === conv.id ? C.primary : C.muted} style={{ marginRight: 10 }} />
                            {renameId === conv.id ? (
                                <TextInput value={renameText} onChangeText={setRenameText}
                                    onBlur={commitRename} onSubmitEditing={commitRename}
                                    autoFocus style={styles.drawerRenameInput} />
                            ) : (
                                <View style={{ flex: 1 }}>
                                    <Text style={{
                                        fontSize: 14, fontWeight: activeConversationId === conv.id ? '600' : '400',
                                        color: activeConversationId === conv.id ? C.primary : C.fg
                                    }} numberOfLines={1}>
                                        {conv.name}
                                    </Text>
                                    {conv.lastMessage ? (
                                        <Text numberOfLines={1} style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                                            {conv.lastMessage}
                                        </Text>
                                    ) : null}
                                </View>
                            )}
                            <TouchableOpacity onPress={() => startRename(conv.id, conv.name)} style={{ padding: 4 }}>
                                <Pencil size={14} color={C.muted} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => {
                                Alert.alert('Delete Chat', 'Delete this conversation?', [
                                    { text: 'Cancel', style: 'cancel' },
                                    { text: 'Delete', style: 'destructive', onPress: () => deleteConversation(conv.id) },
                                ]);
                            }} style={{ padding: 4, marginLeft: 2 }}>
                                <Trash2 size={14} color={C.red} />
                            </TouchableOpacity>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>
        </Modal>
    );
}

// ─── Main Chat Screen ─────────────────────────────────────────────────────────
export default function ChatScreen() {
    const { messages, streamingText, isStreaming, addMessage, initDB,
        setStreamingText, appendStreamingToken, commitStreamingMessage,
        activeConversationId, exportConversation } = useConversationStore();

    const { inferenceParams, getBuiltSystemPrompt, ragEnabled, agentEnabled } = useSettingsStore();
    const { completion, stopCompletion, isGenerating, model } = useLlamaEngine();

    const [inputText, setInputText] = useState('');
    const [imageUri, setImageUri] = useState<string | null>(null);
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [showDrawer, setShowDrawer] = useState(false);
    const [showMenu, setShowMenu] = useState(false);
    const listRef = useRef<FlatList>(null);
    const userScrolled = useRef(false);

    useEffect(() => { initDB(); }, []);

    const scrollToBottom = useCallback((force = false) => {
        if (!force && userScrolled.current) return; // don't hijack user scroll
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    }, []);

    // Auto-scroll on new complete messages (force=true), but not on every token
    useEffect(() => { userScrolled.current = false; scrollToBottom(true); }, [messages.length]);
    // During streaming: only scroll if user hasn't scrolled up
    useEffect(() => { scrollToBottom(false); }, [streamingText]);

    const displayMessages = showSearch && searchQuery
        ? messages.filter(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()))
        : messages;

    const pickImage = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.8,
        });
        if (!result.canceled && result.assets[0]) {
            setImageUri(result.assets[0].uri);
        }
    };

    const buildPrompt = async (userMessage: string) => {
        // Trim history to fit context budget; strip tool_call blocks from history to save space
        const trimmed = trimHistory(messages, 1200);
        const history = trimmed.map(m => {
            const role = m.role === 'user' ? 'User' : 'Assistant';
            // Strip tool call JSON blocks from history entries — they bloat the context
            const cleanText = m.text.replace(/```tool_call[\s\S]*?```/g, '[tool used]').trim();
            return `${role}: ${cleanText}`;
        }).join('\n');

        // RAG context (budget-limited by RagInjector)
        let ragContext = '';
        if (ragEnabled) {
            ragContext = await buildRagContext(userMessage);
        }

        // Tools prompt
        const toolsSection = agentEnabled ? buildToolsPrompt() : '';

        const systemPrompt = getBuiltSystemPrompt() + toolsSection;
        const modelName = (model?.name ?? '').toLowerCase();

        // Auto-detect prompt template from model name
        // Using wrong template = model generates its own conversation turns
        if (modelName.includes('gemma') || modelName.includes('medgemma')) {
            // Gemma / MedGemma: <start_of_turn>user format
            const gemmaHistory = trimmed.map(m =>
                `<start_of_turn>${m.role === 'user' ? 'user' : 'model'}\n${m.text.replace(/```tool_call[\s\S]*?```/g, '[tool used]')}<end_of_turn>`
            ).join('\n');
            return `<start_of_turn>user\n${systemPrompt}\n${gemmaHistory}${ragContext}\n<start_of_turn>user\n${userMessage}<end_of_turn>\n<start_of_turn>model\n`;
        }
        if (modelName.includes('llama-3') || modelName.includes('llama3')) {
            // Llama-3 format
            const ll3History = trimmed.map(m =>
                `<|start_header_id|>${m.role === 'user' ? 'user' : 'assistant'}<|end_header_id|>\n${m.text.replace(/```tool_call[\s\S]*?```/g, '[tool used]')}<|eot_id|>`
            ).join('\n');
            return `<|begin_of_text|><|start_header_id|>system<|end_header_id|>\n${systemPrompt}<|eot_id|>\n${ll3History}${ragContext}\n<|start_header_id|>user<|end_header_id|>\n${userMessage}<|eot_id|>\n<|start_header_id|>assistant<|end_header_id|>\n`;
        }

        // Default: Phi-3 / Zephyr / ChatML <|system|> format
        // RAG context injects between history and user message — most effective placement
        return `<|system|>\n${systemPrompt}\n</s>\n${history}${ragContext}\nUser: ${userMessage}\nAssistant:`;
    };

    const handleSend = async () => {
        const text = inputText.trim();
        if (!text && !imageUri) return;

        // Add user message to DB
        await addMessage({
            conversationId: activeConversationId!,
            role: 'user',
            text: text || '(image)',
            imageUri: imageUri ?? undefined,
        });

        setInputText('');
        setImageUri(null);
        scrollToBottom();

        // No model loaded — show helpful message
        if (!model) {
            await addMessage({
                conversationId: activeConversationId!,
                role: 'ai',
                text: '⚠️ No AI model loaded. Please go to Settings → Model Manager and import a GGUF model file to enable AI responses.',
            });
            return;
        }

        // Start streaming
        useConversationStore.setState({ isStreaming: true, streamingText: '' });
        scrollToBottom();

        try {
            const cParams = {
                temperature: inferenceParams.temperature,
                top_k: inferenceParams.top_k,
                top_p: inferenceParams.top_p,
                min_p: inferenceParams.min_p,
                max_tokens: inferenceParams.max_tokens,
                repeat_penalty: inferenceParams.repeat_penalty,
                seed: inferenceParams.seed,
                imageUris: imageUri ? [imageUri] : undefined,
            };

            const doCompletion = (prompt: string) =>
                completion(prompt, cParams, (token) => {
                    appendStreamingToken(token);
                    scrollToBottom();
                });

            if (agentEnabled) {
                // Agent mode: pre-build prompt, then parse tool calls from response
                const builtPrompt = await buildPrompt(text);
                const finalText = await runAgentLoop(
                    () => builtPrompt,
                    doCompletion,
                    // No onBetweenRounds clear — keep streamingText accumulating so tokens stay visible
                );
                // Store full text including tool_call blocks so chips persist in history
                useConversationStore.setState({ streamingText: finalText });
                await commitStreamingMessage();
            } else {
                const prompt = await buildPrompt(text);
                await doCompletion(prompt);
                await commitStreamingMessage();
            }
        } catch (e: any) {
            useConversationStore.setState({ isStreaming: false, streamingText: '' });
            await addMessage({
                conversationId: activeConversationId!,
                role: 'ai',
                text: `❌ Inference error: ${e?.message || e}`,
            });
        }
        scrollToBottom();
    };

    const handleClearChat = () => {
        Alert.alert('Clear Chat', 'Clear all messages in this conversation?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Clear', style: 'destructive', onPress: () => useConversationStore.setState({ messages: [] }) },
        ]);
    };

    const handleExport = async () => {
        const content = exportConversation();
        const path = `${FileSystem.documentDirectory}resabai-chat.txt`;
        await FileSystem.writeAsStringAsync(path, content);
        Alert.alert('Exported', `Chat saved to: ${path}`);
    };

    const renderMessage = useCallback(({ item }: { item: any }) => (
        <MessageBubble msg={item} />
    ), []);

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
            {/* ── Header ── */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => setShowDrawer(true)} style={styles.headerBtn}>
                    <ChevronLeft size={22} color={C.muted} />
                </TouchableOpacity>

                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ position: 'relative' }}>
                        <Image
                            source={require('../../assets/images/doctor-avatar.jpg')}
                            style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: C.border }}
                            resizeMode="cover" />
                        <View style={{
                            position: 'absolute', bottom: 0, right: 0, width: 11, height: 11,
                            borderRadius: 5.5, backgroundColor: C.green, borderWidth: 2, borderColor: '#fff'
                        }} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: C.fg }}>Resab AI</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                            {model ? (
                                <View style={{
                                    flexDirection: 'row', alignItems: 'center', gap: 4,
                                    backgroundColor: C.primary + '18',
                                    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10,
                                }}>
                                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.green }} />
                                    <Text style={{ fontSize: 10, color: C.primary, fontFamily: 'DMSans_700Bold' }}>On-device · Private</Text>
                                </View>
                            ) : (
                                <Text style={{ fontSize: 11, color: C.muted, fontFamily: 'DMSans_400Regular' }}>No model loaded</Text>
                            )}
                            {model && (
                                <Text numberOfLines={1} ellipsizeMode="middle"
                                    style={{ fontSize: 10, color: C.muted, flexShrink: 1, maxWidth: 110 }}>
                                    {model.name}
                                </Text>
                            )}
                        </View>
                    </View>
                </View>

                <TouchableOpacity onPress={() => setShowSearch(s => !s)} style={styles.headerBtn}>
                    <Search size={20} color={C.muted} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowMenu(m => !m)} style={styles.headerBtn}>
                    <MoreVertical size={20} color={C.muted} />
                </TouchableOpacity>
            </View>

            {/* ── Dropdown menu ── */}
            {showMenu && (
                <View style={styles.dropdownMenu}>
                    {[
                        { label: 'Export Chat', icon: Download, action: handleExport },
                        { label: 'Clear Chat', icon: Trash2, action: () => { setShowMenu(false); handleClearChat(); }, danger: true },
                    ].map(item => (
                        <TouchableOpacity key={item.label} onPress={() => { item.action(); setShowMenu(false); }}
                            style={styles.dropdownItem}>
                            <item.icon size={16} color={item.danger ? C.red : C.fg} />
                            <Text style={{ marginLeft: 10, fontSize: 14, color: item.danger ? C.red : C.fg }}>
                                {item.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}
            {showMenu && (
                <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={() => setShowMenu(false)} />
            )}

            {/* ── Search bar ── */}
            {showSearch && (
                <View style={styles.searchBar}>
                    <Search size={16} color={C.muted} />
                    <TextInput
                        value={searchQuery} onChangeText={setSearchQuery}
                        placeholder="Search messages…" placeholderTextColor={C.muted}
                        style={styles.searchInput} autoFocus />
                    {searchQuery.length > 0 && (
                        <Text style={{ fontSize: 11, color: C.muted }}>{displayMessages.length} found</Text>
                    )}
                    <TouchableOpacity onPress={() => { setShowSearch(false); setSearchQuery(''); }}>
                        <X size={18} color={C.muted} />
                    </TouchableOpacity>
                </View>
            )}

            <KeyboardAvoidingView style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={0}>

                {/* ── Message list ── */}
                <FlatList
                    ref={listRef}
                    data={displayMessages}
                    keyExtractor={item => String(item.id)}
                    renderItem={renderMessage}
                    contentContainerStyle={{ paddingTop: 16, paddingBottom: 12, flexGrow: 1 }}
                    showsVerticalScrollIndicator={false}
                    ListHeaderComponent={!showSearch ? (
                        <View style={{ alignItems: 'center', marginBottom: 16 }}>
                            <View style={{
                                backgroundColor: C.mutedBg, paddingHorizontal: 12,
                                paddingVertical: 4, borderRadius: 20
                            }}>
                                <Text style={{ fontSize: 11, color: C.muted, fontWeight: '500' }}>
                                    {formatDateLabel()}
                                </Text>
                            </View>
                        </View>
                    ) : null}
                    ListEmptyComponent={!showSearch ? (
                        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 }}>
                            <View style={{
                                width: 64, height: 64, borderRadius: 32, backgroundColor: C.primary + '15',
                                alignItems: 'center', justifyContent: 'center', marginBottom: 16
                            }}>
                                <MessageSquare size={28} color={C.primary} />
                            </View>
                            <Text style={{ fontSize: 17, fontWeight: '700', color: C.fg, marginBottom: 8 }}>
                                Hi, I'm your Medical Assistant
                            </Text>
                            <Text style={{ fontSize: 14, color: C.muted, textAlign: 'center', maxWidth: 280 }}>
                                Ask about symptoms, medications, appointments, or upload documents to your knowledge base.
                            </Text>
                        </View>
                    ) : null}
                    onScroll={({ nativeEvent }) => {
                        const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
                        const distFromBottom = contentSize.height - contentOffset.y - layoutMeasurement.height;
                        userScrolled.current = distFromBottom > 60;
                    }}
                    onMomentumScrollEnd={({ nativeEvent }) => {
                        const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
                        const distFromBottom = contentSize.height - contentOffset.y - layoutMeasurement.height;
                        if (distFromBottom < 30) userScrolled.current = false;
                    }}
                    scrollEventThrottle={100}
                    ListFooterComponent={() => (
                        <View>
                            {isStreaming && streamingText.length > 0 && (
                                <MessageBubble
                                    msg={{ role: 'ai', text: streamingText, timestamp: new Date().toISOString() }}
                                    isStreaming
                                />
                            )}
                            {isStreaming && streamingText.length === 0 && (
                                <View style={{ paddingHorizontal: 12, paddingVertical: 4 }}>
                                    <TypingDots />
                                </View>
                            )}
                        </View>
                    )}
                />



                {/* ── Disclaimer ── */}
                <Text style={{ textAlign: 'center', fontSize: 11, color: C.muted, paddingHorizontal: 16, paddingVertical: 4 }}>
                    AI can make mistakes. Please consult a real doctor for emergencies.
                </Text>

                {/* ── Image preview ── */}
                {imageUri && (
                    <View style={styles.imagePreviewRow}>
                        <View style={{ position: 'relative' }}>
                            <Image source={{ uri: imageUri }} style={styles.imagePreview} />
                            <TouchableOpacity onPress={() => setImageUri(null)}
                                style={styles.imagePreviewClose}>
                                <X size={12} color="#fff" />
                            </TouchableOpacity>
                        </View>
                        <Text style={{ fontSize: 12, color: C.muted, marginLeft: 12 }}>Image attached</Text>
                    </View>
                )}

                {/* ── Input Bar ── */}
                <View style={styles.inputBar}>
                    <TouchableOpacity onPress={pickImage} style={styles.inputIconBtn}>
                        <ImagePlus size={22} color={C.muted} />
                    </TouchableOpacity>
                    <TextInput
                        value={inputText}
                        onChangeText={setInputText}
                        placeholder="Type a message…"
                        placeholderTextColor={C.muted}
                        multiline style={styles.textInput}
                        editable={!isGenerating}
                        onSubmitEditing={handleSend}
                    />
                    <TouchableOpacity style={styles.inputIconBtn}>
                        <Mic size={22} color={C.muted} />
                    </TouchableOpacity>
                    {isGenerating ? (
                        <TouchableOpacity onPress={() => { stopCompletion(); useConversationStore.setState({ isStreaming: false }); }}
                            style={[styles.sendBtn, { backgroundColor: C.red }]}>
                            <X size={18} color="#fff" />
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            onPress={handleSend}
                            disabled={!inputText.trim() && !imageUri}
                            style={[styles.sendBtn, { opacity: (!inputText.trim() && !imageUri) ? 0.4 : 1 }]}>
                            <ArrowUp size={18} color="#fff" />
                        </TouchableOpacity>
                    )}
                </View>
            </KeyboardAvoidingView>

            {/* ── Conversation Drawer ── */}
            <ConversationDrawer visible={showDrawer} onClose={() => setShowDrawer(false)} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: C.headerBg, borderBottomWidth: 1, borderBottomColor: C.headerBorder,
        paddingHorizontal: 8, paddingVertical: 10,
    },
    headerBtn: { padding: 8 },
    searchBar: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border,
        paddingHorizontal: 14, paddingVertical: 10,
    },
    searchInput: { flex: 1, fontSize: 14, color: C.fg },
    dropdownMenu: {
        position: 'absolute', top: 60, right: 8, zIndex: 999,
        backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.border,
        shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, elevation: 8,
        minWidth: 180, overflow: 'hidden',
    },
    dropdownItem: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 14,
        borderBottomWidth: 1, borderBottomColor: C.border,
    },
    inputBar: {
        flexDirection: 'row', alignItems: 'flex-end', gap: 6,
        backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.border,
        paddingHorizontal: 10, paddingVertical: 10,
    },
    inputIconBtn: { padding: 8, alignSelf: 'flex-end' },
    textInput: {
        flex: 1, backgroundColor: C.inputBg, borderRadius: 22, paddingHorizontal: 14,
        paddingVertical: 10, fontSize: 14, color: C.fg, maxHeight: 120, minHeight: 44,
    },
    sendBtn: {
        width: 44, height: 44, borderRadius: 22, backgroundColor: C.primary,
        alignItems: 'center', justifyContent: 'center',
        shadowColor: C.primary, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3,
    },
    imagePreviewRow: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 14, paddingVertical: 8, backgroundColor: C.card,
        borderTopWidth: 1, borderTopColor: C.border,
    },
    imagePreview: { width: 60, height: 60, borderRadius: 10 },
    imagePreviewClose: {
        position: 'absolute', top: -4, right: -4, width: 20, height: 20,
        borderRadius: 10, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center',
    },
    // Drawer
    drawerOverlay: {
        ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)',
    },
    drawerContainer: {
        position: 'absolute', left: 0, top: 0, bottom: 0, width: '80%',
        backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 20, elevation: 16,
    },
    drawerHeader: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 18, paddingTop: 52, paddingBottom: 14,
        borderBottomWidth: 1, borderBottomColor: C.border,
    },
    drawerTitle: { fontSize: 18, fontWeight: '700', color: C.fg },
    drawerNewBtn: { flexDirection: 'row', alignItems: 'center' },
    drawerItem: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14,
        borderBottomWidth: 1, borderBottomColor: C.border,
    },
    drawerItemActive: { backgroundColor: '#eff6ff' },
    drawerRenameInput: {
        flex: 1, fontSize: 14, color: C.fg, borderBottomWidth: 1, borderBottomColor: C.primary, paddingBottom: 2,
    },
});
