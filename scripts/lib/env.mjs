/**
 * Load the .env file (silently skip if missing).
 * Shared by all fetch scripts.
 */
export function loadEnvFile() {
    try {
        process.loadEnvFile();
    } catch {
        /* Ignore if .env is missing (e.g., CI environment) */
    }
}
