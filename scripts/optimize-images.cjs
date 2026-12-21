
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");

function walk(dir) {
    return fs.readdirSync(dir, { withFileTypes: true })
        .flatMap(entry => {
            const full = path.join(dir, entry.name);
            return entry.isDirectory() ? walk(full) : [full];
        });
}

async function main() {
    // 1. Tạo lại thư mục build Frontend
    fs.rmSync(dist, { recursive: true, force: true });
    fs.mkdirSync(dist, { recursive: true });

    for (const entry of fs.readdirSync(root)) {
        if (entry.endsWith(".html")) {
            fs.copyFileSync(
                path.join(root, entry),
                path.join(dist, entry)
            );
        }
    }

    for (const folder of [
        "admin", "assets", "css", "data", "images", "js"
    ]) {
        fs.cpSync(
            path.join(root, folder),
            path.join(dist, folder),
            { recursive: true }
        );
    }

    // 2. Tìm và chuyển đổi ảnh hàng loạt
    const images = walk(dist).filter(
        f => /\.(png|jpe?g)$/i.test(f)
    );

    const replacements = new Map();
    let savedBytes = 0;

    const relative = file =>
        path.relative(dist, file).split(path.sep).join("/");

    for (const file of images) {
        try {
            const inputSize = fs.statSync(file).size;
            const metadata = await sharp(file).metadata();

            // Không chuyển đổi ảnh động
            if ((metadata.pages || 1) > 1) continue;

            const output = file + ".webp";

            // Không ghi đè tệp đã tồn tại
            if (fs.existsSync(output)) continue;

            const buffer = await sharp(file)
                .rotate()
                .resize({
                    width: 1600,
                    height: 1600,
                    fit: "inside",
                    withoutEnlargement: true
                })
                .webp({
                    quality: 82,
                    alphaQuality: 100,
                    effort: 5
                })
                .toBuffer();

            // Chỉ sử dụng WebP nếu nhỏ hơn ảnh gốc
            if (buffer.length >= inputSize) continue;

            fs.writeFileSync(output, buffer);

            replacements.set(
                relative(file),
                relative(output)
            );

            savedBytes += inputSize - buffer.length;

            console.log(
                `OK: ${relative(file)} ` +
                `${Math.round(inputSize / 1024)}KB -> ` +
                `${Math.round(buffer.length / 1024)}KB`
            );

        } catch (error) {
            console.warn(`Skip: ${file}`, error.message);
        }
    }

    // 3. Tự cập nhật đường dẫn ảnh tĩnh
    const escapeRegex = s =>
        s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (replacements.size > 0) {
        const keys = [...replacements.keys()]
            .sort((a, b) => b.length - a.length)
            .map(escapeRegex);

        const pattern = new RegExp(
            "(^|[\\s\"'`(=,])" +
            "((?:\\.\\.?\\/|\\/)*)" +
            "(" + keys.join("|") + ")" +
            "(?=$|[\\s\"'`),;?#])",
            "g"
        );

        const sourceFiles = walk(dist).filter(
            f => /\.(html|css|js|json)$/i.test(f)
        );

        for (const file of sourceFiles) {
            const original = fs.readFileSync(file, "utf8");

            const updated = original.replace(
                pattern,
                (match, before, prefix, imagePath) =>
                    before + prefix +
                    replacements.get(imagePath)
            );

            if (updated !== original) {
                fs.writeFileSync(file, updated);
            }
        }
    }

    console.log("\n===== BUILD COMPLETE =====");
    console.log("Converted:", replacements.size, "images");
    console.log(
        "Potential image savings:",
        (savedBytes / 1024 / 1024).toFixed(2),
        "MiB"
    );
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
