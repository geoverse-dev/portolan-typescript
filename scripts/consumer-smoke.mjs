import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { packFilename } from './npm-pack-metadata.mjs';

const directory = await mkdtemp(join(tmpdir(), 'portolan-typescript-consumer-'));
const run = (command, args) => {
  const result = spawnSync(command, args, { cwd: directory, encoding: 'utf8', stdio: 'pipe' });
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed\n${result.stdout}\n${result.stderr}`);
  return result.stdout;
};

try {
  const packed = spawnSync('npm', ['pack', '--json', '--pack-destination', directory], { encoding: 'utf8', stdio: 'pipe' });
  if (packed.status !== 0) throw new Error(`npm pack failed\n${packed.stdout}\n${packed.stderr}`);
  const filename = packFilename(packed.stdout, '@geoverse-dev/portolan');
  await writeFile(join(directory, 'package.json'), JSON.stringify({ private: true, type: 'module' }));
  run('npm', ['install', `./${filename}`, 'typescript@5.8.3']);
  await writeFile(join(directory, 'consumer.mjs'), `
    import { CatalogBuilder, CatalogEditor, WritePlanner } from '@geoverse-dev/portolan';
    import { nodeTransport } from '@geoverse-dev/portolan/node';
    const root = new CatalogBuilder({ id: 'consumer', specVersion: '0.3.0' }).title('Consumer').description('Smoke test').build();
    const graph = new CatalogEditor(root)
      .setDocumentation({ ownerKey: 'catalog.json', key: 'README.md', relation: 'describedby', content: '# Consumer' })
      .setDocumentation({ ownerKey: 'catalog.json', key: 'AGENTS.md', relation: 'agents', content: '# Agents' })
      .build();
    const plan = new WritePlanner().plan(graph);
    if (!plan.operations.some((operation) => operation.key === 'catalog.json') || typeof nodeTransport.read !== 'function') process.exit(1);
  `);
  await writeFile(join(directory, 'consumer.ts'), `
    import { CatalogBuilder, CatalogEditor, WritePlanner } from '@geoverse-dev/portolan';
    import type { Transport } from '@geoverse-dev/portolan';
    import { nodeTransport } from '@geoverse-dev/portolan/node';
    const transport: Transport = nodeTransport;
    const root = new CatalogBuilder({ id: 'typed', specVersion: '0.3.0' }).title('Typed').description('Typed').build();
    const graph = new CatalogEditor(root)
      .setDocumentation({ ownerKey: 'catalog.json', key: 'README.md', relation: 'describedby', content: '# Typed' })
      .setDocumentation({ ownerKey: 'catalog.json', key: 'AGENTS.md', relation: 'agents', content: '# Agents' })
      .build();
    new WritePlanner().plan(graph);
    void transport;
  `);
  await writeFile(join(directory, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', noEmit: true }, include: ['consumer.ts'] }));
  run('node', ['consumer.mjs']);
  run('npx', ['tsc', '-p', 'tsconfig.json']);
  console.log('consumer smoke passed: runtime imports and declarations');
} finally {
  await rm(directory, { recursive: true, force: true });
}
