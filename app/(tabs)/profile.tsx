import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, TextInput, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ChevronLeft, Edit3, Mail, Phone, Calendar, Droplets,
    AlertTriangle, UserCheck, Heart, X
} from 'lucide-react-native';
import { getProfile, updateProfile, DbProfile } from '../../db/profile';
import { useRouter } from 'expo-router';

function formatDOB(dateStr: string) {
    return new Date(dateStr).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
    });
}

function calculateAge(dateStr: string) {
    const dob = new Date(dateStr);
    const diff = Date.now() - dob.getTime();
    return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
}

export default function ProfileScreen() {
    const [profile, setProfile] = useState<DbProfile | null>(null);
    const [showEditDialog, setShowEditDialog] = useState(false);
    const [editForm, setEditForm] = useState<Partial<DbProfile>>({});
    const router = useRouter();

    const loadProfile = async () => {
        try {
            const p = await getProfile();
            setProfile(p);
            if (p) setEditForm(p);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    const handleEdit = async () => {
        try {
            await updateProfile(editForm);
            setShowEditDialog(false);
            loadProfile();
        } catch (e) {
            console.error(e);
        }
    };

    if (!profile) {
        return (
            <View className="flex-1 items-center justify-center bg-background">
                <Text className="text-muted-foreground mt-2">Loading profile...</Text>
            </View>
        );
    }

    return (
        <SafeAreaView className="flex-1 bg-background">
            {/* Header */}
            <View className="flex-row bg-background border-b border-border px-4 py-3 items-center justify-between">
                <View className="flex-row items-center gap-3">
                    <TouchableOpacity onPress={() => router.back()} className="p-1">
                        <ChevronLeft size={24} color="#64748b" />
                    </TouchableOpacity>
                    <Text className="text-lg font-bold text-foreground">My Profile</Text>
                </View>
                <TouchableOpacity
                    onPress={() => setShowEditDialog(true)}
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary"
                >
                    <Edit3 size={16} color="white" />
                    <Text className="text-primary-foreground text-sm font-medium">Edit</Text>
                </TouchableOpacity>
            </View>

            <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }}>
                {/* Avatar & name hero */}
                <View className="items-center py-6 gap-3 bg-card border-b border-border">
                    <View className="relative">
                        {/* The web uses Next/Image, here we just resolve via static require for the demo avatar */}
                        <Image
                            source={require('../../assets/images/profile-avatar.jpg')}
                            className="w-20 h-20 rounded-full border-4 border-primary/20 object-cover"
                        />
                        <View className="absolute bottom-0 right-0 w-5 h-5 bg-green-500 border-2 border-card rounded-full" />
                    </View>
                    <View className="items-center">
                        <Text className="text-xl font-bold text-foreground">{profile.name}</Text>
                        <Text className="text-sm text-muted-foreground">{calculateAge(profile.date_of_birth)} years old</Text>
                    </View>
                </View>

                {/* Personal Info */}
                <View className="p-4">
                    <Text className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-3">
                        Personal Information
                    </Text>
                    <View className="bg-card rounded-xl border border-border">
                        <ProfileRow icon={Mail} label="Email" value={profile.email} isFirst />
                        <ProfileRow icon={Phone} label="Phone" value={profile.phone} />
                        <ProfileRow icon={Calendar} label="Date of Birth" value={formatDOB(profile.date_of_birth)} />
                    </View>
                </View>

                {/* Medical Info */}
                <View className="p-4 pt-0">
                    <Text className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-3">
                        Medical Information
                    </Text>
                    <View className="bg-card rounded-xl border border-border">
                        <ProfileRow icon={Droplets} label="Blood Type" value={profile.blood_type} valueColor="text-red-400" isFirst />
                        <ProfileRow icon={AlertTriangle} label="Allergies" value={profile.allergies} valueColor="text-amber-500" />
                    </View>
                </View>

                {/* Emergency Contact */}
                <View className="p-4 pt-0">
                    <Text className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-3">
                        Emergency Contact
                    </Text>
                    <View className="bg-card rounded-xl border border-border">
                        <ProfileRow icon={UserCheck} label="Contact" value={profile.emergency_contact} isFirst />
                    </View>
                </View>

                {/* Quick Stats */}
                <View className="p-4 pt-0">
                    <Text className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-3">
                        Quick Stats
                    </Text>
                    <View className="flex-row gap-3">
                        <StatCard label="Blood Type" value={profile.blood_type} icon={Droplets} iconBg="bg-red-500/10" iconColor="#f87171" className="flex-1" />
                        <StatCard label="Age" value={`${calculateAge(profile.date_of_birth)}`} icon={Calendar} iconBg="bg-blue-500/10" iconColor="#60a5fa" className="flex-1" />
                        <StatCard label="Status" value="Active" icon={Heart} iconBg="bg-emerald-500/10" iconColor="#34d399" className="flex-1" />
                    </View>
                </View>
            </ScrollView>

            {/* Edit Modal */}
            <Modal visible={showEditDialog} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowEditDialog(false)}>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-card">
                    <View className="flex-row items-center justify-between p-4 border-b border-border">
                        <Text className="text-lg font-semibold text-foreground">Edit Profile</Text>
                        <TouchableOpacity onPress={() => setShowEditDialog(false)} className="p-1">
                            <X size={24} color="#64748b" />
                        </TouchableOpacity>
                    </View>
                    <ScrollView className="flex-1 p-4" contentContainerStyle={{ paddingBottom: 40, gap: 16 }}>
                        <View>
                            <Text className="text-sm font-medium mb-1">Full Name</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.name}
                                onChangeText={(text) => setEditForm({ ...editForm, name: text })}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Email</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.email}
                                onChangeText={(text) => setEditForm({ ...editForm, email: text })}
                                keyboardType="email-address"
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Phone</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.phone}
                                onChangeText={(text) => setEditForm({ ...editForm, phone: text })}
                                keyboardType="phone-pad"
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Date of Birth (YYYY-MM-DD)</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.date_of_birth}
                                onChangeText={(text) => setEditForm({ ...editForm, date_of_birth: text })}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Blood Type</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.blood_type}
                                onChangeText={(text) => setEditForm({ ...editForm, blood_type: text })}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Allergies</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.allergies}
                                onChangeText={(text) => setEditForm({ ...editForm, allergies: text })}
                            />
                        </View>
                        <View>
                            <Text className="text-sm font-medium mb-1">Emergency Contact</Text>
                            <TextInput
                                className="bg-secondary p-3 rounded-md text-foreground"
                                value={editForm.emergency_contact}
                                onChangeText={(text) => setEditForm({ ...editForm, emergency_contact: text })}
                            />
                        </View>

                        <TouchableOpacity
                            onPress={handleEdit}
                            className="bg-primary p-3.5 rounded-md items-center mt-4"
                        >
                            <Text className="text-primary-foreground font-semibold">Save Changes</Text>
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            </Modal>
        </SafeAreaView>
    );
}

function ProfileRow({ icon: Icon, label, value, valueColor, isFirst }: any) {
    return (
        <View className={`flex-row items-center gap-3 px-4 py-3 ${isFirst ? '' : 'border-t border-border'}`}>
            <View className="w-8 h-8 rounded-lg bg-secondary items-center justify-center">
                <Icon size={16} color="#64748b" />
            </View>
            <View className="flex-1">
                <Text className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">{label}</Text>
                <Text className={`text-sm font-medium leading-snug ${valueColor || "text-foreground"}`}>{value}</Text>
            </View>
        </View>
    );
}

function StatCard({ label, value, icon: Icon, iconBg, iconColor, className }: any) {
    return (
        <View className={`bg-card border border-border rounded-xl p-3 items-center gap-2 ${className}`}>
            <View className={`w-8 h-8 rounded-lg items-center justify-center ${iconBg}`}>
                <Icon size={16} color={iconColor} />
            </View>
            <View className="items-center">
                <Text className="text-base font-bold text-foreground">{value}</Text>
                <Text className="text-[10px] text-muted-foreground">{label}</Text>
            </View>
        </View>
    );
}
