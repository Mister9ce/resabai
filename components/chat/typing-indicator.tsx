import { View, Text, Image, ActivityIndicator } from 'react-native';

export function TypingIndicator() {
    return (
        <View className="flex-row items-end gap-2.5 max-w-[85%] mr-auto mb-4">
            <View className="w-8 h-8 rounded-full bg-card border border-border overflow-hidden">
                <Image
                    source={require('../../assets/images/doctor-avatar.jpg')}
                    className="w-full h-full"
                />
            </View>
            <View className="flex-col gap-1">
                <View className="bg-card p-3.5 rounded-2xl rounded-bl-sm shadow-sm border border-border flex-row items-center gap-2">
                    <ActivityIndicator size="small" color="#0f172a" />
                    <Text className="text-sm text-muted-foreground ml-2">Analyzing...</Text>
                </View>
            </View>
        </View>
    );
}
