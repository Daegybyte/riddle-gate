// Stands in for the parts of `chrome` that the shared files use, so they run here unchanged.
// `app` is the Kotlin side: see the Bridge classes in GateActivity.kt and SettingsActivity.kt.

const read = (key) => {
  // The guarded "sites" are apps here. Kotlin keeps that list, because the watcher needs it.
  // Web addresses are always lower case, and package names may not be.
  if (key === "sites") return JSON.parse(app.guardedApps()).map(({ id }) => id.toLowerCase());
  const saved = localStorage.getItem(key);
  return saved === null ? undefined : JSON.parse(saved);
};

window.chrome = {
  storage: {
    local: {
      /** Takes a name, or an object of names and defaults, like the real one. */
      async get(wanted) {
        const defaults = typeof wanted === "string" ? { [wanted]: undefined } : wanted;
        const found = Object.entries(defaults).map(([key, value]) => [key, read(key) ?? value]);
        return Object.fromEntries(found.filter(([, value]) => value !== undefined));
      },
      async set(changes) {
        for (const [key, value] of Object.entries(changes)) localStorage.setItem(key, JSON.stringify(value));
      },
      async remove(key) {
        localStorage.removeItem(key);
      },
    },
    // The shared files only keep passes here. The gate is for one app, so it saves one pass.
    session: {
      async get(defaults) {
        return defaults;
      },
      async set({ passes }) {
        app.grantPass(Math.max(...Object.values(passes)));
      },
    },
  },
};
