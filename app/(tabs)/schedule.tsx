import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, TextInput, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ChevronLeft, Plus, Trash2, Calendar as CalendarIcon, Clock, MapPin,
    Stethoscope, Pill, Bell, CheckCircle2, Circle, StickyNote, X
} from 'lucide-react-native';
import { getScheduleItems, addScheduleItem, toggleScheduleItem, deleteScheduleItem, DbSchedule } from '../../db/schedule';
import { useRouter } from 'expo-router';
import { useDataRefresh } from '../../lib/state/DataRefresh';

const TYPE_CONFIG: Record<string, any> = {
    appointment: { icon: Stethoscope, color: { text: "text-blue-500", bg: "bg-blue-500/10", border: "border-blue-500/20", iconVal: "#3b82f6" }, label: "Appointment" },
    medication: { icon: Pill, color: { text: "text-emerald-500", bg: "bg-emerald-500/10", border: "border-emerald-500/20", iconVal: "#10b981" }, label: "Medication" },
    reminder: { icon: Bell, color: { text: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/20", iconVal: "#f59e0b" }, label: "Reminder" },
};

const FILTER_TABS = [
    { value: "upcoming", label: "Upcoming" },
    { value: "completed", label: "Completed" },
    { value: "all", label: "All" },
];

function formatDate(dateStr: string) {
    return new Date(dateStr + "T00:00:00").toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
    });
}

function formatTime(timeStr: string) {
    const [hours, minutes] = timeStr.split(':');
    let h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12;
    h = h ? h : 12;
    return `${h}:${minutes} ${ampm} `;
}

function isUpcoming(dateStr: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const itemDate = new Date(dateStr + "T00:00:00");
    return itemDate >= today;
}

