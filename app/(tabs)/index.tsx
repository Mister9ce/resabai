import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, StyleSheet, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
    MessageSquare, Calendar, FolderOpen, User, Heart,
    Activity, Bell, ChevronRight, Stethoscope, Settings,
} from 'lucide-react-native';
import { Colors, FontFamily, FontSize, Radius } from '../../lib/theme';

const F = FontFamily;

const QUICK_ACTIONS = [
    { label: 'Consult AI', icon: MessageSquare, href: '/chat', color: Colors.primary, bg: Colors.primaryLight },
    { label: 'Schedule', icon: Calendar, href: '/schedule', color: Colors.secondary, bg: Colors.secondaryLight },
    { label: 'Records', icon: FolderOpen, href: '/records', color: Colors.primary, bg: Colors.primaryLight },
    { label: 'Profile', icon: User, href: '/profile', color: Colors.secondary, bg: Colors.secondaryLight },
];

const HEALTH_TIPS = [
    { title: 'Stay Hydrated', body: 'Drink at least 8 glasses of water daily to maintain energy and organ function.', icon: Activity },
    { title: 'Regular Check-ups', body: 'Schedule routine health screenings to catch potential issues early.', icon: Stethoscope },
    { title: 'Sleep Well', body: 'Aim for 7–9 hours of quality sleep each night for optimal recovery and mood.', icon: Bell },
];

