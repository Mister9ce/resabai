import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface InferenceParams {
    temperature: number;
    top_k: number;
    top_p: number;
    min_p: number;
    max_tokens: number;
    repeat_penalty: number;
    seed: number;
    n_threads: number;
    n_ctx: number;
    n_gpu_layers: number;
}

export const DEFAULT_INFERENCE_PARAMS: InferenceParams = {
    temperature: 0.7,
    top_k: 40,
    top_p: 0.9,
    min_p: 0.05,
    max_tokens: 512,
    repeat_penalty: 1.1,
    seed: -1,
    n_threads: 4,
    n_ctx: 4096,
    n_gpu_layers: 0,
};

export const DEFAULT_SYSTEM_PROMPT = `You are ResabAI, a knowledgeable and compassionate AI medical assistant. 
You help users understand their symptoms, manage health information, and navigate medical topics.
Always advise consulting a qualified medical professional for diagnosis and treatment decisions.
Today's date: {DATE}
{MEMORIES}
Respond clearly, concisely, and in plain language. Be warm and supportive.`;

export interface ActiveModel {
    name: string;
    filePath: string;
    sizeBytes?: number;
}

interface SettingsState {
    inferenceParams: InferenceParams;
    systemPrompt: string;
    activeModel: ActiveModel | null;
    ragEnabled: boolean;
    agentEnabled: boolean;
    memoryEnabled: boolean;

    setInferenceParams: (params: Partial<InferenceParams>) => void;
    setSystemPrompt: (prompt: string) => void;
    setActiveModel: (model: ActiveModel | null) => void;
    setRagEnabled: (enabled: boolean) => void;
    setAgentEnabled: (enabled: boolean) => void;
    setMemoryEnabled: (enabled: boolean) => void;
    resetParams: () => void;

    getBuiltSystemPrompt: (memories?: string) => string;
}

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set, get) => ({
            inferenceParams: DEFAULT_INFERENCE_PARAMS,
            systemPrompt: DEFAULT_SYSTEM_PROMPT,
            activeModel: null,
            ragEnabled: true,
            agentEnabled: true,
            memoryEnabled: true,

            setInferenceParams: (params) =>
                set((s) => ({ inferenceParams: { ...s.inferenceParams, ...params } })),

            setSystemPrompt: (prompt) => set({ systemPrompt: prompt }),

            setActiveModel: (model) => set({ activeModel: model }),

            setRagEnabled: (enabled) => set({ ragEnabled: enabled }),
            setAgentEnabled: (enabled) => set({ agentEnabled: enabled }),
            setMemoryEnabled: (enabled) => set({ memoryEnabled: enabled }),

            resetParams: () => set({ inferenceParams: DEFAULT_INFERENCE_PARAMS }),

            getBuiltSystemPrompt: (memories?: string) => {
                const now = new Date().toLocaleDateString('en-US', {
                    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                });
                const memBlock = memories
                    ? `\n[User context from memory]\n${memories}\n`
                    : '';
                return get().systemPrompt
                    .replace('{DATE}', now)
                    .replace('{MEMORIES}', memBlock);
            },
        }),
        {
            name: 'resabai-settings',
            storage: createJSONStorage(() => AsyncStorage),
        }
    )
);
