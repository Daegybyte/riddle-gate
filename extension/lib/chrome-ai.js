// The AI built into Chrome. It is free and runs on this computer, so nothing is sent anywhere.
// It needs a fairly powerful computer: https://developer.chrome.com/docs/ai/get-started

const ENGLISH = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
};

/** "available", "downloadable", "downloading" or "unavailable". */
export async function chromeAiStatus() {
  // Brave turns this AI off, whatever its version of Chrome's code may report.
  if (navigator.brave || !globalThis.LanguageModel) return "unavailable";
  return LanguageModel.availability(ENGLISH).catch(() => "unavailable");
}

/** Must be called from a click. Chrome requires that before it downloads the model. */
export async function downloadChromeAi(onProgress) {
  const session = await LanguageModel.create({
    ...ENGLISH,
    monitor: (m) => m.addEventListener("downloadprogress", (e) => onProgress(e.loaded)),
  });
  session.destroy();
}

export async function askChrome(system, request, schema, timeoutMs) {
  const signal = AbortSignal.timeout(timeoutMs);
  const session = await LanguageModel.create({
    ...ENGLISH, signal, initialPrompts: [{ role: "system", content: system }],
  });
  try {
    return JSON.parse(await session.prompt(request, { responseConstraint: schema, signal }));
  } finally {
    session.destroy();
  }
}
