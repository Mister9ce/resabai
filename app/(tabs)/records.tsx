import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ChevronLeft, Plus, Trash2, FlaskConical, Pill, ScanLine, StickyNote, Syringe, FolderOpen, X
} from 'lucide-react-native';
import { getRecords, addRecord, deleteRecord, DbRecord } from '../../db/records';
import { useRouter } from 'expo-router';

const CATEGORIES = [
    { value: "all", label: "All", icon: FolderOpen },
    { value: "lab_result", label: "Lab Results", icon: FlaskConical },
    { value: "prescription", label: "Prescriptions", icon: Pill },
    { value: "imaging", label: "Imaging", icon: ScanLine },
    { value: "note", label: "Notes", icon: StickyNote },
    { value: "vaccination", label: "Vaccinations", icon: Syringe },
];

const CATEGORY_COLORS: Record<string, any> = {
    lab_result: { bg: "bg-blue-500/10", text: "text-blue-500", border: "border-blue-500/20", icon: "#3b82f6" },
    prescription: { bg: "bg-emerald-500/10", text: "text-emerald-500", border: "border-emerald-500/20", icon: "#10b981" },
    imaging: { bg: "bg-purple-500/10", text: "text-purple-500", border: "border-purple-500/20", icon: "#a855f7" },
    note: { bg: "bg-amber-500/10", text: "text-amber-500", border: "border-amber-500/20", icon: "#f59e0b" },
    vaccination: { bg: "bg-rose-500/10", text: "text-rose-500", border: "border-rose-500/20", icon: "#f43f5e" },
};

function getCategoryIcon(category: string) {
    const cat = CATEGORIES.find((c) => c.value === category);
    return cat ? cat.icon : FolderOpen;
}

function getCategoryLabel(category: string) {
    const cat = CATEGORIES.find((c) => c.value === category);
    return cat ? cat.label : category;
}

function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    });
}

