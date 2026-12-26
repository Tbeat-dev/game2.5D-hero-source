import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const SRC_ROOT = path.join(ROOT, '.tmp-kho-assets');
const OUT_ROOT = path.join(ROOT, 'public/models/hub');
const TMP_WORK = path.join(ROOT, '.tmp-kho-assets/.opt-work');

fs.mkdirSync(TMP_WORK, { recursive: true });
fs.mkdirSync(path.join(OUT_ROOT, 'LICENSES'), { recursive: true });

// Check toktx availability
let hasToktx = false;
try {
  execFileSync('which', ['toktx'], { stdio: 'ignore' });
  hasToktx = true;
} catch {
  hasToktx = false;
}
console.log(`Pipeline check: toktx=${hasToktx ? 'AVAILABLE (Branch A: KTX2)' : 'MISSING (Branch B: WebP + Meshopt)'}`);

// Copy licenses cleanly
const licenseCopies = [
  {
    src: 'building/Medieval Village MegaKit[Standard]/License_Standard.txt',
    dst: 'MedievalVillageMegaKit_License_Standard.txt',
    pack: 'Medieval Village MegaKit [Standard] (Quaternius)',
    license: 'CC0 1.0 Universal',
  },
  {
    src: 'Props/License_Standard.txt',
    dst: 'FantasyPropsMegaKit_License_Standard.txt',
    pack: 'Fantasy Props MegaKit [Standard] (Quaternius)',
    license: 'CC0 1.0 Universal',
  },
  {
    src: 'enviroment/License_Standard.txt',
    dst: 'StylizedNatureMegaKit_License_Standard.txt',
    pack: 'Stylized Nature MegaKit [Standard] (Quaternius)',
    license: 'CC0 1.0 Universal',
  },
];

const keptLicenses = [];
for (const entry of licenseCopies) {
  const from = path.join(SRC_ROOT, entry.src);
  const to = path.join(OUT_ROOT, 'LICENSES', entry.dst);
  if (fs.existsSync(from)) {
    fs.copyFileSync(from, to);
    keptLicenses.push({
      file: `/models/hub/LICENSES/${entry.dst}`,
      pack: entry.pack,
      license: entry.license,
    });
  }
}

// Explicit notice for timber-village-building (no LICENSE file shipped in repo)
const timberNoticePath = path.join(OUT_ROOT, 'LICENSES/TimberVillageBuilding_NOTICE.txt');
fs.writeFileSync(
  timberNoticePath,
  [
    'Pack: timber-village-building (Previews indicate "LAU STUDIO - 20 Medieval Timber Village Buildings")',
    'Source repo: https://github.com/Tbeat-dev/kho-assets (path: timber-village-building/GLB/)',
    'Notice: No LICENSE / README file was present in timber-village-building/ at optimization time.',
    'Please verify commercial / distribution license terms before shipping publicly.',
    '',
  ].join('\n'),
  'utf8'
);
keptLicenses.push({
  file: '/models/hub/LICENSES/TimberVillageBuilding_NOTICE.txt',
  pack: 'timber-village-building (Lau Studio)',
  license: 'MISSING in source repo — verify before shipping',
});

// Resolve cached @gltf-transform/cli entrypoint once so we avoid repeated npx download overhead
let gltfCliBin = null;
try {
  const probe = execFileSync(
    'node',
    [
      '-e',
      'const fs=require("fs"),p=require("path"),os=require("os");' +
        'const cache=path.join(os.homedir(),".npm/_npx");' +
        'if(fs.existsSync(cache)){for(const d of fs.readdirSync(cache)){const c=path.join(cache,d,"node_modules/@gltf-transform/cli/bin/cli.js");if(fs.existsSync(c)){console.log(c);process.exit(0);}}}',
    ],
    { encoding: 'utf8' }
  ).trim();
  if (probe && fs.existsSync(probe)) gltfCliBin = probe;
} catch {
  gltfCliBin = null;
}
console.log('gltf-transform bin:', gltfCliBin || 'npx fallback');

