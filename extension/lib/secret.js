// Keeps the player's API key encrypted on disk (AES-GCM). The encryption key lives in the
// browser's database and is marked non-extractable, so no script can read it out.
// This does not protect against someone who controls the computer itself.

const algorithm = "AES-GCM";

export async function saveSecret(name, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: algorithm, iv }, await encryptionKey(), new TextEncoder().encode(value));
  await chrome.storage.local.set({ [name]: { iv: [...iv], data: [...new Uint8Array(data)] } });
}

/** The saved value, or null if there is none or it can no longer be read. */
export async function loadSecret(name) {
  const saved = (await chrome.storage.local.get(name))[name];
  if (!saved) return null;
  try {
    const iv = new Uint8Array(saved.iv);
    const data = await crypto.subtle.decrypt({ name: algorithm, iv }, await encryptionKey(), new Uint8Array(saved.data));
    return new TextDecoder().decode(data);
  } catch {
    return null;
  }
}

export const forgetSecret = (name) => chrome.storage.local.remove(name);

async function encryptionKey() {
  const db = await finish(Object.assign(indexedDB.open("riddle-gate", 1), {
    onupgradeneeded: (event) => event.target.result.createObjectStore("keys"),
  }));
  try {
    const existing = await finish(db.transaction("keys").objectStore("keys").get("secret"));
    if (existing) return existing;
    const created = await crypto.subtle.generateKey({ name: algorithm, length: 256 }, false, ["encrypt", "decrypt"]);
    await finish(db.transaction("keys", "readwrite").objectStore("keys").put(created, "secret"));
    return created;
  } finally {
    db.close();
  }
}

function finish(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
