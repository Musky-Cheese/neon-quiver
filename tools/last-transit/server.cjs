const fs = require('node:fs'),
  http = require('node:http'),
  path = require('node:path');
const base = path.resolve(__dirname, '../..');
function serve(port = 0) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let file = req.url.split('?')[0];
      if (file === '/') file = '/showroom/';
      if (file === '/showroom/') file += 'index.html';
      if (
        !/^\/(showroom\/|assets\/last-transit\/|fonts\/|vendor\/|src\/theme\.js$|favicon-64\.png$)[a-zA-Z0-9._/-]*$/.test(
          file
        ) ||
        file.includes('..')
      ) {
        res.writeHead(404);
        res.end();
        return;
      }
      const mime = {
        '.html': 'text/html; charset=utf-8',
        '.css': 'text/css',
        '.js': 'text/javascript',
        '.json': 'application/json',
        '.glb': 'model/gltf-binary',
        '.webp': 'image/webp',
        '.png': 'image/png',
        '.woff': 'font/woff',
      };
      fs.readFile(path.join(base, file), (err, body) => {
        if (err) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.writeHead(200, {
          'Content-Type': mime[path.extname(file)] || 'application/octet-stream',
          'Content-Length': body.length,
          'Cache-Control': 'no-cache',
        });
        res.end(body);
      });
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () =>
      resolve({ server, url: 'http://127.0.0.1:' + server.address().port + '/showroom/' })
    );
  });
}
module.exports = serve;
if (require.main === module)
  serve(+(process.argv[2] || 8916)).then(({ url }) => console.log('Neon Quiver showroom  ' + url));
