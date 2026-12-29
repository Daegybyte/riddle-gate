// Ollama runs AI models on the player's own computer. Brave needs it, because Brave leaves out
// Chrome's built-in AI. It also helps where a computer can't run Chrome's AI.

const OLLAMA = "http://127.0.0.1:11434";
export const OLLAMA_PERMISSION = { origins: [`${OLLAMA}/*`] };

/** Models on this computer. Ollama can also list cloud models, which would send guesses away. */
export async function listModels() {
  const response = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(2_000) });
  if (response.status === 403) throw new NotAllowed();
  const { models } = await response.json();
  const canChat = (m) => !m.capabilities?.length || m.capabilities.includes("completion");
  return models.filter((m) => canChat(m) && !m.remote_host && !/cloud$/.test(m.name)).map((m) => m.name);
}

/** The chosen model if Ollama is running and still has it, otherwise null. */
export async function readyOllamaModel() {
  const { ollamaModel } = await chrome.storage.local.get({ ollamaModel: null });
  if (!ollamaModel) return null;
  const models = await listModels().catch(() => []);
  return models.includes(ollamaModel) ? ollamaModel : null;
}

/** Saves the model to use (the first one by default). Returns null, or what went wrong. */
export async function connectOllama(name) {
  try {
    const model = name ?? (await listModels())[0];
    if (!model) return "no-models";
    // Ollama checks who is asking on requests like this one, so it proves the game will work.
    await post("/api/show", { model }, 5_000);
    await chrome.storage.local.set({ ollamaModel: model });
    return null;
  } catch (error) {
    return error instanceof NotAllowed ? "not-allowed" : "not-running";
  }
}

export const askOllama = (model) => async (system, request, schema, timeoutMs) => {
  const messages = [{ role: "system", content: system }, { role: "user", content: request }];
  const reply = await post("/api/chat", { model, messages, format: schema, stream: false }, timeoutMs);
  return JSON.parse(reply.message.content);
};

class NotAllowed extends Error {}

async function post(path, body, timeoutMs) {
  const response = await fetch(OLLAMA + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (response.status === 403) throw new NotAllowed();
  if (!response.ok) throw new Error(`Ollama answered ${response.status}`);
  return response.json();
}
