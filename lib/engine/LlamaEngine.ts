import { create } from 'zustand';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

// Lazy-load llama.rn to avoid web crashes
const getLlamaRn = () => {
    if (Platform.OS === 'web') return null;
    try { return require('llama.rn'); }
    catch (e) { console.warn('llama.rn not available:', e); return null; }
};

export interface ModelInfo {
    name: string;
    filePath: string;
    sizeBytes?: number;
    mmprojPath?: string;  // Multimodal projector — required for vision models
}

export interface LlamaLoadParams {
    n_ctx: number;
    n_threads: number;
    n_batch: number;
    n_gpu_layers: number;
}

export interface CompletionParams {
    temperature: number;
    top_k: number;
    top_p: number;
    min_p: number;
    max_tokens?: number;
    repeat_penalty: number;
    seed: number;
    stop?: string[];
    /** Pass image URIs for multimodal vision models (requires mmproj loaded) */
    imageUris?: string[];
}

export interface LlamaEngineState {
    context: any | undefined;
    model: ModelInfo | undefined;
    loadProgress: number;
    isLoading: boolean;
    isGenerating: boolean;
    isMultimodal: boolean;   // true when mmproj was loaded alongside the model

    load: (model: ModelInfo, params: LlamaLoadParams) => Promise<void>;
    unload: () => Promise<void>;
    completion: (
        prompt: string,
        params: CompletionParams,
        onToken: (token: string) => void
    ) => Promise<string>;
    stopCompletion: () => Promise<void>;
    setLoadProgress: (p: number) => void;
}

export const useLlamaEngine = create<LlamaEngineState>((set, get) => ({
    context: undefined,
    model: undefined,
    loadProgress: 0,
    isLoading: false,
    isGenerating: false,
    isMultimodal: false,

    setLoadProgress: (p: number) => set({ loadProgress: p }),

    load: async (model: ModelInfo, params: LlamaLoadParams) => {
        const llamaRn = getLlamaRn();
        if (!llamaRn) {
            console.warn('[LlamaEngine] llama.rn unavailable on this platform');
            return;
        }

        const existing = get().context;
        if (existing) {
            await existing.release();
            set({ context: undefined, model: undefined, isMultimodal: false });
        }

        set({ isLoading: true, loadProgress: 0 });

        try {
            const initParams: any = {
                model: model.filePath,
                n_ctx: params.n_ctx,
                n_threads: params.n_threads,
                n_batch: params.n_batch,
                n_gpu_layers: params.n_gpu_layers,
                use_mlock: true,
                use_mmap: true,
            };

            // Attach mmproj for vision/multimodal models
            if (model.mmprojPath) {
                initParams.mmproj = model.mmprojPath;
                console.log('[LlamaEngine] Loading with mmproj (vision mode):', model.mmprojPath);
            }

            const context = await llamaRn.initLlama(
                initParams,
                (progress: number) => {
                    if (progress % 5 === 0) get().setLoadProgress(progress);
                }
            );

            set({
                context,
                model,
                isLoading: false,
                loadProgress: 100,
                isMultimodal: !!model.mmprojPath,
            });
        } catch (e) {
            set({ isLoading: false, loadProgress: 0 });
            throw e;
        }
    },

    unload: async () => {
        const context = get().context;
        if (context) await context.release();
        set({ context: undefined, model: undefined, loadProgress: 0, isMultimodal: false });
    },

    completion: async (
        prompt: string,
        params: CompletionParams,
        onToken: (token: string) => void
    ): Promise<string> => {
        const context = get().context;
        if (!context) throw new Error('No model loaded. Please load a GGUF model first.');

        set({ isGenerating: true });

        try {
            const completionParams: any = {
                prompt,
                n_predict: params.max_tokens ?? 512,
                temperature: params.temperature,
                top_k: params.top_k,
                top_p: params.top_p,
                min_p: params.min_p,
                repeat_penalty: params.repeat_penalty,
                seed: params.seed,
                stop: params.stop ?? [
                    // Universal EOS tokens
                    '</s>', '<|end|>', '<|im_end|>', '[/INST]', '<|eot_id|>',
                    // Gemma / MedGemma turn tokens
                    '<end_of_turn>', '<start_of_turn>user', '<start_of_turn>model',
                    // Self-continuation guard (any format)
                    '\nUser:', '\nHuman:', '\nAssistant:',
                    'User:', 'Human:',
                ],
                emit_partial_completion: true,
            };

            // Multimodal image injection
            // llama.rn expects: image_data: [{ data: base64String, id: 1 }]
            // and the prompt should contain <image> token where the image goes
            if (params.imageUris && params.imageUris.length > 0 && get().isMultimodal) {
                const imageDataArr: Array<{ data: string; id: number }> = [];
                for (let i = 0; i < params.imageUris.length; i++) {
                    try {
                        const base64 = await FileSystem.readAsStringAsync(params.imageUris[i], {
                            encoding: FileSystem.EncodingType?.Base64 ?? 'base64',
                        });
                        imageDataArr.push({ data: base64, id: i + 1 });
                    } catch (e) {
                        console.warn('[LlamaEngine] Failed to read image:', e);
                    }
                }
                if (imageDataArr.length > 0) {
                    completionParams.image_data = imageDataArr;
                }
            } else if (params.imageUris && params.imageUris.length > 0 && !get().isMultimodal) {
                console.warn('[LlamaEngine] Image provided but no mmproj loaded. Vision disabled. Load a mmproj file alongside the model.');
            }

            const { text } = await context.completion(
                completionParams,
                (data: { token: string }) => onToken(data.token)
            );
            return text;
        } finally {
            set({ isGenerating: false });
        }
    },

    stopCompletion: async () => {
        const context = get().context;
        if (context) await context.stopCompletion();
        set({ isGenerating: false });
    },
}));
