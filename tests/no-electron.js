// Stands in for Electron, so a test can load the app's own files in plain node.
const at = require.resolve('electron');
require.cache[at] = { id: at, filename: at, loaded: true, exports: { app: { getPath: () => require('os').tmpdir() }, safeStorage: { isEncryptionAvailable: () => false }, nativeImage: {}, session: {} } };