function runGltfTransform(args) {
  if (gltfCliBin) {
    execFileSync(process.execPath, [gltfCliBin, ...args], { stdio: 'pipe' });
  } else {
    execFileSync('npx', ['--yes', '@gltf-transform/cli', ...args], { stdio: 'pipe' });
  }
}

function readGltfStats(filePath) {
  let json;
  if (filePath.endsWith('.glb')) {
    const buf = fs.readFileSync(filePath);
    const jsonLen = buf.readUInt32LE(12);
    json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  } else {
    json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  }
  const accessors = json.accessors || [];
  let primitives = 0;
  let triangles = 0;
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      primitives++;
      const idx = prim.indices !== undefined ? accessors[prim.indices] : accessors[prim.attributes?.POSITION];
      if (idx && (prim.mode === undefined || prim.mode === 4)) {
        triangles += Math.floor(idx.count / 3);
      }
    }
  }
  const materials = (json.materials || []).map((m) => m.name || '(unnamed)');
  const imageUris = (json.images || []).map((img) => img.uri || img.name || '').filter(Boolean);
  const bufferUris = (json.buffers || []).map((b) => b.uri || '').filter(Boolean);
  return { primitives, triangles, materials, imageUris, bufferUris, json };
}

function fileBytes(p) {
  return fs.existsSync(p) ? fs.statSync(p).size : 0;
}

function cleanDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

// -----------------------------------------------------------------------------
// 1. Standalone Hero GLBs (timber-village-building)
// -----------------------------------------------------------------------------
const heroAssets = [
  {
    slot: 'north_gate',
    srcRel: 'timber-village-building/GLB/Building_01_Gatehouse_Watchpost.glb',
    outRel: 'gatehouse_watchpost.glb',
    maxTex: 1024,
  },
  {
    slot: 'wooden_house',
    srcRel: 'timber-village-building/GLB/Building_02_Village_Bakery.glb',
    outRel: 'village_bakery.glb',
    maxTex: 1024,
  },
];

const manifestAssets = [];

for (const item of heroAssets) {
  const srcPath = path.join(SRC_ROOT, item.srcRel);
  const outPath = path.join(OUT_ROOT, item.outRel);
  const beforeBytes = fileBytes(srcPath);
  console.log(`\nOptimizing HERO GLB: ${path.basename(srcPath)} (${(beforeBytes / 1048576).toFixed(2)} MB)...`);

  const s1 = path.join(TMP_WORK, 'h1.glb');
  const s2 = path.join(TMP_WORK, 'h2.glb');
  const s3 = path.join(TMP_WORK, 'h3.glb');
  const s4 = path.join(TMP_WORK, 'h4.glb');
  const s5 = path.join(TMP_WORK, 'h5.glb');

  runGltfTransform(['dedup', srcPath, s1]);
  runGltfTransform(['prune', s1, s2]);
  runGltfTransform(['resize', s2, s3, '--width', String(item.maxTex), '--height', String(item.maxTex)]);
  runGltfTransform(['webp', s3, s4, '--quality', '88', '--slots', '*normal*']);
  runGltfTransform(['webp', s4, s5, '--quality', '78', '--slots', '{*baseColor*,*metallicRoughness*,*emissive*,*occlusion*}']);
  // Catch any remaining png/jpeg textures
  const s6 = path.join(TMP_WORK, 'h6.glb');
  runGltfTransform(['webp', s5, s6, '--quality', '78', '--formats', 'png']);
  runGltfTransform(['webp', s6, s5, '--quality', '78', '--formats', 'jpeg']);
  runGltfTransform(['meshopt', s5, outPath, '--level', 'medium']);

  const afterBytes = fileBytes(outPath);
  const stats = readGltfStats(outPath);
  const reductionPct = +(((beforeBytes - afterBytes) / beforeBytes) * 100).toFixed(1);
  console.log(`  -> ${item.outRel}: ${(afterBytes / 1048576).toFixed(2)} MB (-${reductionPct}%) | ${stats.triangles} tris | ${stats.primitives} prims`);

  manifestAssets.push({
    slot: item.slot,
    group: 'hero_glb',
    source: item.srcRel,
    output: `/models/hub/${item.outRel}`,
    beforeBytes,
    afterBytes,
    reductionPct,
    maxTextureSize: item.maxTex,
    triangles: stats.triangles,
    primitives: stats.primitives,
    materials: stats.materials,
    sharedTextures: false,
    pipeline: `resize(${item.maxTex}) + webp(q78/q88n) + meshopt(medium) + dedup + prune`,
  });

  for (const f of [s1, s2, s3, s4, s5, s6]) fs.rmSync(f, { force: true });
}

