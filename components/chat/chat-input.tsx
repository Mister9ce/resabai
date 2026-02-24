import { useState } from 'react';
import { View, TextInput, TouchableOpacity, Image, Text } from 'react-native';
import { ImagePlus, Mic, ArrowUp, X } from 'lucide-react-native';

interface ChatInputProps {
    onSend: (text: string, image?: string) => void;
    isLoading: boolean;
}

export function ChatInput({ onSend, isLoading }: ChatInputProps) {
    const [text, setText] = useState('');
    const [imagePreview, setImagePreview] = useState<string | null>(null);

    const handleSend = () => {
        const trimmed = text.trim();
        if (!trimmed && !imagePreview) return;
        onSend(trimmed, imagePreview || undefined);
        setText('');
        setImagePreview(null);
    };

    const handleImageSelect = () => {
        // In a real app we would use expo-image-picker here.
        // Simulating an image attachment for UI purposes
        setImagePreview("https://via.placeholder.com/150");
    };

    const canSend = text.trim().length > 0 || imagePreview;

    return (
        <View className="bg-card border-t border-border p-3 pb-6 z-20">
            {imagePreview && (
                <View className="mb-2 flex-row items-center gap-2 px-1">
                    <View className="relative w-16 h-16 rounded-lg overflow-hidden border border-border">
                        <Image source={{ uri: imagePreview }} className="w-full h-full" resizeMode="cover" />
                        <TouchableOpacity
                            onPress={() => setImagePreview(null)}
                            className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-destructive text-primary-foreground rounded-full justify-center items-center"
                        >
                            <X size={12} color="white" />
                        </TouchableOpacity>
                    </View>
                    <Text className="text-xs text-muted-foreground">Image attached</Text>
                </View>
            )}
            <View className="flex-row items-end gap-2 w-full">
                <TouchableOpacity
                    onPress={handleImageSelect}
                    className="p-2.5 rounded-full text-muted-foreground mb-1"
                >
                    <ImagePlus size={24} color="#64748b" />
                </TouchableOpacity>

                <View className="flex-1 bg-secondary rounded-2xl min-h-[44px]">
                    <TextInput
                        className="w-full py-3 px-4 text-sm text-foreground mb-[-2] h-auto"
                        placeholder="Type a message..."
                        placeholderTextColor="#94a3b8"
                        multiline
                        value={text}
                        onChangeText={setText}
                        editable={!isLoading}
                    />
                </View>

                <TouchableOpacity
                    className="w-11 h-11 justify-center items-center rounded-full bg-secondary text-muted-foreground mb-1"
                >
                    <Mic size={24} color="#64748b" />
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleSend}
                    disabled={!canSend || isLoading}
                    className={`w-11 h-11 justify-center items-center rounded-full shadow-md mb-1 ${canSend && !isLoading ? 'bg-primary' : 'bg-primary/50'
                        }`}
                >
                    <ArrowUp size={20} color="white" />
                </TouchableOpacity>
            </View>
            <View className="items-center mt-2">
                <Text className="text-[10px] text-muted-foreground">
                    AI can make mistakes. Please consult a real doctor for emergencies.
                </Text>
            </View>
        </View>
    );
}
