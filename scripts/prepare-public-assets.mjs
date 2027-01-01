import { cp, mkdir, rm, stat } from 'node:fs/promises'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const sourceRoot = resolve('public')
const outputRoot = resolve('.optimized-public')
const imageRoot = join(sourceRoot, 'images')
const outputImageRoot = join(outputRoot, 'images')
const sourceImages = [
  'IMG_20261112_125106.jpg',
  'IMG_20261112_125115.jpg',
  'IMG_20261112_125117.jpg',
  'IMG_20261112_125122.jpg',
]

async function runSharp(input, output, quality, width) {
  await mkdir(dirname(output), { recursive: true })
  execFileSync('npx', [
    '--yes',
    'sharp-cli@6.1.0',
    '--input', input,
    '--output', output,
    '--format', 'webp',
    '--quality', String(quality),
    'resize', String(width),
  ], { stdio: 'inherit' })
  const result = await stat(output)
  if (!result.isFile() || result.size === 0) {
    throw new Error('Image optimizer did not create a valid file: ' + output)
  }
  return result.size
}

await rm(outputRoot, { recursive: true, force: true })
await mkdir(outputRoot, { recursive: true })

// Preserve original photographs in Git, but do not copy their multi-megabyte
// JPEG versions into the published static asset directory.
await cp(sourceRoot, outputRoot, {
  recursive: true,
  filter: (sourcePath) => !sourceImages.includes(basename(sourcePath)) && !basename(sourcePath).endsWith('.mp4'),
})

const bytes = {}
for (const file of sourceImages) {
  const input = join(imageRoot, file)
  const name = file.slice(0, -extname(file).length)
  const galleryOutput = join(outputImageRoot, name + '-gallery.webp')
  bytes[name + '-gallery'] = await runSharp(input, galleryOutput, 72, 640)
}

// The hero is also used in the gallery, so create a separate high-resolution
// responsive pair for the first screen.
const heroInput = join(imageRoot, 'IMG_20261112_125117.jpg')
const heroName = 'IMG_20261112_125117'
bytes['hero-768'] = await runSharp(heroInput, join(outputImageRoot, heroName + '-hero-768.webp'), 76, 768)
bytes['hero-1440'] = await runSharp(heroInput, join(outputImageRoot, heroName + '-hero-1440.webp'), 78, 1440)

const totalBytes = Object.values(bytes).reduce((sum, value) => sum + value, 0)
console.log('Prepared responsive WebP assets:', JSON.stringify(bytes))
console.log('Total optimized photo bytes:', totalBytes)
