import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command, mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...process.env };
  // A production build without VITE_API_URL would silently call http://localhost:5000
  // from the deployed site, so fail loudly instead.
  if (command === 'build' && !env.VITE_API_URL) {
    throw new Error('VITE_API_URL is not set. Set it to your API base URL, e.g. https://farmchain-trace-api.onrender.com/api');
  }
  return {
    plugins: [react()],
    server: { port: 5173, host: true },
    preview: { port: 4173 },
  };
});
