import React, { useState, useEffect } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, TextInput, Alert,
    ActivityIndicator, Switch, Platform, StyleSheet, FlatList, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Colors, FontFamily as F } from '../../lib/theme';
import {
    Settings, Upload, Cpu, Thermometer, FileText, Database, Trash2,
    ChevronRight, CheckCircle2, AlertCircle, RefreshCw, MessageSquare,
    Brain, Zap, BookOpen, SlidersHorizontal,
} from 'lucide-react-native';

import { useLlamaEngine } from '../../lib/engine/LlamaEngine';
import { useSettingsStore, DEFAULT_INFERENCE_PARAMS } from '../../lib/state/SettingsStore';
import { useRagStore } from '../../lib/rag/RagStore';
import { useConversationStore } from '../../lib/state/ConversationStore';

// ─── Colors (design system) ────────────────────────────────────────────
const C = {
    bg: Colors.surface, card: Colors.bg, border: Colors.border,
    primary: Colors.primary, muted: Colors.fgMuted, mutedBg: Colors.primaryLight,
    fg: Colors.fg, green: Colors.primary, red: '#EF4444',
    yellow: '#F59E0B', section: Colors.border,
};

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, icon: Icon }: { title: string; icon: any }) {
    return (
        <View style={styles.sectionHeader}>
            <Icon size={15} color={C.muted} />
            <Text style={styles.sectionHeaderText}>{title.toUpperCase()}</Text>
        </View>
    );
}

