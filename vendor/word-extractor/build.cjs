/* Optional developer tool. The checked-in browser bundle needs no build at runtime.
 * Usage: node vendor/word-extractor/build.cjs <directory with dev node_modules>
 */
const fs = require('node:fs');
const path = require('node:path');
const { Transform } = require('node:stream');
const dependencies = path.resolve(process.argv[2] || '.');
const browserify = require(require.resolve('browserify', { paths: [dependencies] }));
const bundle = browserify(path.join(__dirname, 'entry.cjs'), {
  standalone: 'WordDocExtractor', paths: [path.join(dependencies, 'node_modules')]
});
bundle.transform(file => {
  let source = '';
  return new Transform({
    transform(chunk, encoding, done) { source += chunk; done(); },
    flush(done) {
      // CFB directory-name lengths include a two-byte UTF-16 terminator.
      // Removing both bytes also avoids an odd-length decode in browser Buffer.
      if (file.endsWith('ole-directory-tree.js')) source = source.replace('buffer.readInt16LE(64 + offset) - 1', 'buffer.readInt16LE(64 + offset) - 2');
      this.push(source); done();
    }
  });
}, { global: true });
bundle.bundle((error, output) => {
  if (error) throw error;
  fs.writeFileSync(path.join(__dirname, 'word-extractor.js'), output);
});
