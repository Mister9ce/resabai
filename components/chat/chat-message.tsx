import { View, Text, Image } from 'react-native';
import { CheckCheck } from 'lucide-react-native';
import { DbMessage } from '../../db/chat';

export type MessageType = {
    id: string;
    role: 'ai' | 'user';
    text: string;
    image?: string;
    time: string;
};

interface ChatMessageProps {
    message: MessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
    const isAI = message.role === 'ai';

    if (isAI) {
        return (
            <View className="flex-row items-end gap-2.5 max-w-[85%] mr-auto group mb-4">
                <Image
                    source={require('../../assets/images/doctor-avatar.jpg')}
                    className="w-8 h-8 rounded-full border border-border"
                />
                <View className="flex-col gap-1">
                    <View className="bg-card p-3.5 rounded-2xl rounded-bl-sm shadow-sm border border-border">
                        <Text className="text-sm text-card-foreground leading-relaxed">
                            {message.text}
                        </Text>
                    </View>
                    <Text className="text-[10px] text-muted-foreground ml-1">{message.time}</Text>
                </View>
            </View>
        );
    }

    return (
        <View className="flex-row items-end gap-2.5 max-w-[85%] ml-auto justify-end group mb-4">
            <View className="flex-col gap-1 items-end">
                <View className="bg-primary p-3.5 rounded-2xl rounded-br-sm shadow-md">
                    <Text className="text-sm text-primary-foreground leading-relaxed">
                        {message.text}
                    </Text>
                </View>
                {message.image && (
                    <View className="relative overflow-hidden rounded-xl border border-primary/30 mt-1 w-48 aspect-[4/3]">
                        <Image
                            source={{ uri: message.image }}
                            className="w-full h-full"
                            resizeMode="cover"
                        />
                    </View>
                )}
                <View className="flex-row items-center gap-1 mr-1">
                    <Text className="text-[10px] text-muted-foreground">{message.time}</Text>
                    <CheckCheck size={12} color="#64748b" />
                </View>
            </View>
            <Image
                source={require('../../assets/images/user-avatar.jpg')}
                className="w-8 h-8 rounded-full border border-border"
            />
        </View>
    );
}