// ─── Param Slider Row ────────────────────────────────────────────────────────
function ParamRow({
    label, value, min, max, step = 0.05, decimals = 2,
    onChange,
}: {
    label: string; value: number; min: number; max: number;
    step?: number; decimals?: number; onChange: (v: number) => void;
}) {
    return (
        <View style={styles.paramRow}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 13, color: C.fg, fontWeight: '500' }}>{label}</Text>
                <Text style={{ fontSize: 13, color: C.primary, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                    {value.toFixed(decimals)}
                </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TouchableOpacity onPress={() => onChange(Math.max(min, +(value - step).toFixed(decimals)))}
                    style={styles.stepBtn}>
                    <Text style={{ fontSize: 18, color: C.primary, fontWeight: '600' }}>−</Text>
                </TouchableOpacity>
                <View style={{ flex: 1, height: 4, backgroundColor: C.section, borderRadius: 2 }}>
                    <View style={{
                        width: `${((value - min) / (max - min)) * 100}%`, height: 4,
                        backgroundColor: C.primary, borderRadius: 2
                    }} />
                </View>
                <TouchableOpacity onPress={() => onChange(Math.min(max, +(value + step).toFixed(decimals)))}
                    style={styles.stepBtn}>
                    <Text style={{ fontSize: 18, color: C.primary, fontWeight: '600' }}>+</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

// ─── Main Settings Screen ─────────────────────────────────────────────────────
export default function SettingsScreen() {
    const {
        context, model, loadProgress, isLoading, load, unload,
    } = useLlamaEngine();

    const {
        inferenceParams, systemPrompt, activeModel, ragEnabled, agentEnabled, memoryEnabled,
        setInferenceParams, setSystemPrompt, setActiveModel, setRagEnabled,
        setAgentEnabled, setMemoryEnabled, resetParams,
    } = useSettingsStore();

    const { documents, initDB: initRag, ingestFile, toggleDocument, deleteDocument } = useRagStore();
    const { conversations } = useConversationStore();

    const [modelFiles, setModelFiles] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<'model' | 'params' | 'rag' | 'convos'>('model');
    const [isImporting, setIsImporting] = useState(false);
    const [importingName, setImportingName] = useState('');

    useEffect(() => { initRag(); loadModelList(); }, []);

    const modelsDir = `${FileSystem.documentDirectory}models/`;

    const loadModelList = async () => {
        try {
            await FileSystem.makeDirectoryAsync(modelsDir, { intermediates: true });
            const files = await FileSystem.readDirectoryAsync(modelsDir);
            const ggufFiles = files.filter(f => f.endsWith('.gguf'));
            const infos = await Promise.all(ggufFiles.map(async f => {
                const info = await FileSystem.getInfoAsync(modelsDir + f);
                return { name: f, filePath: modelsDir + f, sizeBytes: (info as any).size ?? 0 };
            }));
            setModelFiles(infos);
        } catch { setModelFiles([]); }
    };

    const importModel = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*', copyToCacheDirectory: false,
            });
            if (result.canceled || !result.assets?.[0]) return;
            const asset = result.assets[0];
            const dest = modelsDir + asset.name;

            Alert.alert('Import Model', `Copy "${asset.name}" to app storage?\n\nThis may take a few minutes for large GGUF files.`, [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Import', onPress: async () => {
                        try {
                            setImportingName(asset.name);
                            setIsImporting(true);
                            await FileSystem.makeDirectoryAsync(modelsDir, { intermediates: true });
                            await FileSystem.copyAsync({ from: asset.uri, to: dest });
                            await loadModelList();
                            setIsImporting(false);
                            Alert.alert('✅ Done', `"${asset.name}" is ready to load.`);
                        } catch (e) {
                            setIsImporting(false);
                            Alert.alert('Import failed', String(e));
                        }
                    }
                }
            ]);
        } catch (e) {
            Alert.alert('Error', String(e));
        }
    };

    const loadModel = async (file: any) => {
        if (isLoading) return;
        try {
            await load(
                { name: file.name, filePath: file.filePath, sizeBytes: file.sizeBytes },
                {
                    n_ctx: inferenceParams.n_ctx,
                    n_threads: inferenceParams.n_threads,
                    n_batch: 512,
                    n_gpu_layers: inferenceParams.n_gpu_layers,
                }
            );
            setActiveModel({ name: file.name, filePath: file.filePath, sizeBytes: file.sizeBytes });
        } catch (e) {
            Alert.alert('Failed to load model', String(e));
        }
    };

    const deleteModelFile = (filePath: string, name: string) => {
        Alert.alert('Delete Model', `Delete "${name}" from device storage?`, [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    await FileSystem.deleteAsync(filePath, { idempotent: true });
                    if (model?.filePath === filePath) await unload();
                    await loadModelList();
                }
            }
        ]);
    };

    const importDocument = async () => {
        try {
            const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
            if (result.canceled || !result.assets?.[0]) return;
            const asset = result.assets[0];
            await ingestFile(asset.name, asset.uri);
            Alert.alert('✅ Document added', `"${asset.name}" is now in your knowledge base.`);
        } catch (e) {
            Alert.alert('Import failed', String(e));
        }
    };

    const formatSize = (bytes?: number) => {
        if (!bytes) return '';
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const TAB_ITEMS = [
        { key: 'model', label: 'Model', icon: Cpu },
        { key: 'params', label: 'Params', icon: SlidersHorizontal },
        { key: 'rag', label: 'Docs', icon: BookOpen },
        { key: 'convos', label: 'Chats', icon: MessageSquare },
    ] as const;

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>

            {/* ── Import Loading Overlay ── */}
            <Modal visible={isImporting} transparent animationType="fade">
                <View style={{
                    flex: 1, backgroundColor: 'rgba(22,22,27,0.6)',
                    alignItems: 'center', justifyContent: 'center',
                }}>
                    <View style={{
                        backgroundColor: '#fff', borderRadius: 20, padding: 32,
                        alignItems: 'center', width: 280,
                        shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 20, elevation: 12,
                    }}>
                        <ActivityIndicator size="large" color={C.green} style={{ marginBottom: 20 }} />
                        <Text style={{ fontSize: 16, fontFamily: 'DMSans_700Bold', color: C.fg, marginBottom: 8, textAlign: 'center' }}>
                            Importing Model
                        </Text>
                        <Text style={{ fontSize: 13, fontFamily: 'DMSans_400Regular', color: C.muted, textAlign: 'center', lineHeight: 20 }}
                            numberOfLines={3}>
                            {importingName}
                        </Text>
                        <Text style={{ fontSize: 12, fontFamily: 'DMSans_400Regular', color: C.muted, marginTop: 16, textAlign: 'center' }}>
                            {'Large models may take a few minutes.\nPlease keep the app open.'}
                        </Text>
                    </View>
                </View>
            </Modal>
            {/* ── Header ── */}
            <View style={styles.pageHeader}>
                <Settings size={20} color={C.primary} />
                <Text style={styles.pageTitle}>Settings</Text>
            </View>

            {/* ── Tabs ── */}
            <View style={styles.tabs}>
                {TAB_ITEMS.map(tab => (
                    <TouchableOpacity key={tab.key} onPress={() => setActiveTab(tab.key)}
                        style={[styles.tab, activeTab === tab.key && styles.tabActive]}>
                        <tab.icon size={15} color={activeTab === tab.key ? C.primary : C.muted} />
                        <Text style={[styles.tabLabel, activeTab === tab.key && { color: C.primary, fontWeight: '600' }]}>
                            {tab.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>

                {/* ══════════════ MODEL MANAGER ══════════════ */}
                {activeTab === 'model' && (
                    <>
                        {/* Current model status */}
                        <View style={styles.card}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                                {model ? (
                                    <CheckCircle2 size={18} color={C.green} />
                                ) : (
                                    <AlertCircle size={18} color={C.yellow} />
                                )}
                                <Text style={{ fontSize: 15, fontWeight: '700', color: C.fg }}>
                                    {model ? 'Model Loaded' : 'No Model Loaded'}
                                </Text>
                            </View>
                            {model && (
                                <>
                                    <Text style={{ fontSize: 13, color: C.muted }} numberOfLines={2}>{model.name}</Text>
                                    {model.sizeBytes && (
                                        <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{formatSize(model.sizeBytes)}</Text>
                                    )}
                                    <TouchableOpacity onPress={unload} style={[styles.btn, { marginTop: 12, backgroundColor: C.mutedBg }]}>
                                        <Text style={{ color: C.red, fontWeight: '600' }}>Unload Model</Text>
                                    </TouchableOpacity>
                                </>
                            )}
                            {isLoading && (
                                <View style={{ marginTop: 12 }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                        <Text style={{ fontSize: 12, color: C.muted }}>Loading…</Text>
                                        <Text style={{ fontSize: 12, color: C.primary, fontWeight: '700' }}>{loadProgress}%</Text>
                                    </View>
                                    <View style={{ height: 6, backgroundColor: C.section, borderRadius: 3 }}>
                                        <View style={{ width: `${loadProgress}%`, height: 6, backgroundColor: C.primary, borderRadius: 3 }} />
                                    </View>
                                </View>
                            )}
                        </View>

                        <TouchableOpacity onPress={importModel} style={[styles.card, styles.importBtn]}>
                            <Upload size={18} color={C.primary} />
                            <Text style={{ color: C.primary, fontWeight: '600', marginLeft: 10, fontSize: 15 }}>
                                Import GGUF Model
                            </Text>
                        </TouchableOpacity>

                        {modelFiles.length === 0 ? (
                            <View style={[styles.card, { alignItems: 'center', paddingVertical: 32 }]}>
                                <Cpu size={32} color={C.section} />
                                <Text style={{ fontSize: 14, color: C.muted, marginTop: 12, textAlign: 'center' }}>
                                    No GGUF models found.{'\n'}Import a model to get started.
                                </Text>
                            </View>
                        ) : (
                            <>
                                <SectionHeader title="Installed Models" icon={Cpu} />
                                {modelFiles.map(file => (
                                    <View key={file.filePath} style={styles.fileRow}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 14, fontWeight: '500', color: C.fg }} numberOfLines={2}>
                                                {file.name}
                                            </Text>
                                            <Text style={{ fontSize: 12, color: C.muted }}>{formatSize(file.sizeBytes)}</Text>
                                        </View>
                                        {model?.filePath === file.filePath ? (
                                            <View style={styles.loadedBadge}>
                                                <CheckCircle2 size={12} color={C.green} />
                                                <Text style={{ fontSize: 12, color: C.green, marginLeft: 4, fontWeight: '600' }}>Loaded</Text>
                                            </View>
                                        ) : (
                                            <TouchableOpacity onPress={() => loadModel(file)} style={styles.loadBtn}
                                                disabled={isLoading}>
                                                <Text style={{ fontSize: 12, color: C.primary, fontWeight: '600' }}>Load</Text>
                                            </TouchableOpacity>
                                        )}
                                        <TouchableOpacity onPress={() => deleteModelFile(file.filePath, file.name)}
                                            style={{ padding: 8 }}>
                                            <Trash2 size={16} color={C.red} />
                                        </TouchableOpacity>
                                    </View>
                                ))}
                            </>
                        )}

                        {/* Feature Toggles */}
                        <SectionHeader title="Features" icon={Zap} />
                        {[
                            { label: 'RAG Document Search', sub: 'Inject relevant knowledge base chunks', value: ragEnabled, set: setRagEnabled },
                            { label: 'Agent Tools', sub: 'Let AI add schedule items and search records', value: agentEnabled, set: setAgentEnabled },
                            { label: 'Memory Extraction', sub: 'Remember user facts across conversations', value: memoryEnabled, set: setMemoryEnabled },
                        ].map(item => (
                            <View key={item.label} style={styles.toggleRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 14, fontWeight: '500', color: C.fg }}>{item.label}</Text>
                                    <Text style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{item.sub}</Text>
                                </View>
                                <Switch value={item.value} onValueChange={item.set}
                                    trackColor={{ false: C.section, true: C.primary }}
                                    thumbColor="#fff" />
                            </View>
                        ))}
                    </>
                )}

                {/* ══════════════ INFERENCE PARAMS ══════════════ */}
                {activeTab === 'params' && (
                    <>
                        <SectionHeader title="Generation" icon={Thermometer} />
                        <View style={styles.card}>
                            <ParamRow label="Temperature" value={inferenceParams.temperature}
                                min={0} max={2} step={0.05} decimals={2}
                                onChange={v => setInferenceParams({ temperature: v })} />
                            <ParamRow label="Top-P" value={inferenceParams.top_p}
                                min={0} max={1} step={0.05} decimals={2}
                                onChange={v => setInferenceParams({ top_p: v })} />
                            <ParamRow label="Min-P" value={inferenceParams.min_p}
                                min={0} max={1} step={0.01} decimals={2}
                                onChange={v => setInferenceParams({ min_p: v })} />
                            <ParamRow label="Top-K" value={inferenceParams.top_k}
                                min={1} max={100} step={1} decimals={0}
                                onChange={v => setInferenceParams({ top_k: Math.round(v) })} />
                            <ParamRow label="Repeat Penalty" value={inferenceParams.repeat_penalty}
                                min={1} max={1.5} step={0.01} decimals={2}
                                onChange={v => setInferenceParams({ repeat_penalty: v })} />
                            <ParamRow label="Max Tokens" value={inferenceParams.max_tokens}
                                min={64} max={4096} step={64} decimals={0}
                                onChange={v => setInferenceParams({ max_tokens: Math.round(v) })} />
                        </View>

                        <SectionHeader title="Engine" icon={Cpu} />
                        <View style={styles.card}>
                            <ParamRow label="Threads" value={inferenceParams.n_threads}
                                min={1} max={8} step={1} decimals={0}
                                onChange={v => setInferenceParams({ n_threads: Math.round(v) })} />
                            <ParamRow label="Context Length" value={inferenceParams.n_ctx}
                                min={512} max={8192} step={512} decimals={0}
                                onChange={v => setInferenceParams({ n_ctx: Math.round(v) })} />
                            <ParamRow label="GPU Layers" value={inferenceParams.n_gpu_layers}
                                min={0} max={64} step={1} decimals={0}
                                onChange={v => setInferenceParams({ n_gpu_layers: Math.round(v) })} />
                        </View>

                        <SectionHeader title="System Prompt" icon={Brain} />
                        <View style={styles.card}>
                            <TextInput
                                value={systemPrompt}
                                onChangeText={setSystemPrompt}
                                multiline numberOfLines={8}
                                style={styles.systemPromptInput}
                                placeholder="Write a system prompt for the medical assistant..."
                                placeholderTextColor={C.muted}
                            />
                        </View>

                        <TouchableOpacity onPress={resetParams} style={[styles.btn, { backgroundColor: C.mutedBg, marginTop: 8 }]}>
                            <RefreshCw size={14} color={C.muted} />
                            <Text style={{ color: C.muted, marginLeft: 8, fontWeight: '600' }}>Reset to Defaults</Text>
                        </TouchableOpacity>
                    </>
                )}

                {/* ══════════════ RAG / DOCUMENTS ══════════════ */}
                {activeTab === 'rag' && (
                    <>
                        <TouchableOpacity onPress={importDocument} style={[styles.card, styles.importBtn]}>
                            <Upload size={18} color={C.primary} />
                            <Text style={{ color: C.primary, fontWeight: '600', marginLeft: 10, fontSize: 15 }}>
                                Upload Document
                            </Text>
                        </TouchableOpacity>
                        <Text style={{ fontSize: 12, color: C.muted, marginBottom: 12, lineHeight: 18 }}>
                            Upload text files, PDFs, or any plain-text documents. The AI will search them when answering your questions.
                        </Text>

                        {documents.length === 0 ? (
                            <View style={[styles.card, { alignItems: 'center', paddingVertical: 32 }]}>
                                <BookOpen size={32} color={C.section} />
                                <Text style={{ fontSize: 14, color: C.muted, marginTop: 12, textAlign: 'center' }}>
                                    No documents uploaded yet.{'\n'}Upload a document to build your knowledge base.
                                </Text>
                            </View>
                        ) : (
                            documents.map(doc => (
                                <View key={doc.id} style={styles.fileRow}>
                                    <FileText size={18} color={C.muted} style={{ marginRight: 10 }} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 13, fontWeight: '500', color: C.fg }} numberOfLines={2}>
                                            {doc.name}
                                        </Text>
                                        <Text style={{ fontSize: 11, color: C.muted }}>{doc.chunkCount} chunks</Text>
                                    </View>
                                    <Switch value={doc.enabled}
                                        onValueChange={v => toggleDocument(doc.id, v)}
                                        trackColor={{ false: C.section, true: C.primary }}
                                        thumbColor="#fff" />
                                    <TouchableOpacity onPress={() => {
                                        Alert.alert('Delete', `Remove "${doc.name}" from knowledge base?`, [
                                            { text: 'Cancel', style: 'cancel' },
                                            { text: 'Delete', style: 'destructive', onPress: () => deleteDocument(doc.id) },
                                        ]);
                                    }} style={{ padding: 8 }}>
                                        <Trash2 size={16} color={C.red} />
                                    </TouchableOpacity>
                                </View>
                            ))
                        )}
                    </>
                )}

                {/* ══════════════ CONVERSATIONS ══════════════ */}
                {activeTab === 'convos' && (
                    <>
                        <SectionHeader title={`${conversations.length} Conversations`} icon={MessageSquare} />
                        {conversations.length === 0 ? (
                            <View style={[styles.card, { alignItems: 'center', paddingVertical: 32 }]}>
                                <MessageSquare size={32} color={C.section} />
                                <Text style={{ fontSize: 14, color: C.muted, marginTop: 12 }}>No conversations yet</Text>
                            </View>
                        ) : (
                            conversations.map(conv => (
                                <View key={conv.id} style={styles.fileRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 14, fontWeight: '500', color: C.fg }} numberOfLines={1}>
                                            {conv.name}
                                        </Text>
                                        {conv.lastMessage ? (
                                            <Text numberOfLines={1} style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
                                                {conv.lastMessage}
                                            </Text>
                                        ) : null}
                                        <Text style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                                            {new Date(conv.updatedAt).toLocaleDateString()}
                                        </Text>
                                    </View>
                                </View>
                            ))
                        )}
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    pageHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8,
        backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: C.border,
    },
    pageTitle: { fontSize: 20, fontWeight: '700', color: C.fg },
    tabs: {
        flexDirection: 'row', backgroundColor: '#fff',
        borderBottomWidth: 1, borderBottomColor: C.border,
    },
    tab: {
        flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        gap: 5, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent',
    },
    tabActive: { borderBottomColor: C.primary },
    tabLabel: { fontSize: 12, color: C.muted },
    sectionHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 6,
        marginTop: 20, marginBottom: 8,
    },
    sectionHeaderText: { fontSize: 11, fontWeight: '700', color: C.muted, letterSpacing: 0.8 },
    card: {
        backgroundColor: '#fff', borderRadius: 14,
        padding: 16, borderWidth: 1, borderColor: C.border,
        marginBottom: 12, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
    },
    importBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        borderStyle: 'dashed', borderColor: C.primary + '60',
    },
    fileRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: C.border,
    },
    loadBtn: {
        paddingHorizontal: 12, paddingVertical: 6,
        backgroundColor: C.primary + '15', borderRadius: 8, marginRight: 4,
    },
    loadedBadge: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5,
        backgroundColor: '#f0fdf4', borderRadius: 8, marginRight: 4,
    },
    btn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12,
    },
    toggleRow: {
        flexDirection: 'row', alignItems: 'center',
        backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 8,
        borderWidth: 1, borderColor: C.border,
    },
    paramRow: { marginBottom: 20 },
    stepBtn: {
        width: 32, height: 32, borderRadius: 8, backgroundColor: C.mutedBg,
        alignItems: 'center', justifyContent: 'center',
    },
    systemPromptInput: {
        fontSize: 13, color: C.fg, lineHeight: 20,
        textAlignVertical: 'top', minHeight: 160,
    },
});
