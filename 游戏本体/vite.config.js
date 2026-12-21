import { defineConfig } from 'vite';
import { attachMultiplayerRelay } from './wsRelay.js';

function badmintonMultiplayerPlugin() {
  return {
    name: 'badminton-multiplayer-ws',
    configureServer(server) {
      if (server.httpServer) {
        attachMultiplayerRelay(server.httpServer);
      }
    },
    configurePreviewServer(server) {
      if (server.httpServer) {
        attachMultiplayerRelay(server.httpServer);
      }
    },
  };
}

export default defineConfig({
  plugins: [badmintonMultiplayerPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
});