// -----------------------------------------------------------------------------
// 2. Shared-texture modular .gltf packs (building, props, env)
// -----------------------------------------------------------------------------
const packs = [
  {
    group: 'building',
    srcDir: 'building/Medieval Village MegaKit[Standard]/glTF',
    maxTex: 1024,
    atlasKeep1024: new Set(),
    items: [
      { file: 'Wall_Plaster_Straight.gltf', slot: 'wall_plaster' },
      { file: 'Wall_Plaster_Door_Round.gltf', slot: 'wall_plaster_door' },
      { file: 'Wall_Plaster_Window_Wide_Flat.gltf', slot: 'wall_plaster_window' },
      { file: 'Wall_UnevenBrick_Straight.gltf', slot: 'wall_brick' },
      { file: 'Roof_RoundTiles_6x8.gltf', slot: 'roof_tiles_6x8' },
      { file: 'Roof_Tower_RoundTiles.gltf', slot: 'roof_tower' },
      { file: 'Door_1_Round.gltf', slot: 'door_round' },
      { file: 'Window_Wide_Flat1.gltf', slot: 'window_wide' },
      { file: 'Prop_WoodenFence_Single.gltf', slot: 'fence_single' },
      { file: 'Prop_WoodenFence_Extension1.gltf', slot: 'fence_ext' },
      { file: 'Prop_Wagon.gltf', slot: 'prop_wagon' },
      { file: 'Prop_Crate.gltf', slot: 'prop_crate_bld' },
      { file: 'Prop_Chimney.gltf', slot: 'prop_chimney' },
    ],
  },
  {
    group: 'props',
    srcDir: 'Props/Exports/glTF',
    maxTex: 512,
    atlasKeep1024: new Set(),
    items: [
      { file: 'Stall_Empty.gltf', slot: 'market_stall' },
      { file: 'Stall_Cart_Empty.gltf', slot: 'market_cart' },
      { file: 'Barrel.gltf', slot: 'prop_barrel' },
      { file: 'Barrel_Apples.gltf', slot: 'prop_barrel_apples' },
      { file: 'Crate_Wooden.gltf', slot: 'prop_crate' },
      { file: 'FarmCrate_Apple.gltf', slot: 'prop_farm_crate' },
      { file: 'Bench.gltf', slot: 'prop_bench' },
      { file: 'Lantern_Wall.gltf', slot: 'stone_lantern' },
      { file: 'Torch_Metal.gltf', slot: 'prop_torch' },
      { file: 'Cauldron.gltf', slot: 'prop_cauldron' },
      { file: 'Shelf_Small_Bottles.gltf', slot: 'prop_potion_shelf' },
      { file: 'Anvil.gltf', slot: 'prop_anvil' },
      { file: 'Anvil_Log.gltf', slot: 'prop_anvil_log' },
      { file: 'Workbench.gltf', slot: 'prop_workbench' },
      { file: 'Dummy.gltf', slot: 'training_dummy' },
      { file: 'Banner_1.gltf', slot: 'prop_banner' },
    ],
  },
  {
    group: 'env',
    srcDir: 'enviroment/glTF',
    maxTex: 512,
    // Keep alpha-cutout foliage & flower atlases sharp at 1024px (they are already tiny!)
    atlasKeep1024: new Set([
      'Leaf_Pine.png',
      'Leaf_Pine_C.png',
      'Leaves_NormalTree.png',
      'Leaves_NormalTree_C.png',
      'Leaves_TwistedTree.png',
      'Leaves_TwistedTree_C.png',
      'Leaves_GiantPine_C.png',
      'Leaves.png',
      'Flowers.png',
    ]),
    items: [
      { file: 'Pine_1.gltf', slot: 'lumber_tree' },
      { file: 'Pine_2.gltf', slot: 'pine_2' },
      { file: 'Pine_3.gltf', slot: 'pine_3' },
      { file: 'CommonTree_1.gltf', slot: 'tree_hero' },
      { file: 'CommonTree_2.gltf', slot: 'tree_blossom' },
      { file: 'CommonTree_3.gltf', slot: 'ancient_tree' },
      { file: 'Bush_Common.gltf', slot: 'bush_common' },
      { file: 'Bush_Common_Flowers.gltf', slot: 'bush_flowers' },
      { file: 'Grass_Common_Short.gltf', slot: 'grass_short' },
      { file: 'Grass_Common_Tall.gltf', slot: 'grass_tall' },
      { file: 'Flower_3_Group.gltf', slot: 'flower_group_a' },
      { file: 'Flower_4_Group.gltf', slot: 'flower_group_b' },
      { file: 'Rock_Medium_1.gltf', slot: 'rock_cluster' },
      { file: 'Rock_Medium_2.gltf', slot: 'rock_medium_2' },
      { file: 'RockPath_Round_Wide.gltf', slot: 'path_round' },
      { file: 'RockPath_Square_Wide.gltf', slot: 'path_square' },
      { file: 'Pebble_Round_1.gltf', slot: 'pebble_1' },
    ],
  },
];

