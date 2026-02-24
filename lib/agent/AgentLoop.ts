/**
 * AgentLoop — parse-after-generation tool calling
 *
 * How it works:
 * 1. The system prompt instructs the model to emit tool calls as JSON blocks
 *    in a specific, predictable format.
 * 2. After each completion, we scan the output for JSON tool-call blocks.
 * 3. If found, we execute the tools and feed the results back as a new prompt.
 * 4. We loop until no more tool calls are found (max 5 rounds).
 *
 * This approach works with ANY instruction-following GGUF model regardless of
 * whether it was trained with native function-calling support.
 */

export interface RegisteredTool {
    name: string;
    description: string;
    parameters: Record<string, any>;
    execute: (params: Record<string, any>) => Promise<string>;
}

const toolRegistry: Map<string, RegisteredTool> = new Map();

export function registerTool(tool: RegisteredTool) {
    toolRegistry.set(tool.name, tool);
    console.log('[AgentLoop] Registered tool:', tool.name);
}

export function clearTools() { toolRegistry.clear(); }

// ── Tool prompt injected into system prompt ───────────────────────────────────
export function buildToolsPrompt(): string {
    if (toolRegistry.size === 0) return '';

    const toolDefs = Array.from(toolRegistry.values()).map(t => {
        const params = Object.entries(t.parameters)
            .map(([k, v]: any) => `  - ${k} (${v.type}${v.required ? ', required' : ''}): ${v.description}`)
            .join('\n');
        return `### ${t.name}\n${t.description}\nParameters:\n${params || '  (none)'}`;
    }).join('\n\n');

    return `

## Available Tools
You have access to the following tools. When you need to use a tool, output ONLY a JSON block in this exact format and nothing else:

\`\`\`tool_call
{"tool": "<tool_name>", "params": {<parameters as JSON>}}
\`\`\`

After the tool executes, you will receive the result and can continue your response. Only call one tool at a time. After receiving the result, provide a friendly natural-language response.

${toolDefs}`;
}

// ── JSON tool-call parser ─────────────────────────────────────────────────────
interface ParsedToolCall {
    tool: string;
    params: Record<string, any>;
}

function parseToolCall(text: string): ParsedToolCall | null {
    // Primary: fenced ```tool_call ... ``` block
    const fenced = text.match(/```tool_call\s*([\s\S]*?)```/);
    if (fenced) {
        try {
            const parsed = JSON.parse(fenced[1].trim());
            if (parsed.tool && typeof parsed.tool === 'string') {
                return { tool: parsed.tool, params: parsed.params ?? {} };
            }
        } catch { /* fall through */ }
    }

    // Fallback: bare JSON object containing a "tool" key anywhere in the response
    const jsonMatch = text.match(/\{\s*"tool"\s*:\s*"[^"]+"/);
    if (jsonMatch) {
        try {
            // Find the full balanced JSON object
            const startIdx = text.indexOf(jsonMatch[0]);
            let depth = 0, end = startIdx;
            for (let i = startIdx; i < text.length; i++) {
                if (text[i] === '{') depth++;
                else if (text[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
            }
            const jsonStr = text.slice(startIdx, end + 1);
            const parsed = JSON.parse(jsonStr);
            if (parsed.tool && typeof parsed.tool === 'string') {
                return { tool: parsed.tool, params: parsed.params ?? {} };
            }
        } catch { /* ignore */ }
    }

    return null;
}

async function executeTool(call: ParsedToolCall): Promise<string> {
    const tool = toolRegistry.get(call.tool);
    if (!tool) return `❌ Unknown tool: "${call.tool}". Available: ${[...toolRegistry.keys()].join(', ')}`;
    try {
        return await tool.execute(call.params);
    } catch (e) {
        return `❌ Tool "${call.tool}" failed: ${String(e)}`;
    }
}

/**
 * Run the agentic loop.
 *
 * @param buildPrompt  - Function that takes conversation history + optional
 *                       tool result message and returns a full prompt string.
 * @param doCompletion - Async function that calls LlamaEngine completion and
 *                       returns the full generated text.
 * @param maxRounds    - Max tool-call rounds before stopping.
 */
export async function runAgentLoop(
    buildPrompt: () => string,
    doCompletion: (prompt: string) => Promise<string>,
    onBetweenRounds?: () => void,
    maxRounds = 5,
): Promise<string> {
    if (toolRegistry.size === 0) {
        return doCompletion(buildPrompt());
    }

    let prompt = buildPrompt();
    let lastText = '';
    let extraContext = '';
    // Collect all tool_call blocks to prepend to the final committed message
    const collectedToolBlocks: string[] = [];

    for (let round = 0; round < maxRounds; round++) {
        const fullPrompt = extraContext
            ? prompt + extraContext
            : prompt;

        const text = await doCompletion(fullPrompt);
        lastText = text;

        const call = parseToolCall(text);
        if (!call) break; // No tool call — this is the final answer

        // Extract the raw tool_call block to preserve it in the stored message
        const blockMatch = text.match(/```tool_call[\s\S]*?```/);
        if (blockMatch) collectedToolBlocks.push(blockMatch[0]);

        console.log(`[AgentLoop] Round ${round + 1}: calling tool "${call.tool}" with`, call.params);
        const result = await executeTool(call);
        console.log(`[AgentLoop] Tool result:`, result);

        // Signal between rounds — lets the UI reset streaming display
        onBetweenRounds?.();

        const stripped = text.replace(/```tool_call[\s\S]*?```/g, '').trim();
        extraContext += `\nAssistant: ${stripped}\nTool result for ${call.tool}: ${result}\nAssistant:`;
    }

    // Return: all tool_call blocks (for chip rendering) + final answer text
    // The ToolCallChip renderer will detect and display the blocks as chips
    const prefix = collectedToolBlocks.length > 0
        ? collectedToolBlocks.join('\n') + '\n'
        : '';
    return prefix + lastText;
}
