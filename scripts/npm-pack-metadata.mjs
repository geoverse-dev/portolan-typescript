export function packFilename(output, packageName) {
  const metadata = JSON.parse(output);
  const entry = Array.isArray(metadata)
    ? metadata[0]
    : metadata[packageName] ?? Object.values(metadata)[0];
  if (!entry || typeof entry.filename !== 'string') throw new Error('npm pack did not return a package filename');
  return entry.filename;
}
