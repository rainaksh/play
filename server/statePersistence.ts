import fs from 'fs';

/**
 * Coalesced async atomic state persistence.
 * Eliminates synchronous disk writes on every user click while guaranteeing
 * serialized atomic temp-file + rename writes and synchronous flush on exit.
 */
export function createAsyncStateSaver<T>(dataDir: string, stateFile: string) {
  let latestSnapshot: T | null = null;
  let dirty = false;
  let isWriting = false;
  let pendingRewrite = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let dirEnsured = false;

  async function runWriteLoop(): Promise<void> {
    if (isWriting) {
      pendingRewrite = true;
      return;
    }
    if (!latestSnapshot || !dirty) return;

    isWriting = true;
    try {
      do {
        pendingRewrite = false;
        dirty = false;
        const snapshot = latestSnapshot;
        if (!snapshot) break;

        if (!dirEnsured) {
          await fs.promises.mkdir(dataDir, { recursive: true });
          dirEnsured = true;
        }
        const payload = JSON.stringify(snapshot);
        const tmpFile = `${stateFile}.tmp`;
        await fs.promises.writeFile(tmpFile, payload, 'utf8');
        await fs.promises.rename(tmpFile, stateFile);
      } while (pendingRewrite || dirty);
    } catch (err) {
      console.error('[statePersistence] Failed async save:', err);
    } finally {
      isWriting = false;
    }
  }

  function scheduleSave(next: T): void {
    latestSnapshot = next;
    dirty = true;
    if (debounceTimer) return;
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void runWriteLoop();
    }, 80);
    debounceTimer.unref?.();
  }

  function scheduleImmediate(next: T): void {
    latestSnapshot = next;
    dirty = true;
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    setImmediate(() => {
      void runWriteLoop();
    });
  }

  function flushSync(next?: T): void {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (next !== undefined) {
      latestSnapshot = next;
      dirty = true;
    }
    if (!latestSnapshot || !dirty) return;
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      dirEnsured = true;
      const tmpFile = `${stateFile}.sync.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(latestSnapshot), 'utf8');
      fs.renameSync(tmpFile, stateFile);
      dirty = false;
      pendingRewrite = false;
    } catch (err) {
      console.error('[statePersistence] Failed sync flush:', err);
    }
  }

  return {
    scheduleSave,
    scheduleImmediate,
    flushSync,
    hasPendingWrites: () => dirty || isWriting,
  };
}
