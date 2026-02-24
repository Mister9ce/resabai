import { useEffect } from "react";
import { Stack } from "expo-router";
import { initDatabase } from "../db";
import "../global.css";
import { View, Text, ActivityIndicator, Platform, StatusBar as RNStatusBar } from "react-native";
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';

import { useConversationStore } from '../lib/state/ConversationStore';
import { useRagStore } from '../lib/rag/RagStore';
import { registerAllTools } from '../lib/agent/tools';
import { Colors } from '../lib/theme';

export default function RootLayout() {
    const [fontsLoaded] = useFonts({
        DMSans_400Regular,
        DMSans_500Medium,
        DMSans_700Bold,
    });

    const initConvDB = useConversationStore(s => s.initDB);
    const initRagDB = useRagStore(s => s.initDB);

    useEffect(() => {
        // Force Android status bar to dark background immediately
        if (Platform.OS === 'android') {
            RNStatusBar.setBackgroundColor(Colors.fg);
            RNStatusBar.setBarStyle('light-content');
            RNStatusBar.setTranslucent(false);
        }
        async function setupAll() {
            try { registerAllTools(); } catch (e) { console.warn('Tool registration failed:', e); }
            await Promise.allSettled([
                initDatabase().catch(e => console.warn('Main DB init failed:', e)),
                initConvDB().catch(e => console.warn('Conversation DB init failed:', e)),
                initRagDB().catch(e => console.warn('RAG DB init failed:', e)),
            ]);
        }
        setupAll();
    }, []);

    if (!fontsLoaded) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.fg }}>
                <StatusBar style="light" />
                <View style={{
                    width: 80, height: 80, borderRadius: 24,
                    backgroundColor: Colors.primary,
                    alignItems: 'center', justifyContent: 'center', marginBottom: 24,
                }}>
                    <Text style={{ color: '#fff', fontSize: 32, fontWeight: '800' }}>R</Text>
                </View>
                <Text style={{ color: Colors.bg, fontSize: 24, fontWeight: '700', marginBottom: 6 }}>ResabAI</Text>
                <Text style={{ color: Colors.fgMuted, fontSize: 14, marginBottom: 32 }}>Your Medical Assistant</Text>
                <ActivityIndicator color={Colors.primary} size="small" />
            </View>
        );
    }

    return (
        <SafeAreaProvider>
            {/* expo-status-bar handles iOS; RNStatusBar.set* above handles Android */}
            <StatusBar style="light" backgroundColor={Colors.fg} translucent={false} />
            <Stack>
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            </Stack>
        </SafeAreaProvider>
    );
}