export default function ScheduleScreen() {
    const [activeFilter, setActiveFilter] = useState("upcoming");
    const [items, setItems] = useState<DbSchedule[]>([]);
    const [showAddDialog, setShowAddDialog] = useState(false);
    const router = useRouter();
    const scheduleVersion = useDataRefresh(s => s.scheduleVersion);

    // New Item Form State
    const [newTitle, setNewTitle] = useState("");
    const [newType, setNewType] = useState("appointment");
    const [newDoctor, setNewDoctor] = useState("");
    const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));
    const [newTime, setNewTime] = useState("09:00");
    const [newLocation, setNewLocation] = useState("");
    const [newNotes, setNewNotes] = useState("");

    const loadItems = async () => {
        try {
            const data = await getScheduleItems();
            setItems(data);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        loadItems();
    }, [scheduleVersion]); // re-run whenever a tool call adds a schedule item

    const filteredItems = items.filter((item) => {
        if (activeFilter === "upcoming") return !item.completed && isUpcoming(item.date);
        if (activeFilter === "completed") return !!item.completed;
        return true;
    });

    const handleAdd = async () => {
        if (!newTitle || !newType || !newDate || !newTime) return;
        try {
            await addScheduleItem({
                title: newTitle,
                type: newType,
                doctor: newDoctor,
                date: newDate,
                time: newTime,
                location: newLocation,
                notes: newNotes,
            });
            setShowAddDialog(false);
            setNewTitle("");
            setNewDoctor("");
            setNewLocation("");
            setNewNotes("");
            loadItems();
        } catch (e) {
            console.error(e);
        }
    };

    const confirmDelete = (item: DbSchedule) => {
        Alert.alert(
            "Delete Schedule Item",
            `Are you sure you want to delete "${item.title}"?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        await deleteScheduleItem(item.id);
                        loadItems();
                    }
                }
            ]
        );
    };

    const toggleComplete = async (item: DbSchedule) => {
        await toggleScheduleItem(item.id, item.completed);
        loadItems();
    };

    const handleTypeSelectForNew = () => {
        Alert.alert("Select Type", "", [
            { text: "Appointment", onPress: () => setNewType("appointment") },
            { text: "Medication", onPress: () => setNewType("medication") },
            { text: "Reminder", onPress: () => setNewType("reminder") },
            { text: "Cancel", style: "cancel" }
        ]);
    };

    const typeObj = TYPE_CONFIG[newType];

    return (
        <SafeAreaView className="flex-1 bg-background">
            {/* Header */}
            <View className="flex-row bg-background border-b border-border px-4 py-3 items-center justify-between">
                <View className="flex-row items-center gap-3">
                    <TouchableOpacity onPress={() => router.back()} className="p-1">
                        <ChevronLeft size={24} color="#64748b" />
                    </TouchableOpacity>
                    <Text className="text-sm font-medium text-foreground">Schedule</Text>
                </View>
                <TouchableOpacity
                    onPress={() => setShowAddDialog(true)}
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary"
                >
                    <Plus size={16} color="white" />
                    <Text className="text-primary-foreground text-sm font-medium">Add</Text>
                </TouchableOpacity>
            </View>

            {/* Filter Tabs */}
            <View className="flex-row px-4 py-3 border-b border-border gap-2">
                {FILTER_TABS.map((tab) => {
                    const isActive = activeFilter === tab.value;
                    return (
                        <TouchableOpacity
                            key={tab.value}
                            onPress={() => setActiveFilter(tab.value)}
                            className={`flex-1 px-3 py-2 rounded-lg items-center ${isActive ? "bg-primary" : "bg-secondary"}`}
                        >
                            <Text className={`text-sm font-medium ${isActive ? "text-primary-foreground" : "text-muted-foreground"}`}>
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {/* Main Content */}
            <ScrollView className="flex-1 p-4" contentContainerStyle={{ paddingBottom: 24, gap: 12 }}>
                {filteredItems.length === 0 ? (
                    <View className="items-center justify-center py-20 gap-3">
                        <CalendarIcon size={48} color="#94a3b8" opacity={0.5} />
                        <Text className="text-sm text-muted-foreground">
                            {activeFilter === "upcoming" ? "No upcoming items" : activeFilter === "completed" ? "No completed items" : "No schedule items"}
                        </Text>
                    </View>
                ) : (
                    filteredItems.map((item) => {
                        const config = TYPE_CONFIG[item.type] || TYPE_CONFIG.appointment;
                        const Icon = config.icon;
                        const style = config.color;

                        return (
                            <TouchableOpacity
                                key={item.id}
                                onLongPress={() => confirmDelete(item)}
                                className={`bg-card border border-border rounded-xl p-4 shadow-sm ${item.completed ? 'opacity-60' : ''}`}
                            >
                                <View className="flex-row gap-3">
                                    <TouchableOpacity onPress={() => toggleComplete(item)} className="mt-0.5" hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                                        {item.completed ? (
                                            <CheckCircle2 size={20} color="#34d399" />
                                        ) : (
                                            <Circle size={20} color="#94a3b8" />
                                        )}
                                    </TouchableOpacity>

                                    <View className={`w-10 h-10 rounded-lg items-center justify-center border ${style.bg} ${style.border}`}>
                                        <Icon size={20} color={style.iconVal} />
                                    </View>

                                    <View className="flex-1">
                                        <View className="flex-row justify-between items-start">
                                            <View>
                                                <Text className={`text-sm font-semibold leading-tight ${item.completed ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                                                    {item.title}
                                                </Text>
                                                {item.doctor && (
                                                    <Text className="text-xs text-muted-foreground ml-1">{item.doctor}</Text>
                                                )}
                                            </View>
                                            <TouchableOpacity onPress={() => confirmDelete(item)} className="p-1">
                                                <Trash2 size={16} color="#94a3b8" />
                                            </TouchableOpacity>
                                        </View>

                                        <View className="flex-row flex-wrap gap-x-3 gap-y-1 mt-2">
                                            <View className="flex-row items-center gap-1">
                                                <CalendarIcon size={12} color="#94a3b8" />
                                                <Text className="text-[11px] text-muted-foreground">{formatDate(item.date)}</Text>
                                            </View>
                                            <View className="flex-row items-center gap-1">
                                                <Clock size={12} color="#94a3b8" />
                                                <Text className="text-xs text-muted-foreground mr-3">{formatTime(item.time)}</Text>
                                            </View>
                                            {item.location && (
                                                <View className="flex-row items-center gap-1">
                                                    <MapPin size={12} color="#94a3b8" />
                                                    <Text className="text-[11px] text-muted-foreground">{item.location}</Text>
                                                </View>
                                            )}
                                        </View>

                                        {item.notes && (
                                            <View className="flex-row items-start gap-1.5 mt-2 bg-secondary/50 rounded-lg p-2">
                                                <StickyNote size={12} color="#94a3b8" className="mt-0.5" />
                                                <Text className="flex-1 text-[11px] text-muted-foreground leading-relaxed">{item.notes}</Text>
                                            </View>
                                        )}
                                    </View>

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
                        <Text className={`ml-2 font-semibold flex-1 ${typeObj?.color?.text}`}>{typeObj?.label}</Text>
                        <TouchableOpacity onPress={() => setShowAddDialog(false)} className="p-1">
                            <X size={24} color="#64748b" />
                        </TouchableOpacity>
                    </View>
                    <ScrollView className="flex-1 p-4" contentContainerStyle={{ paddingBottom: 40, gap: 16 }}>
                        <View>
                            <Text className="text-sm font-medium mb-1">Title</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                placeholder="e.g. Doctor Visit"
                                placeholderTextColor="#94a3b8"
                                value={newTitle}
                                onChangeText={setNewTitle}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Type</Text>
                            <TouchableOpacity
                                onPress={handleTypeSelectForNew}
                                className="bg-secondary p-3 rounded-md flex-row justify-between items-center"
                            >
                                <Text className="text-foreground capitalize">{newType}</Text>
                            </TouchableOpacity>
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Doctor (optional)</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                placeholder="e.g. Dr. Smith"
                                placeholderTextColor="#94a3b8"
                                value={newDoctor}
                                onChangeText={setNewDoctor}
                            />
                        </View>

                        <View className="flex-row gap-3">
                            <View className="flex-1">
                                <Text className="text-sm font-medium mb-1">Date (YYYY-MM-DD)</Text>
                                <TextInput
                                    className="bg-secondary p-3 rounded-md text-foreground"
                                    value={newDate}
                                    onChangeText={setNewDate}
                                />
                            </View>
                            <View className="flex-1">
                                <Text className="text-sm font-medium mb-1">Time (HH:MM)</Text>
                                <TextInput
                                    className="bg-secondary p-3 rounded-md text-foreground"
                                    value={newTime}
                                    onChangeText={setNewTime}
                                />
                            </View>
                        </View>

                        <View>
                            <Text className="text-sm font-medium mb-1">Location (optional)</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                placeholder="e.g. Medical Center, Room 3"
                                placeholderTextColor="#94a3b8"
                                value={newLocation}
                                onChangeText={setNewLocation}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Notes (optional)</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground min-h-[60px]"
                                placeholder="Any additional notes..."
                                placeholderTextColor="#94a3b8"
                                multiline
                                textAlignVertical="top"
                                value={newNotes}
                                onChangeText={setNewNotes}
                            />
                        </View>

                        <TouchableOpacity
                            onPress={handleAdd}
                            className="bg-primary p-3.5 rounded-md items-center mt-4"
                        >
                            <Text className="text-primary-foreground font-semibold">Add Item</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}
