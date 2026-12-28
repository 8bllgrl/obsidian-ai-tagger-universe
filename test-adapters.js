// Run with: node test-adapters.js
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { buildSync } = require("esbuild");

const code = buildSync({
    stdin: {
        contents: `
            export { createAdapter } from './src/services/adapters/index';
            export { SiliconflowAdapter } from './src/services/adapters/siliconflowAdapter';
        `,
        resolveDir: __dirname,
    },
    bundle: true,
    platform: "browser",
    format: "cjs",
    external: ["obsidian"],
    write: false,
}).outputFiles[0].text;

const obsidian = new Proxy({}, { get: () => class {} });
const context = {
    module: { exports: {} },
    require: (name) => {
        assert.equal(name, "obsidian");
        return obsidian;
    },
    URL,
    Error,
    console,
};
context.window = context;
vm.runInNewContext(code, context);

const { createAdapter, SiliconflowAdapter } = context.module.exports;

const mockJsonContent = JSON.stringify({
    matchedTags: ["existing"],
    newTags: ["generated"],
});

const openAiStylePayload = {
    choices: [{ message: { content: mockJsonContent } }],
};

const cases = [
    ["openai", openAiStylePayload],
    ["gemini", openAiStylePayload],
    ["deepseek", openAiStylePayload],
    ["aliyun", openAiStylePayload],
    ["groq", openAiStylePayload],
    ["openrouter", openAiStylePayload],
    ["requesty", openAiStylePayload],
    ["grok", openAiStylePayload],
    ["mistral", openAiStylePayload],
    ["glm", openAiStylePayload],
    ["mimo", openAiStylePayload],
    ["minimax", openAiStylePayload],
    ["openai-compatible", openAiStylePayload],
    ["claude", { content: [{ text: mockJsonContent }] }],
    ["vertex", { predictions: [{ candidates: [{ content: mockJsonContent }] }] }],
    ["bedrock", { completion: mockJsonContent }],
    ["cohere", { text: mockJsonContent }],
];

function checkAdapter(name, adapter, payload) {
    const path = adapter.provider?.responseFormat?.path;
    assert.ok(
        Array.isArray(path) && path.length > 0,
        `${name}: expected non-empty responseFormat.path array, got ${JSON.stringify(path)}`,
    );

    const parsed = JSON.parse(JSON.stringify(adapter.parseResponse(payload) ?? null));
    const serialized = JSON.stringify(parsed ?? "");

    assert.ok(
        parsed && serialized.includes("existing") && serialized.includes("generated"),
        `${name}: parsed output did not contain expected tag values. Got: ${serialized}`,
    );
}

for (const [type, payload] of cases) {
    const adapter = createAdapter(type, {
        endpoint: "https://example.com",
        apiKey: "test-key",
        modelName: "test-model",
    });
    checkAdapter(type, adapter, payload);
}

// SiliconFlow is not yet in createAdapter()'s switch
checkAdapter(
    "siliconflow",
    new SiliconflowAdapter({
        endpoint: "https://api.siliconflow.cn",
        apiKey: "test-key",
        modelName: "test-model",
    }),
    openAiStylePayload,
);

console.log(`Adapter response parsing checks passed (${cases.length + 1} adapters).`);