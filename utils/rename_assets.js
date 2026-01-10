const fs = require('fs');
const path = require('path');

const assetsDir = path.join(__dirname, '../assets');
const reportFile = path.join(__dirname, '../renamed_assets_log.txt');

if (!fs.existsSync(assetsDir)) {
    console.log('Assets directory not found.');
    process.exit(1);
}

const files = fs.readdirSync(assetsDir);
let log = 'Eski Isim -> Yeni Isim\n-----------------------\n';
let count = 0;

files.forEach(file => {
    // Skip if directory
    if (fs.statSync(path.join(assetsDir, file)).isDirectory()) return;

    // Logic: Remove leading numbers and dashes
    // e.g. "1234-ok.png" -> "ok.png"
    // e.g. "Gemini_Generated_Image_...-removebg.png" -> "gemini_generated.png" (maybe simplify long names?)

    let name = file;
    const ext = path.extname(file);
    const base = path.basename(file, ext);

    // 1. Remove leading numbers and separators
    let newBase = base.replace(/^[0-9]+[-_.]*/, '');

    // 2. Remove "Gemini_Generated_Image_" prefix if present (simplify)
    if (newBase.startsWith('Gemini_Generated_Image')) {
        newBase = 'generated_' + newBase.substring(22, 30); // Grab a unique chunk
    }

    // 3. To lower case and replace invalid chars
    newBase = newBase.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    // 4. Ensure not empty
    if (!newBase) newBase = 'renamed_asset_' + Math.floor(Math.random() * 1000);

    const newName = newBase + ext;

    if (file !== newName) {
        try {
            fs.renameSync(path.join(assetsDir, file), path.join(assetsDir, newName));
            log += `${file} -> ${newName}\n`;
            count++;
        } catch (err) {
            log += `[ERROR] ${file} -> ${newName}: ${err.message}\n`;
        }
    }
});

log += `\nToplam ${count} dosya yeniden adlandırıldı.`;
fs.writeFileSync(reportFile, log);
console.log(log);
