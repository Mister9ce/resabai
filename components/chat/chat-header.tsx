import { View, Text, Image, TouchableOpacity, Alert } from 'react-native';
import { ChevronLeft, Lock, Trash2, Download, Search, BellOff, Flag, MoreVertical } from 'lucide-react-native';
import { useRouter } from 'expo-router';

// Dropdown is hard to style natively without a specific library, so we implement an Alert-based ActionSheet for the options to keep it simple and native
interface ChatHeaderProps {
    onClearChat?: () => void;
    onExportChat?: () => void;
    onSearchToggle?: () => void;
    onMuteToggle?: () => void;
    isMuted?: boolean;
}

export function ChatHeader({
    onClearChat,
    onExportChat,
    onSearchToggle,
    onMuteToggle,
    isMuted = false,
}: ChatHeaderProps) {
    const router = useRouter();

    const handleMoreOptions = () => {
        Alert.alert(
            "Options",
            "Manage Conversation",
            [
                { text: "Search Messages", onPress: onSearchToggle },
                { text: "Export Chat", onPress: onExportChat },
                { text: isMuted ? "Unmute Notifications" : "Mute Notifications", onPress: onMuteToggle },
                { text: "Report Issue", onPress: () => console.log("Report Issue") }, // mailto doesn't work out of the box in Expo without Linking
                {
                    text: "Clear Chat", onPress: () => {
                        Alert.alert("Clear Chat", "Are you sure you want to delete all messages?", [
                            { text: "Cancel", style: "cancel" },
                            { text: "Clear", onPress: onClearChat, style: "destructive" }
                        ]);
                    }, style: "destructive"
                },
                { text: "Cancel", style: "cancel" }
            ]
        );
    };

    return (
        <View className="flex-row bg-background border-b border-border z-10 px-4 py-3 items-center justify-between">
            <View className="flex-row items-center gap-3">
                <TouchableOpacity
                    onPress={() => router.back()}
                    className="text-muted-foreground transition-colors p-1"
                >
                    <ChevronLeft size={24} color="#64748b" />
                </TouchableOpacity>
                <View style={{ position: 'relative' }}>
                    <Image
                        source={require('../../assets/images/doctor-avatar.jpg')}
                        style={{ width: 36, height: 36, borderRadius: 18 }}
                    />
                    <View style={{ position: 'absolute', bottom: 0, right: 0, width: 10, height: 10, borderRadius: 5, backgroundColor: '#22c55e', borderWidth: 2, borderColor: '#ffffff' }} />
                </View>
                <View className="flex-col">
                    <Text className="text-base font-bold text-foreground">Medical Assistant</Text>
                    <View className="flex-row items-center gap-1">
                        <Text className="text-xs text-green-500 font-medium">Online</Text>
                        <Text className="text-[10px] text-muted-foreground mr-1">  </Text>
                        <View className="bg-secondary px-1.5 py-0.5 rounded flex-row items-center gap-0.5">
                            <Lock size={10} color="#64748b" />
                            <Text className="text-[10px] text-muted-foreground ml-1">HIPAA</Text>
                        </View>
                    </View>
                </View>
            </View>

            <TouchableOpacity
                onPress={handleMoreOptions}
                className="p-2 rounded-full flex-row text-muted-foreground"
            >
                <MoreVertical size={20} color="#64748b" />
            </TouchableOpacity>
        </View>
    );
}