// Find sharp module from @gltf-transform/cli's dependency tree so we compress shared textures ONCE cleanly!
let sharpFn = null;
try {
  const req = createRequire(gltfCliBin || import.meta.url);
  sharpFn = req('sharp');
} catch {
  sharpFn = null;
}

const packSummaries = [];

for (const pack of packs) {
  const srcDirAbs = path.join(SRC_ROOT, pack.srcDir);
  const outModelDir = path.join(OUT_ROOT, pack.group);
  const outTexDir = path.join(OUT_ROOT, 'textures', pack.group);
  cleanDir(outModelDir);
  cleanDir(outTexDir);

  const uniqueSrcTextures = new Set();
  const convertedTextures = new Map(); // srcFile -> { webpFile, maxDim, beforeBytes, afterBytes }

  let packGeoBeforeBytes = 0;
  let packGeoAfterBytes = 0;
  let packTris = 0;
  let packPrims = 0;

  console.log(`\n=== PACK: ${pack.group} (${pack.items.length} models, shared textures) ===`);

  for (const item of pack.items) {
    const srcGltf = path.join(srcDirAbs, item.file);
    const baseName = path.basename(item.file, '.gltf');
    const outGltf = path.join(outModelDir, item.file);
    const srcStats = readGltfStats(srcGltf);

    const srcBinBytes = srcStats.bufferUris.reduce((sum, u) => sum + fileBytes(path.join(srcDirAbs, u)), 0);
    const srcGltfBytes = fileBytes(srcGltf);
    const geoBefore = srcGltfBytes + srcBinBytes;
    packGeoBeforeBytes += geoBefore;

    for (const u of srcStats.imageUris) uniqueSrcTextures.add(u);

    // Run geometry-only optimization on a temp staging dir (copy .gltf + .bin, skip slow per-file texture recompression)
    const stageDir = path.join(TMP_WORK, `${pack.group}_${baseName}`);
    cleanDir(stageDir);
    const stageGltf = path.join(stageDir, item.file);
    fs.copyFileSync(srcGltf, stageGltf);
    for (const u of srcStats.bufferUris) {
      fs.copyFileSync(path.join(srcDirAbs, u), path.join(stageDir, u));
    }
    for (const u of srcStats.imageUris) {
      const srcImg = path.join(srcDirAbs, u);
      if (fs.existsSync(srcImg)) {
        fs.copyFileSync(srcImg, path.join(stageDir, u));
      }
    }

    const g1 = path.join(stageDir, `${baseName}_d.gltf`);
    const g2 = path.join(stageDir, `${baseName}_p.gltf`);
    const g3 = path.join(stageDir, `${baseName}_m.gltf`);
    runGltfTransform(['dedup', stageGltf, g1]);
    runGltfTransform(['prune', g1, g2]);
    runGltfTransform(['meshopt', g2, g3, '--level', 'medium']);

    // Read optimized gltf, rewrite image URIs to shared ../textures/<group>/<stem>.webp
    const optStats = readGltfStats(g3);
    const optJson = optStats.json;
    if (Array.isArray(optJson.images)) {
      for (const img of optJson.images) {
        if (!img.uri) continue;
        const origName = path.basename(img.uri);
        const stem = path.basename(origName, path.extname(origName));
        const webpName = `${stem}.webp`;
        img.uri = `../textures/${pack.group}/${webpName}`;
        img.mimeType = 'image/webp';
      }
    }

    // Copy optimized .bin files and write patched .gltf (with meshopt + shared webp refs)
    let geoAfter = 0;
    for (const bUri of optStats.bufferUris) {
      const srcBinOut = path.join(stageDir, bUri);
      const dstBinOut = path.join(outModelDir, bUri);
      if (fs.existsSync(srcBinOut)) {
        fs.copyFileSync(srcBinOut, dstBinOut);
        geoAfter += fileBytes(dstBinOut);
      }
    }
    fs.writeFileSync(outGltf, JSON.stringify(optJson));
    geoAfter += fileBytes(outGltf);
    packGeoAfterBytes += geoAfter;
    packTris += optStats.triangles;
    packPrims += optStats.primitives;

    // Clean stage dir
    fs.rmSync(stageDir, { recursive: true, force: true });

    manifestAssets.push({
      slot: item.slot,
      group: pack.group,
      source: `${pack.srcDir}/${item.file}`,
      output: `/models/hub/${pack.group}/${item.file}`,
      beforeBytes: geoBefore,
      afterBytes: geoAfter,
      reductionPct: geoBefore > 0 ? +(((geoBefore - geoAfter) / geoBefore) * 100).toFixed(1) : 0,
      triangles: optStats.triangles,
      primitives: optStats.primitives,
      materials: optStats.materials,
      sharedTextures: true,
      textures: srcStats.imageUris.map((u) => {
        const stem = path.basename(u, path.extname(u));
        return `/models/hub/textures/${pack.group}/${stem}.webp`;
      }),
      pipeline: `shared webp(${pack.maxTex}${pack.atlasKeep1024.size > 0 ? '/1024-atlas' : ''}) + meshopt(medium) + dedup + prune`,
    });
  }

  // Convert each UNIQUE shared texture ONCE into public/models/hub/textures/<group>/<stem>.webp
  let packTexBeforeBytes = 0;
  let packTexAfterBytes = 0;
  const keptAt1024 = [];

  for (const texFile of [...uniqueSrcTextures].sort()) {
    const srcTex = path.join(srcDirAbs, texFile);
    if (!fs.existsSync(srcTex)) continue;
    const stem = path.basename(texFile, path.extname(texFile));
    const dstTex = path.join(outTexDir, `${stem}.webp`);
    const beforeB = fileBytes(srcTex);
    const isAtlas1024 = pack.atlasKeep1024.has(texFile);
    const maxDim = isAtlas1024 ? 1024 : pack.maxTex;
    const isNormal = /normal/i.test(texFile);
    const quality = isNormal ? 88 : isAtlas1024 ? 86 : 78;
    if (isAtlas1024) keptAt1024.push(texFile);

    if (sharpFn) {
      await sharpFn(srcTex)
        .resize({ width: maxDim, height: maxDim, fit: 'inside', withoutEnlargement: true })
        .webp({ quality, effort: 5, alphaQuality: 90 })
        .toFile(dstTex);
    } else {
      throw new Error('sharp not found in @gltf-transform/cli dependency tree');
    }

    const afterB = fileBytes(dstTex);
    packTexBeforeBytes += beforeB;
    packTexAfterBytes += afterB;
    convertedTextures.set(texFile, { webpFile: `${stem}.webp`, maxDim, beforeBytes: beforeB, afterBytes: afterB });
  }

  const totalBefore = packGeoBeforeBytes + packTexBeforeBytes;
  const totalAfter = packGeoAfterBytes + packTexAfterBytes;
  const reductionPct = +(((totalBefore - totalAfter) / totalBefore) * 100).toFixed(1);

  console.log(
    `  Geo: ${(packGeoBeforeBytes / 1024).toFixed(0)} KB -> ${(packGeoAfterBytes / 1024).toFixed(0)} KB | ` +
      `Shared Textures (${convertedTextures.size}): ${(packTexBeforeBytes / 1048576).toFixed(2)} MB -> ${(packTexAfterBytes / 1048576).toFixed(2)} MB | ` +
      `TOTAL: ${(totalBefore / 1048576).toFixed(2)} MB -> ${(totalAfter / 1048576).toFixed(2)} MB (-${reductionPct}%)`
  );
  if (keptAt1024.length > 0) {
    console.log(`  Foliage/flower atlases kept at 1024px: ${keptAt1024.join(', ')}`);
  }

  packSummaries.push({
    group: pack.group,
    modelCount: pack.items.length,
    uniqueTextureCount: convertedTextures.size,
    geoBeforeBytes: packGeoBeforeBytes,
    geoAfterBytes: packGeoAfterBytes,
    texBeforeBytes: packTexBeforeBytes,
    texAfterBytes: packTexAfterBytes,
    totalBeforeBytes: totalBefore,
    totalAfterBytes: totalAfter,
    reductionPct,
    totalTriangles: packTris,
    totalPrimitives: packPrims,
    keptAt1024,
    pipeline: `resize(${pack.maxTex}${keptAt1024.length ? '/1024-atlas' : ''}) + shared webp + meshopt(medium) + dedup + prune`,
  });
}