export default function RecordsScreen() {
    const [activeCategory, setActiveCategory] = useState("all");
    const [records, setRecords] = useState<DbRecord[]>([]);
    const [showAddDialog, setShowAddDialog] = useState(false);
    const router = useRouter();

    // New Record Form State
    const [newTitle, setNewTitle] = useState("");
    const [newDesc, setNewDesc] = useState("");
    const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
    const [newCat, setNewCat] = useState("lab_result");

    const loadRecords = async () => {
        try {
            const data = await getRecords(activeCategory);
            setRecords(data);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        loadRecords();
    }, [activeCategory]);

    const handleAdd = async () => {
        if (!newTitle) return;
        try {
            await addRecord({
                title: newTitle,
                category: newCat,
                description: newDesc,
                date: newDate,
                file_url: null
            });
            setShowAddDialog(false);
            setNewTitle("");
            setNewDesc("");
            loadRecords();
        } catch (e) {
            console.error(e);
        }
    };

    const confirmDelete = (record: DbRecord) => {
        Alert.alert(
            "Delete Record",
            `Are you sure you want to delete "${record.title}"?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        await deleteRecord(record.id);
                        loadRecords();
                    }
                }
            ]
        );
    };

    const handleCategorySelectForNew = () => {
        const options = CATEGORIES.filter(c => c.value !== "all").map(c => c.label);
        const optionsValues = CATEGORIES.filter(c => c.value !== "all").map(c => c.value);

        Alert.alert("Select Category", "", [
            ...options.map((opt, i) => ({
                text: opt,
                onPress: () => setNewCat(optionsValues[i])
            })),
            { text: "Cancel", style: "cancel" }
        ]);
    };

    return (
        <SafeAreaView className="flex-1 bg-background">
            {/* Header */}
            <View className="flex-row bg-background border-b border-border px-4 py-3 items-center justify-between">
                <View className="flex-row items-center gap-3">
                    <TouchableOpacity onPress={() => router.back()} className="p-1">
                        <ChevronLeft size={24} color="#64748b" />
                    </TouchableOpacity>
                    <Text className="text-lg font-bold text-foreground">Medical Records</Text>
                </View>
                <TouchableOpacity
                    onPress={() => setShowAddDialog(true)}
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary"
                >
                    <Plus size={16} color="white" />
                    <Text className="text-primary-foreground text-sm font-medium">Add</Text>
                </TouchableOpacity>
            </View>

            {/* Categories Tabs */}
            <View className="border-b border-border">
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12, gap: 8 }}
                >
                    {CATEGORIES.map((cat) => {
                        const isActive = activeCategory === cat.value;
                        const Icon = cat.icon;
                        return (
                            <TouchableOpacity
                                key={cat.value}
                                onPress={() => setActiveCategory(cat.value)}
                                className={`flex-row items-center gap-1.5 px-3 py-1.5 rounded-full ${isActive ? "bg-primary" : "bg-secondary"
                                    }`}
                            >
                                <Icon size={14} color={isActive ? "white" : "#64748b"} />
                                <Text className={`text-xs font-medium ${isActive ? "text-primary-foreground" : "text-muted-foreground"}`}>
                                    {cat.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            {/* Main Content */}
            <ScrollView className="flex-1 p-4" contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
                {records.length === 0 ? (
                    <View className="items-center justify-center py-20 gap-3">
                        <FolderOpen size={48} color="#94a3b8" opacity={0.5} />
                        <Text className="text-sm text-muted-foreground">No records found</Text>
                    </View>
                ) : (
                    records.map((record) => {
                        const Icon = getCategoryIcon(record.category);
                        const style = CATEGORY_COLORS[record.category] || { bg: "bg-secondary", text: "text-muted-foreground", border: "border-border", icon: "#64748b" };

                        return (
                            <TouchableOpacity
                                key={record.id}
                                onLongPress={() => confirmDelete(record)}
                                className="bg-card border border-border rounded-xl p-4 flex-row gap-3 shadow-sm"
                            >
                                <View className={`w-10 h-10 rounded-lg items-center justify-center border ${style.bg} ${style.border}`}>
                                    <Icon size={20} color={style.icon} />
                                </View>
                                <View className="flex-1">
                                    <View className="flex-row justify-between items-start">
                                        <View>
                                            <Text className="text-base font-semibold text-foreground mb-1">{record.title}</Text>
                                            <Text className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide mt-0.5">
                                                {getCategoryLabel(record.category)}
                                            </Text>
                                        </View>
                                        <TouchableOpacity onPress={() => confirmDelete(record)} className="p-1">
                                            <Trash2 size={16} color="#94a3b8" />
                                        </TouchableOpacity>
                                    </View>
                                    {record.description && (
                                        <Text className="text-sm text-muted-foreground leading-relaxed" numberOfLines={2}>
                                            {record.description}
                                        </Text>
                                    )}
                                    <Text className="text-[10px] text-muted-foreground mt-2">{formatDate(record.date)}</Text>
                                </View>
                            </TouchableOpacity>
                        )
                    })
                )}
            </ScrollView>

            {/* Add Modal */}
            <Modal visible={showAddDialog} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowAddDialog(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-card">
                    <View className="flex-row items-center justify-between p-4 border-b border-border">
                        <Text className="text-lg font-semibold text-foreground">Add Medical Record</Text>
                        <TouchableOpacity onPress={() => setShowAddDialog(false)} className="p-1">
                            <X size={24} color="#64748b" />
                        </TouchableOpacity>
                    </View>
                    <ScrollView className="flex-1 p-4" contentContainerStyle={{ paddingBottom: 40, gap: 16 }}>
                        <View>
                            <Text className="text-sm font-medium mb-1">Title</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                placeholder="e.g. Blood Test Results"
                                placeholderTextColor="#94a3b8"
                                value={newTitle}
                                onChangeText={setNewTitle}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Category</Text>
                            <TouchableOpacity
                                onPress={handleCategorySelectForNew}
                                className="bg-secondary p-3 rounded-md flex-row justify-between items-center"
                            >
                                <Text className="text-foreground">{getCategoryLabel(newCat)}</Text>
                            </TouchableOpacity>
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Date (YYYY-MM-DD)</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={newDate}
                                onChangeText={setNewDate}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Description</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground min-h-[80px]"
                                placeholder="Details, results, notes..."
                                placeholderTextColor="#94a3b8"
                                multiline
                                textAlignVertical="top"
                                value={newDesc}
                                onChangeText={setNewDesc}
                            />
                        </View>

                        <TouchableOpacity
                            onPress={handleAdd}
                            className="bg-primary p-3.5 rounded-md items-center mt-4"
                        >
                            <Text className="text-primary-foreground font-semibold">Save Record</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}
