const https = require('https');
const fs = require('fs');
const path = require('path');

const RAW_URL = 'https://raw.githubusercontent.com/byzod/a1111-sd-webui-tagcomplete-CN/master/tags/Tags-zh-full-pack.csv';
const OUTPUT_PATH = path.join(__dirname, '..', 'src', 'renderer', 'data', 'tags-cn.json');

function fetchCsv(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Request failed with status code ${res.statusCode}`));
          res.resume();
          return;
        }

        res.setEncoding('utf8');
        let rawData = '';
        res.on('data', (chunk) => {
          rawData += chunk;
        });
        res.on('end', () => resolve(rawData));
      })
      .on('error', reject);
  });
}

function parseCsvToDict(csv) {
  const lines = csv.split(/\r?\n/);
  const dict = {};

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;

    const parts = line.split(',');
    if (parts.length < 2) continue;

    let en = parts[0].trim();
    let cn = parts[1].trim();

    if (!en || !cn) continue;

    if (en.startsWith('"') && en.endsWith('"')) en = en.slice(1, -1);
    if (cn.startsWith('"') && cn.endsWith('"')) cn = cn.slice(1, -1);

    dict[en] = cn;
  }

  return dict;
}

async function main() {
  try {
    console.log('Downloading Tags-zh-full-pack.csv ...');
    const csv = await fetchCsv(RAW_URL);
    console.log('Parsing CSV ...');
    const dict = parseCsvToDict(csv);
    const count = Object.keys(dict).length;
    console.log(`Parsed ${count} entries, writing to tags-cn.json ...`);
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(dict, null, 2), 'utf8');
    console.log('Done. tags-cn.json updated.');
  } catch (err) {
    console.error('Failed to update tags-cn.json:', err);
    process.exitCode = 1;
  }
}

main();