// Cleanup temp working dir
fs.rmSync(TMP_WORK, { recursive: true, force: true });

// Compute grand totals
const heroBefore = manifestAssets.filter((a) => a.group === 'hero_glb').reduce((s, a) => s + a.beforeBytes, 0);
const heroAfter = manifestAssets.filter((a) => a.group === 'hero_glb').reduce((s, a) => s + a.afterBytes, 0);
const grandBefore = heroBefore + packSummaries.reduce((s, p) => s + p.totalBeforeBytes, 0);
const grandAfter = heroAfter + packSummaries.reduce((s, p) => s + p.totalAfterBytes, 0);

const manifest = {
  generatedAt: new Date().toISOString(),
  sourceRepo: 'https://github.com/Tbeat-dev/kho-assets',
  pipelineBranch: hasToktx ? 'A (KTX2 + Meshopt)' : 'B (WebP + Meshopt; toktx not installed)',
  toktxAvailable: hasToktx,
  basisTranscoderCopied: hasToktx,
  note: 'Shared textures live in /models/hub/textures/{building,props,env}/ so each texture downloads & uploads to GPU only once. Step 2 should enable MeshoptDecoder (and KTX2Loader when migrating to KTX2).',
  licenses: keptLicenses,
  packSummaries,
  grandTotal: {
    beforeBytes: grandBefore,
    afterBytes: grandAfter,
    reductionPct: +(((grandBefore - grandAfter) / grandBefore) * 100).toFixed(1),
  },
  assets: manifestAssets,
};

fs.writeFileSync(path.join(OUT_ROOT, 'asset-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(
  `\nGRAND TOTAL: ${(grandBefore / 1048576).toFixed(2)} MB -> ${(grandAfter / 1048576).toFixed(2)} MB (-${manifest.grandTotal.reductionPct}%)`
);
console.log('Manifest written to public/models/hub/asset-manifest.json');
