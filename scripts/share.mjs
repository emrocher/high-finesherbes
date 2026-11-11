/**
 * npm run share — partage la partie avec tes potes via un lien public temporaire.
 *
 * 1. build le client + le serveur
 * 2. lance le serveur de prod (site + Socket.io sur le même port)
 * 3. ouvre un tunnel Cloudflare rapide (https://xxxx.trycloudflare.com, sans compte)
 * 4. affiche le lien + un QR code dans le terminal, et ouvre Safari
 *
 * Le lien vit tant que cette commande tourne (Ctrl+C pour tout arrêter).
 */
import { spawn, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import dns from 'node:dns';
import { bin, install, Tunnel } from 'cloudflared';
import qrcode from 'qrcode-terminal';

const PORT = Number(process.env.PORT ?? 3001);
const root = new URL('..', import.meta.url).pathname;
const skipBuild = process.argv.includes('--no-build');
const noOpen = process.argv.includes('--no-open');

if (!skipBuild) {
  console.log('🔨 Build en cours…');
  execSync('npm run build', { cwd: root, stdio: 'inherit' });
}

if (!existsSync(bin)) {
  console.log('⬇️  Téléchargement de cloudflared (une seule fois)…');
  await install(bin);
}

console.log(`🌿 Démarrage du serveur sur le port ${PORT}…`);
const server = spawn('node', ['server/dist/src/index.js'], {
  cwd: root,
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'inherit', 'inherit'],
});

// Attend que le serveur réponde.
for (let i = 0; i < 50; i++) {
  try {
    const r = await fetch(`http://localhost:${PORT}/api/health`);
    if (r.ok) break;
  } catch { /* pas encore prêt */ }
  await new Promise((r) => setTimeout(r, 200));
}

console.log('🚇 Ouverture du tunnel Cloudflare…');
const tunnel = Tunnel.quick(`http://localhost:${PORT}`);

tunnel.once('url', async (url) => {
  // Important : on n'interroge PAS le lien via le DNS local avant sa propagation,
  // sinon le Mac (ou la box) met « domaine inconnu » en cache plusieurs minutes.
  // On vérifie via le DNS de Cloudflare (1.1.1.1), puis on laisse un peu de marge.
  const resolver = new dns.promises.Resolver();
  resolver.setServers(['1.1.1.1', '1.0.0.1']);
  const host = new URL(url).hostname;
  for (let i = 0; i < 30; i++) {
    try {
      if ((await resolver.resolve4(host)).length) break;
    } catch { /* propagation */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  await new Promise((r) => setTimeout(r, 6000));
  console.log('\n────────────────────────────────────────────');
  console.log('High et fines herbes est en ligne.');
  console.log(`👉 ${url}`);
  console.log('Fais scanner ce QR code à tes potes :\n');
  qrcode.generate(url, { small: true });
  console.log('Ctrl+C pour arrêter (le lien ne marchera plus).');
  console.log('────────────────────────────────────────────\n');
  if (!noOpen && process.platform === 'darwin') spawn('open', ['-a', 'Safari', url]);
});
tunnel.on('error', (e) => console.error('Tunnel :', e.message));

const stop = () => {
  tunnel.stop();
  server.kill();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
server.on('exit', (code) => {
  console.error(`Le serveur s’est arrêté (code ${code})`);
  tunnel.stop();
  process.exit(1);
});
tunnel.on('exit', () => {
  console.error('Le tunnel s’est fermé.');
  server.kill();
  process.exit(1);
});