export default function HomeScreen() {
    const router = useRouter();

    return (
        <SafeAreaView style={s.safe}>
            <StatusBar barStyle="light-content" backgroundColor={Colors.fg} translucent={false} />
            <ScrollView contentContainerStyle={{ paddingBottom: 36 }} showsVerticalScrollIndicator={false}>

                {/* ── Hero Banner ── */}
                <View style={s.hero}>
                    <View style={{ flex: 1 }}>
                        <Text style={s.heroGreeting}>Good day 👋</Text>
                        <Text style={s.heroTitle}>ResabAI</Text>
                        <Text style={s.heroSub}>Your intelligent health companion.{'\n'}Ask anything, track everything.</Text>
                    </View>
                    <View style={s.avatarWrap}>
                        <Image
                            source={require('../../assets/images/doctor-avatar.jpg')}
                            style={{ width: '100%', height: '100%' }}
                            resizeMode="cover"
                        />
                        {/* Green online dot */}
                        <View style={s.onlineDot} />
                    </View>
                </View>

                {/* ── AI Status CTA ── */}
                <View style={s.ctaWrap}>
                    <TouchableOpacity
                        onPress={() => router.push('/chat')}
                        style={s.ctaBtn}
                        activeOpacity={0.85}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={s.pulseDot} />
                            <Text style={s.ctaBtnText}>Medical Assistant — Online</Text>
                        </View>
                        <ChevronRight size={18} color={Colors.fg} />
                    </TouchableOpacity>
                </View>

                {/* ── Quick Actions ── */}
                <View style={s.section}>
                    <Text style={s.sectionLabel}>QUICK ACCESS</Text>
                    <View style={s.grid}>
                        {QUICK_ACTIONS.map(action => {
                            const Icon = action.icon;
                            return (
                                <TouchableOpacity
                                    key={action.label}
                                    onPress={() => router.push(action.href as any)}
                                    activeOpacity={0.75}
                                    style={s.card}>
                                    <View style={[s.cardIcon, { backgroundColor: action.bg }]}>
                                        <Icon size={22} color={action.color} />
                                    </View>
                                    <Text style={s.cardLabel}>{action.label}</Text>
                                    <ChevronRight size={14} color={Colors.fgLight} style={{ marginTop: 4 }} />
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>

                {/* ── Health Tips ── */}
                <View style={s.section}>
                    <Text style={s.sectionLabel}>HEALTH TIPS</Text>
                    {HEALTH_TIPS.map(tip => {
                        const Icon = tip.icon;
                        return (
                            <View key={tip.title} style={s.tipRow}>
                                <View style={[s.cardIcon, { backgroundColor: Colors.primaryLight, width: 40, height: 40, borderRadius: 12 }]}>
                                    <Icon size={18} color={Colors.primary} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.tipTitle}>{tip.title}</Text>
                                    <Text style={s.tipBody}>{tip.body}</Text>
                                </View>
                            </View>
                        );
                    })}
                </View>

                {/* ── Disclaimer ── */}
                <View style={s.disclaimer}>
                    <Heart size={14} color={Colors.primary} style={{ marginTop: 1 }} />
                    <Text style={s.disclaimerText}>
                        ResabAI provides general health information only. Always consult a qualified medical professional.
                    </Text>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
}

const s = StyleSheet.create({
    safe: { flex: 1, backgroundColor: Colors.surface },

    // Hero
    hero: {
        backgroundColor: Colors.fg,
        paddingHorizontal: 24, paddingTop: 28, paddingBottom: 28,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    },
    heroGreeting: { color: Colors.fgMuted, fontSize: FontSize.sm, fontFamily: F.regular, marginBottom: 4 },
    heroTitle: { color: Colors.bg, fontSize: FontSize.xxl, fontFamily: F.bold, marginBottom: 6 },
    heroSub: { color: '#94a3b8', fontSize: FontSize.sm, fontFamily: F.regular, lineHeight: 20 },
    avatarWrap: {
        width: 72, height: 72, borderRadius: 36,
        overflow: 'hidden', borderWidth: 3, borderColor: Colors.primary,
        position: 'relative',
    },
    onlineDot: {
        position: 'absolute', bottom: 3, right: 3,
        width: 12, height: 12, borderRadius: 6,
        backgroundColor: Colors.primary, borderWidth: 2, borderColor: Colors.fg,
    },

    // CTA
    ctaWrap: { paddingHorizontal: 20, paddingTop: 18 },
    ctaBtn: {
        backgroundColor: Colors.bg,
        borderRadius: Radius.lg, paddingHorizontal: 18, paddingVertical: 14,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderWidth: 2, borderColor: Colors.primary,
        shadowColor: Colors.primary, shadowOpacity: 0.12, shadowRadius: 8, elevation: 2,
    },
    ctaBtnText: { color: Colors.fg, fontFamily: F.bold, fontSize: FontSize.base },
    pulseDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },

    // Section
    section: { paddingHorizontal: 20, paddingTop: 28 },
    sectionLabel: {
        fontSize: FontSize.xs, fontFamily: F.bold, color: Colors.fgLight,
        letterSpacing: 1.2, marginBottom: 14,
    },

    // Action grid
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    card: {
        width: '47%', backgroundColor: Colors.bg,
        borderRadius: Radius.lg, padding: 16,
        borderWidth: 1, borderColor: Colors.border,
        shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, elevation: 1,
    },
    cardIcon: {
        width: 48, height: 48, borderRadius: Radius.md,
        alignItems: 'center', justifyContent: 'center', marginBottom: 12,
    },
    cardLabel: { fontSize: FontSize.base, fontFamily: F.bold, color: Colors.fg },

    // Tip rows
    tipRow: {
        flexDirection: 'row', gap: 14, alignItems: 'flex-start',
        backgroundColor: Colors.bg, borderRadius: Radius.lg, padding: 16,
        borderWidth: 1, borderColor: Colors.border, marginBottom: 10,
    },
    tipTitle: { fontSize: FontSize.base, fontFamily: F.bold, color: Colors.fg, marginBottom: 4 },
    tipBody: { fontSize: FontSize.sm, fontFamily: F.regular, color: Colors.fgMuted, lineHeight: 20 },

    // Disclaimer
    disclaimer: {
        marginHorizontal: 20, marginTop: 20, flexDirection: 'row', gap: 10,
        backgroundColor: Colors.primaryLight, borderRadius: Radius.md,
        padding: 14, borderWidth: 1, borderColor: Colors.primary + '40',
    },
    disclaimerText: { fontSize: 12, fontFamily: F.regular, color: Colors.fg, lineHeight: 18, flex: 1 },
});
